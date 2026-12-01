# DKK NEXUS — GLMM'nin R/lme4 ile bağımsız doğrulaması (CI'da çalışır; .github/workflows/ci.yml)
# Girdi (aynı klasör): analysis_input.csv (participant_code, defender_count, public_defend), expected_glmm.json (uygulamanın sonucu)
# Model: glmer(public_defend ~ defender_count + (1 | participant_code), binomial, nAGQ = <expected>) ve kategorik (factor) model; LRT (sd = 3).
# Çıktı: glmm_lme4_report.json; uyuşmazlıkta çıkış kodu 1. Gerekli paketler: lme4, jsonlite.
suppressPackageStartupMessages({ library(lme4); library(jsonlite) })
args <- commandArgs(TRUE); here <- if (length(args)) args[1] else "."
d <- read.csv(file.path(here, "analysis_input.csv"), stringsAsFactors = FALSE)
e <- fromJSON(file.path(here, "expected_glmm.json"))
d$participant_code <- factor(d$participant_code); d$k <- as.integer(round(d$defender_count)); d$kf <- factor(d$k, levels = 0:4)
ctl <- glmerControl(optimizer = "bobyqa", optCtrl = list(maxfun = 1e5))
m1 <- glmer(public_defend ~ k + (1 | participant_code), data = d, family = binomial, nAGQ = e$nAGQ, control = ctl)
m2 <- glmer(public_defend ~ 0 + kf + (1 | participant_code), data = d, family = binomial, nAGQ = e$nAGQ, control = ctl)
got <- list(
  linear.beta0 = unname(fixef(m1)[1]), linear.beta1 = unname(fixef(m1)[2]),
  linear.se0 = unname(sqrt(diag(as.matrix(vcov(m1))))[1]), linear.se1 = unname(sqrt(diag(as.matrix(vcov(m1))))[2]),
  linear.sigma = unname(sqrt(VarCorr(m1)$participant_code[1])), linear.loglik = as.numeric(logLik(m1)),
  categorical.loglik = as.numeric(logLik(m2)), categorical.sigma = unname(sqrt(VarCorr(m2)$participant_code[1])),
  lrt.chi2 = max(0, 2 * (as.numeric(logLik(m2)) - as.numeric(logLik(m1)))))
exp <- list(
  linear.beta0 = e$linear$beta0, linear.beta1 = e$linear$beta1, linear.se0 = e$linear$se0, linear.se1 = e$linear$se1,
  linear.sigma = e$linear$sigma, linear.loglik = e$linear$loglik, categorical.loglik = e$categorical$loglik,
  categorical.sigma = e$categorical$sigma, lrt.chi2 = e$lrt$chi2)
# Toleranslar: kestirimler ve log-olabilirlik farklı optimizasyon yollarından gelir; SE iki tarafta da sayısal Hessian'dır.
tol <- function(nm) if (grepl("\\.se", nm)) list(abs = 1e-4, rel = 1e-2) else if (grepl("loglik", nm)) list(abs = 1e-3, rel = 0) else if (nm == "lrt.chi2") list(abs = 2e-3, rel = 1e-3) else list(abs = 1e-4, rel = 1e-3)
res <- lapply(names(exp), function(nm) { a <- got[[nm]]; x <- exp[[nm]]; t <- tol(nm); dd <- abs(a - x)
  list(name = nm, expected = x, actual = a, abs_diff = dd, pass = isTRUE(dd <= t$abs + t$rel * max(abs(a), abs(x)))) })
bad <- sum(!vapply(res, function(r) r$pass, logical(1)))
for (r in res) cat(sprintf("%-20s %s  uygulama=%.8g  lme4=%.8g  fark=%.2e\n", r$name, if (r$pass) "OK  " else "FAIL", r$expected, r$actual, r$abs_diff))
rep <- list(format = "dkk-nexus-glmm-verification/1", tool = "R/lme4", r_version = R.version.string, lme4_version = as.character(packageVersion("lme4")),
  nAGQ = e$nAGQ, n = nrow(d), clusters = nlevels(d$participant_code), converged = is.null(m1@optinfo$conv$lme4$messages) && is.null(m2@optinfo$conv$lme4$messages),
  compared = length(res), passed = length(res) - bad, status = if (bad == 0) "pass" else "fail", results = res, source = e$source)
writeLines(toJSON(rep, auto_unbox = TRUE, digits = NA, pretty = TRUE), file.path(here, "glmm_lme4_report.json"))
cat(sprintf("%s: %d/%d GLMM niceliği lme4 ile eşleşti (lme4 %s, nAGQ=%d)\n", if (bad == 0) "GEÇTİ" else "BAŞARISIZ", length(res) - bad, length(res), packageVersion("lme4"), e$nAGQ))
quit(status = if (bad == 0) 0 else 1)
