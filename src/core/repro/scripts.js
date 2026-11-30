// ReproLab — doğrulama paketi için betik ve belge şablonları (düz metin; ağ çağrısı yoktur).
// Python betiği bu ortamda çalıştırılıp denetlenmiştir (tests/repro.test.js + tools/e2e/repro.e2e.py).
// R betiği bu ortamda ÇALIŞTIRILAMADI (R kurulu değil): sözdizimi ve sonuçları DOĞRULANMAMIŞTIR.

export const PY_SCRIPT = String.raw`#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""DKK NEXUS - bağımsız doğrulama betiği (Python) / independent verification script (Python).

Bu betik NEXUS'un kodunu KULLANMAZ: analysis_input.csv dosyasından kritik geçiş analizinin belirleyici niceliklerini
numpy + scipy ile yeniden hesaplar ve expected_results.json içindeki NEXUS değerleriyle karşılaştırır.
Bootstrap farklı rastgele sayı üreteci kullandığı için birebir karşılaştırılmaz; yalnızca bilgi olarak yazdırılır.

Kullanım / Usage:   python3 verify_threshold.py
Gerekenler / Needs: Python 3.8+, numpy, scipy.  Çıktı / Output: verification_report.json (aynı klasörde)
Raporu NEXUS ReproLab ekranına geri yükleyebilirsiniz (Doğrulama > Rapor yükle).
"""
import csv, datetime, hashlib, io, json, os, platform, re, sys
import numpy as np
import scipy
from scipy.stats import chi2, norm

HERE = os.path.dirname(os.path.abspath(__file__))
FORMAT = 'dkk-nexus-verification/1'


def load():
    with open(os.path.join(HERE, 'expected_results.json'), encoding='utf-8') as f:
        exp = json.load(f)
    with open(os.path.join(HERE, exp['input_file']), 'rb') as f:
        raw = f.read()
    return exp, raw


def fit_logit(X, y):
    b = np.zeros(X.shape[1])
    for _ in range(300):
        p = 1 / (1 + np.exp(-(X @ b)))
        H = X.T @ (X * (p * (1 - p))[:, None])
        step = np.linalg.solve(H, X.T @ (y - p))
        b = b + step
        if np.abs(step).max() < 1e-12:
            break
    p = 1 / (1 + np.exp(-(X @ b)))
    ll = float(np.sum(y * np.log(p) + (1 - y) * np.log(1 - p)))
    return b, p, ll, np.linalg.inv(X.T @ (X * (p * (1 - p))[:, None]))


def cr1(X, y, p, bread, cl):
    codes = {c: i for i, c in enumerate(dict.fromkeys(cl))}
    G = len(codes)
    n, q = X.shape
    S = np.zeros((G, q))
    np.add.at(S, [codes[c] for c in cl], X * (y - p)[:, None])
    return (G / (G - 1)) * ((n - 1) / (n - q)) * bread @ (S.T @ S) @ bread


DESIGNS = {
    'linear': lambda k: [1, k],
    'quadratic': lambda k: [1, k, k * k],
    'hinge1': lambda k: [1, k, max(0, k - 1)],
    'hinge2': lambda k: [1, k, max(0, k - 2)],
    'hinge3': lambda k: [1, k, max(0, k - 3)],
    'categorical': lambda k: [1 if k == j else 0 for j in range(5)],
}


def holm(ps):
    order = sorted(range(len(ps)), key=lambda i: ps[i])
    out = [0.0] * len(ps)
    run = 0.0
    for r, i in enumerate(order):
        run = max(run, min(1.0, (len(ps) - r) * ps[i]))
        out[i] = run
    return out


def quantities(cl, lv, y):
    q = {}
    n = len(y)
    lv = np.asarray(lv)
    y = np.asarray(y, float)
    P = []
    for l in range(5):
        m = lv == l
        q['cells.%d.n' % l] = int(m.sum())
        q['cells.%d.k' % l] = int(y[m].sum())
        P.append(float(y[m].mean()) if m.sum() else None)
        q['cells.%d.p' % l] = P[-1]
    fits = {}
    for name, f in DESIGNS.items():
        X = np.array([f(int(k)) for k in lv], float)
        b, p, ll, bread = fit_logit(X, y)
        fits[name] = (X, b, p, bread)
        k = X.shape[1]
        q['model.%s.k' % name] = k
        q['model.%s.loglik' % name] = ll
        q['model.%s.aic' % name] = -2 * ll + 2 * k
        q['model.%s.bic' % name] = -2 * ll + k * float(np.log(n))
    X, b, p, bread = fits['linear']
    V = cr1(X, y, p, bread, cl)
    est, se = float(b[1]), float(np.sqrt(V[1, 1]))
    q['slope.est'], q['slope.se'], q['slope.z'], q['slope.p'] = est, se, est / se, float(2 * norm.sf(abs(est / se)))
    X, b, p, bread = fits['categorical']
    V = cr1(X, y, p, bread, cl)
    C = np.array([[1, -2, 1, 0, 0], [0, 1, -2, 1, 0], [0, 0, 1, -2, 1]], float)
    Cb = C @ b
    c2 = float(Cb @ np.linalg.solve(C @ V @ C.T, Cb))
    q['nonlin.chi2'], q['nonlin.df'], q['nonlin.p'] = c2, 3, float(chi2.sf(c2, 3))
    raw = []
    for t in range(1, 5):
        c = np.zeros(5)
        c[t], c[t - 1] = 1, -1
        e = float(c @ b)
        s = float(np.sqrt(c @ V @ c))
        base = 'trans_%d_%d' % (t - 1, t)
        q[base + '.logit_diff'], q[base + '.se'] = e, s
        raw.append(float(2 * norm.sf(abs(e / s))))
        q[base + '.p_raw'] = raw[-1]
    for i, v in enumerate(holm(raw)):
        q['trans_%d_%d.p_holm' % (i, i + 1)] = v
    return q


def is_p(name):
    return (not name.startswith('cells.')) and re.search(r'(^|\.)p(_raw|_holm)?$', name) is not None


def bootstrap_info(cl, lv, y, B, seed):
    codes = {c: i for i, c in enumerate(dict.fromkeys(cl))}
    G = len(codes)
    N = np.zeros((G, 5))
    S = np.zeros((G, 5))
    for k, yy, c in zip(lv, y, cl):
        N[codes[c], k] += 1
        S[codes[c], k] += yy
    rng = np.random.default_rng(seed)
    ps = []
    for _ in range(B):
        idx = rng.integers(0, G, G)
        n, s = N[idx].sum(0), S[idx].sum(0)
        if (n > 0).all():
            ps.append(s / n)
    ps = np.array(ps)
    d = ps[:, 1:] - ps[:, :-1]
    return [(float(np.percentile(d[:, t], 2.5)), float(np.percentile(d[:, t], 97.5))) for t in range(4)]


def main():
    exp, raw = load()
    sha = hashlib.sha256(raw).hexdigest()
    rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8'))))
    cl = [r['participant_code'] for r in rows]
    lv = [int(float(r['defender_count'])) for r in rows]
    y = [int(float(r['public_defend'])) for r in rows]
    tol = exp['tolerance']
    got = quantities(cl, lv, y)
    results, bad = [], 0
    for name, e in exp['quantities'].items():
        a = got.get(name)
        if e is None or a is None:
            ok = (e is None) == (a is None or not np.isfinite(a))
            d = None if ok else float('nan')
        else:
            d = abs(a - e)
            m = max(abs(a), abs(e))
            pr = is_p(name)
            ok = bool(d <= (tol['p_abs'] if pr else tol['abs']) + (tol['p_rel'] if pr else tol['rel']) * m)
        bad += 0 if ok else 1
        results.append({'name': name, 'expected': e, 'actual': a, 'abs_diff': d, 'pass': ok})
    if sha != exp['input_csv_sha256']:
        bad += 1
        results.append({'name': 'input_csv_sha256', 'expected': exp['input_csv_sha256'], 'actual': sha, 'abs_diff': None, 'pass': False})
    info = []
    bs = exp.get('bootstrap')
    if bs and bs.get('increments'):
        try:
            mine = bootstrap_info(cl, lv, y, int(bs['B']), int(bs['seed']))
            for t, inc in enumerate(bs['increments']):
                info.append({'name': 'bootstrap.inc_%d_%d.ci95' % (t, t + 1), 'nexus': [inc['lo'], inc['hi']], 'python': list(mine[t]),
                             'note': 'farklı rastgele sayı üreteci; birebir eşleşme beklenmez / different RNG; exact match not expected'})
        except Exception as ex:  # bilgi amaçlı: hata doğrulamayı bozmaz
            info.append({'name': 'bootstrap', 'error': str(ex)})
    report = {
        'format': FORMAT, 'tool': 'python', 'tool_version': platform.python_version(),
        'packages': {'numpy': np.__version__, 'scipy': scipy.__version__}, 'platform': platform.platform(),
        'finished_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'results_digest': exp['results_digest'], 'input_csv_sha256': sha, 'tolerance': tol,
        'n_checked': len(results), 'n_pass': len(results) - bad, 'n_fail': bad, 'overall': 'pass' if bad == 0 else 'fail',
        'results': results, 'informational': info,
    }
    with open(os.path.join(HERE, 'verification_report.json'), 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    for r in results:
        if not r['pass']:
            print('FAIL', r['name'], r['expected'], r['actual'])
    print('%s: %d/%d nicelik eşleşti (Python %s, numpy %s, scipy %s)' % ('GEÇTİ' if bad == 0 else 'BAŞARISIZ', len(results) - bad, len(results), platform.python_version(), np.__version__, scipy.__version__))
    print('Rapor / report: verification_report.json')
    return 0 if bad == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
`;

