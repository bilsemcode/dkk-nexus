# ReproLab e2e için BAĞIMSIZ (numpy/scipy) uygulama. NEXUS kodunu kullanmaz.
# Mulberry32 üretecinin tam Python karşılığı (uint32 aritmetiği) sayesinde bootstrap, tohum, bölünmüş-yarı sonuçları UYGULAMAYLA BİREBİR karşılaştırılabilir.
import numpy as np
from scipy.stats import chi2 as chi2d, norm

M32 = 0xFFFFFFFF
def mulberry_stream(seed, n):
    a = ((np.uint64(seed & M32) + np.arange(1, n + 1, dtype=np.uint64) * np.uint64(0x6D2B79F5)) & np.uint64(M32)).astype(np.uint32)
    t = (a ^ (a >> np.uint32(15))) * (a | np.uint32(1))
    t = t ^ (t + ((t ^ (t >> np.uint32(7))) * (t | np.uint32(61))))
    return (t ^ (t >> np.uint32(14))).astype(np.float64) / 4294967296.0

def fit_logit(X, y):
    b = np.zeros(X.shape[1])
    for _ in range(200):
        p = 1 / (1 + np.exp(-(X @ b))); H = X.T @ (X * (p * (1 - p))[:, None]); step = np.linalg.solve(H, X.T @ (y - p)); b = b + step
        if np.abs(step).max() < 1e-12: break
    p = 1 / (1 + np.exp(-(X @ b)))
    return b, p, np.linalg.inv(X.T @ (X * (p * (1 - p))[:, None]))
def cr1(X, y, p, bread, cl_idx, G):
    n, q = X.shape; S = np.zeros((G, q)); np.add.at(S, cl_idx, X * (y - p)[:, None])
    return (G / (G - 1)) * ((n - 1) / (n - q)) * bread @ (S.T @ S) @ bread
CAT = np.eye(5)
def slope_nl(lv, y, cl_idx, G):
    """doğrusal eğim (est, se, p) + doğrusallıktan sapma Wald p + karar türü (Eşik Analizi kuralı, alpha=0,05)"""
    lv = np.asarray(lv); y = np.asarray(y, float)
    X = np.column_stack([np.ones(len(lv)), lv.astype(float)]); b, p, br = fit_logit(X, y); V = cr1(X, y, p, br, cl_idx, G)
    est, se = b[1], np.sqrt(V[1, 1]); sp = 2 * norm.sf(abs(est / se))
    Xc = CAT[lv]; bc, pc, brc = fit_logit(Xc, y); Vc = cr1(Xc, y, pc, brc, cl_idx, G)
    C = np.array([[1, -2, 1, 0, 0], [0, 1, -2, 1, 0], [0, 0, 1, -2, 1]], float); Cb = C @ bc; chi = float(Cb @ np.linalg.solve(C @ Vc @ C.T, Cb)); nlp = float(chi2d.sf(chi, 3))
    kind = 'reverse_effect' if (est < 0 and sp < .05) else ('nonlinear_supported' if nlp < .05 else ('monotone_logit_linear' if sp < .05 else 'no_effect'))
    return dict(est=float(est), se=float(se), p=float(sp), nlp=nlp, kind=kind)

def percentile(a, q):  # JS linalg.percentile ile aynı doğrusal aradeğerleme
    s = np.sort(a); pos = (len(s) - 1) * q; lo, hi = int(np.floor(pos)), int(np.ceil(pos)); return s[lo] + (s[hi] - s[lo]) * (pos - lo)

class Data:
    def __init__(self, codes, lv, y):
        self.codes = np.array(codes); self.lv = np.array(lv, int); self.y = np.array(y, float)
        self.uniq = sorted(set(codes)); self.G = len(self.uniq); self.pos = {c: i for i, c in enumerate(self.uniq)}
        self.cl = np.array([self.pos[c] for c in codes])
        self.N = np.zeros((self.G, 5)); self.S = np.zeros((self.G, 5))
        np.add.at(self.N, (self.cl, self.lv), 1); np.add.at(self.S, (self.cl, self.lv), self.y)
    def subset(self, mask):
        d = Data(self.codes[mask].tolist(), self.lv[mask], self.y[mask]); return d
    def fit(self):
        return slope_nl(self.lv, self.y, self.cl, self.G)

def boot(D, B, seed):
    """JS clusterBootstrap'in tam karşılığı: kod sırasına dizili katılımcılar, mulberry32(seed) çekimleri"""
    G = D.G; idx = np.floor(mulberry_stream(seed, B * G).reshape(B, G) * G).astype(int)
    n = D.N[idx].sum(1); s = D.S[idx].sum(1); ok = (n > 0).all(1); n, s = n[ok], s[ok]; p = s / n; d = p[:, 1:] - p[:, :-1]
    cell = [(float(percentile(p[:, l], .025)), float(percentile(p[:, l], .975))) for l in range(5)]
    inc = [(float(percentile(d[:, t], .025)), float(percentile(d[:, t], .975))) for t in range(4)]
    best = np.argmax(d, axis=1); freq = [float((best == t).sum() / len(best)) for t in range(4)]
    return dict(valid=int(ok.sum()), cell=cell, inc=inc, freq=freq, best=best)

def split_half(D, M, seed, alpha=.05):
    codes = D.uniq; G = D.G; half = G // 2; res = []
    for m in range(M):
        r = mulberry_stream(seed + 7919 * (m + 1), len(codes) - 1); idx = list(codes)
        for k, i in enumerate(range(len(idx) - 1, 0, -1)):
            j = int(np.floor(r[k] * (i + 1))); idx[i], idx[j] = idx[j], idx[i]
        one = []
        for part in (idx[:half], idx[half:half * 2]):
            keep = np.isin(D.codes, part); sub = D.subset(keep); one.append(sub.fit())
        res.append(one)
    return res