export const R_SCRIPT = String.raw`# DKK NEXUS - bağımsız doğrulama betiği (R) / independent verification script (R)
#
# DURUM / STATUS: Bu betik NEXUS geliştirme ortamında ÇALIŞTIRILAMADI (R kurulu değildi). Sözdizimi ve sonuçları
# DOĞRULANMAMIŞTIR. İlk çalıştırmada bir hata veya uyuşmazlık görürseniz lütfen ekibe bildirin.
# This script could NOT be run in the NEXUS development environment (R was not installed): it is UNVERIFIED.
#
# Yalnızca temel R kullanır (ek paket gerekmez). Kullanım / Usage:  Rscript verify_threshold.R
# Girdi: analysis_input.csv, expected_quantities.csv, expected_meta.csv (aynı klasörde). Çıktı: verification_report.json
# Bootstrap farklı rastgele sayı üreteci kullandığından karşılaştırılmaz.

file_arg <- grep("^--file=", commandArgs(FALSE), value = TRUE)
here <- if (length(file_arg)) dirname(normalizePath(sub("^--file=", "", file_arg[1]))) else getwd()

meta <- read.csv(file.path(here, "expected_meta.csv"), stringsAsFactors = FALSE)
getmeta <- function(k) meta$value[meta$key == k]
expq <- read.csv(file.path(here, "expected_quantities.csv"), stringsAsFactors = FALSE)
tol <- list(rel = as.numeric(getmeta("tol_rel")), abs = as.numeric(getmeta("tol_abs")), p_rel = as.numeric(getmeta("tol_p_rel")), p_abs = as.numeric(getmeta("tol_p_abs")))
input_file <- file.path(here, getmeta("input_file"))

sha <- NA_character_
if (requireNamespace("digest", quietly = TRUE)) {
  sha <- digest::digest(file = input_file, algo = "sha256")
} else if ("sha256sum" %in% getNamespaceExports("tools")) {
  sha <- unname(tools::sha256sum(input_file))
}

d <- read.csv(input_file, stringsAsFactors = FALSE)
cl <- as.character(d$participant_code)
lv <- as.integer(round(d$defender_count))
y <- as.numeric(d$public_defend)
n <- length(y)

designs <- list(
  linear = function(k) cbind(1, k),
  quadratic = function(k) cbind(1, k, k^2),
  hinge1 = function(k) cbind(1, k, pmax(0, k - 1)),
  hinge2 = function(k) cbind(1, k, pmax(0, k - 2)),
  hinge3 = function(k) cbind(1, k, pmax(0, k - 3)),
  categorical = function(k) sapply(0:4, function(j) as.numeric(k == j))
)

fit_design <- function(X) {
  f <- suppressWarnings(glm.fit(X, y, family = binomial(), control = list(epsilon = 1e-12, maxit = 200)))
  b <- as.numeric(f$coefficients)
  p <- as.numeric(f$fitted.values)
  bread <- solve(crossprod(X, X * (p * (1 - p))))
  ll <- sum(y * log(p) + (1 - y) * log(1 - p))
  list(b = b, p = p, bread = bread, ll = ll, q = ncol(X))
}
cr1 <- function(fit, X) {
  S <- rowsum(X * (y - fit$p), group = cl)
  G <- nrow(S)
  cc <- (G / (G - 1)) * ((n - 1) / (n - fit$q))
  cc * fit$bread %*% crossprod(S) %*% fit$bread
}

got <- list()
for (l in 0:4) {
  m <- lv == l
  got[[sprintf("cells.%d.n", l)]] <- sum(m)
  got[[sprintf("cells.%d.k", l)]] <- sum(y[m])
  got[[sprintf("cells.%d.p", l)]] <- if (sum(m) > 0) mean(y[m]) else NA_real_
}
fits <- list(); Xs <- list()
for (nm in names(designs)) {
  X <- designs[[nm]](lv); Xs[[nm]] <- X
  fits[[nm]] <- fit_design(X)
  f <- fits[[nm]]
  got[[sprintf("model.%s.k", nm)]] <- f$q
  got[[sprintf("model.%s.loglik", nm)]] <- f$ll
  got[[sprintf("model.%s.aic", nm)]] <- -2 * f$ll + 2 * f$q
  got[[sprintf("model.%s.bic", nm)]] <- -2 * f$ll + f$q * log(n)
}
V <- cr1(fits$linear, Xs$linear)
est <- fits$linear$b[2]; se <- sqrt(V[2, 2])
got[["slope.est"]] <- est; got[["slope.se"]] <- se; got[["slope.z"]] <- est / se; got[["slope.p"]] <- 2 * pnorm(-abs(est / se))
V <- cr1(fits$categorical, Xs$categorical)
b <- fits$categorical$b
C <- rbind(c(1, -2, 1, 0, 0), c(0, 1, -2, 1, 0), c(0, 0, 1, -2, 1))
Cb <- C %*% b
chi <- as.numeric(t(Cb) %*% solve(C %*% V %*% t(C)) %*% Cb)
got[["nonlin.chi2"]] <- chi; got[["nonlin.df"]] <- 3; got[["nonlin.p"]] <- pchisq(chi, 3, lower.tail = FALSE)
raw <- numeric(4)
for (t in 1:4) {
  cv <- rep(0, 5); cv[t + 1] <- 1; cv[t] <- -1
  e <- sum(cv * b); s <- sqrt(as.numeric(t(cv) %*% V %*% cv))
  base <- sprintf("trans_%d_%d", t - 1, t)
  got[[paste0(base, ".logit_diff")]] <- e; got[[paste0(base, ".se")]] <- s
  raw[t] <- 2 * pnorm(-abs(e / s)); got[[paste0(base, ".p_raw")]] <- raw[t]
}
adj <- p.adjust(raw, method = "holm")
for (t in 1:4) got[[sprintf("trans_%d_%d.p_holm", t - 1, t)]] <- adj[t]

is_p <- function(nm) !startsWith(nm, "cells.") && grepl("(^|\\.)p(_raw|_holm)?$", nm)
num <- function(v) if (is.null(v) || length(v) == 0 || is.na(v) || !is.finite(v)) "null" else format(v, digits = 17, scientific = TRUE)
results <- character(0); bad <- 0
for (i in seq_len(nrow(expq))) {
  nm <- expq$name[i]; e <- expq$value[i]; a <- got[[nm]]
  if (is.na(e) || is.null(a) || is.na(a)) { ok <- is.na(e) && (is.null(a) || is.na(a)); dd <- NA_real_ }
  else {
    dd <- abs(a - e); mx <- max(abs(a), abs(e)); pr <- is_p(nm)
    ok <- dd <= (if (pr) tol$p_abs else tol$abs) + (if (pr) tol$p_rel else tol$rel) * mx
  }
  if (!isTRUE(ok)) { bad <- bad + 1; cat("FAIL", nm, e, if (is.null(a)) NA else a, "\n") }
  results <- c(results, sprintf('{"name":"%s","expected":%s,"actual":%s,"abs_diff":%s,"pass":%s}', nm, num(e), num(if (is.null(a)) NA else a), num(dd), if (isTRUE(ok)) "true" else "false"))
}
sha_ok <- is.na(sha) || identical(sha, getmeta("input_csv_sha256"))
if (!sha_ok) { bad <- bad + 1; cat("FAIL input_csv_sha256\n") }
if (!sha_ok) results <- c(results, sprintf('{"name":"input_csv_sha256","expected":"%s","actual":"%s","abs_diff":null,"pass":false}', getmeta("input_csv_sha256"), sha))
total <- length(results)
report <- sprintf('{"format":"dkk-nexus-verification/1","tool":"R","tool_version":"%s","packages":{},"platform":"%s","finished_at":"%s","results_digest":"%s","input_csv_sha256":%s,"tolerance":{"rel":%s,"abs":%s,"p_rel":%s,"p_abs":%s},"n_checked":%d,"n_pass":%d,"n_fail":%d,"overall":"%s","input_hash_checked":%s,"results":[%s],"informational":[]}',
  paste(R.version$major, R.version$minor, sep = "."), R.version$platform, format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), getmeta("results_digest"),
  if (is.na(sha)) "null" else paste0('"', sha, '"'), num(tol$rel), num(tol$abs), num(tol$p_rel), num(tol$p_abs), total, total - bad, bad, if (bad == 0) "pass" else "fail",
  if (is.na(sha)) "false" else "true", paste(results, collapse = ","))
writeLines(report, file.path(here, "verification_report.json"), useBytes = TRUE)
cat(sprintf("%s: %d/%d nicelik eşleşti (R %s)\n", if (bad == 0) "GEÇTİ" else "BAŞARISIZ", total - bad, total, R.version.string))
quit(status = if (bad == 0) 0 else 1)
`;

export const readme = (info) => `# DKK NEXUS — Tekrarlanabilirlik ve Doğrulama Paketi / Reproducibility and Verification Package

Oluşturma / Generated: ${info.generated_at}
Analiz sürümü / Analysis version: ${info.analysis_version}
Veri seti / Dataset: ${info.dataset_name} (SHA-256: ${info.dataset_sha256 ?? 'yok / none'})
Kapsam / Scope: ${info.decisions} karar / decisions, ${info.participants} katılımcı / participants — filtre / filters: ${info.filters}
Ayarlar / Settings: bootstrap B=${info.B}, tohum / seed=${info.seed}

## TR — Bu paket ne işe yarar?
NEXUS'un kritik geçiş analizinin belirleyici sayılarını (hücre oranları, lojistik eğim, küme-sağlam Wald sınamaları, Holm düzeltmesi, AIC/BIC)
NEXUS'tan bağımsız yazılımla yeniden hesaplamanızı sağlar.

Dosyalar:
- analysis_input.csv — analizde kullanılan üç sütun (katılımcı kodu, koşul 0–4, kamusal karşı çıkma 0/1). Yüklediğiniz verinin bir bölümüdür; paylaşmadan önce kurumunuzun veri kurallarına bakın.
- expected_results.json — NEXUS'un bu veriden hesapladığı değerler, toleranslar ve sonuç özeti (SHA-256).
- expected_quantities.csv, expected_meta.csv — aynı bilgi, R için düz tablo biçiminde.
- verify_threshold.py — Python (numpy, scipy). Bu betik NEXUS geliştirme ortamında çalıştırılarak denetlenmiştir.
- verify_threshold.R — R (yalnızca temel R). BU BETİK GELİŞTİRME ORTAMINDA ÇALIŞTIRILAMADI; doğrulanmamıştır.
- recipe.json — analiz tarifi (veri özeti, filtre, ayar, kod sürümü, sonuç özeti).

Çalıştırma: paketi bir klasöre açın, ardından \`python3 verify_threshold.py\` veya \`Rscript verify_threshold.R\`.
Betik \`verification_report.json\` üretir; bu dosyayı NEXUS ReproLab > Doğrulama bölümünden yükleyebilirsiniz.

Neyi doğrular: yukarıdaki belirleyici sayıların bağımsız yazılımla aynı çıkmasını. Neyi DOĞRULAMAZ:
- Bootstrap güven aralıkları (farklı rastgele sayı üreteci; yalnızca bilgi olarak yazdırılır).
- Karma etkili model (GLMM / lme4) — henüz uygulanmamıştır.
- Verinin gerçek katılımcılardan toplandığı; SHA-256 yalnızca dosya bütünlüğünü gösterir.
- Betiği çalıştıran ortamın doğruluğu: raporu üreten ortam sizin beyanınızdır.

## EN — What is this package for?
It lets you recompute the deterministic numbers of the NEXUS critical-transition analysis (cell proportions, logistic slope, cluster-robust Wald tests,
Holm correction, AIC/BIC) with software independent of NEXUS.

Run: unzip into a folder, then \`python3 verify_threshold.py\` or \`Rscript verify_threshold.R\`. The script writes \`verification_report.json\`;
you can upload it in NEXUS ReproLab > Verification.
The Python script was executed and checked in the NEXUS development environment. The R script could NOT be run there and is UNVERIFIED.
Not verified: bootstrap intervals (different RNG), mixed-effects models (not implemented), data provenance, and the environment that ran the script.
`;
