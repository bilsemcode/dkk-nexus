"""Bağımsız GLMM referansı (rastgele kesişimli lojistik). JS motorundan FARKLI yöntem:
integral, uyarlamalı Gauss–Hermite yerine geniş ve sık bir ızgarada yamuk kuralıyla (b ∈ [−12σ, 12σ], 4001 nokta) alınır;
optimizasyon scipy L-BFGS-B; SE: merkezi farklarla Hessian. Girdi (stdin JSON): {"groups": [[[x...], n, y], ...]...}
Çıktı (stdout JSON): beta, sigma, loglik, se. R/lme4 değildir; lme4 karşılaştırması verify/r altındadır.
"""
import json, sys
import numpy as np
from scipy import optimize

d = json.load(sys.stdin)
groups = d["groups"]; p = len(groups[0][0][0])
G = len(groups); C = max(len(g) for g in groups)
X = np.zeros((G, C, p)); N = np.zeros((G, C)); Y = np.zeros((G, C))
for i, g in enumerate(groups):
    for c, (x, n, y) in enumerate(g):
        X[i, c] = x; N[i, c] = n; Y[i, c] = y
u = np.linspace(-12.0, 12.0, 4001)  # standart normal ölçekte ızgara

def nll(th):
    beta, sigma = th[:p], np.exp(th[p])
    eta = X @ beta                                  # (G, C)
    b = sigma * u                                   # (B,)
    t = eta[:, :, None] + b[None, None, :]          # (G, C, B)
    ll = (Y[:, :, None] * t - N[:, :, None] * np.logaddexp(0, t)).sum(1)   # (G, B)
    ll = ll - 0.5 * u**2 - 0.5 * np.log(2 * np.pi)  # N(0,1) yoğunluğu (değişken dönüşümü: db = σ du, σ yoğunlukta sadeleşir)
    m = ll.max(1, keepdims=True)
    integ = np.trapezoid(np.exp(ll - m), u, axis=1)
    return -(m[:, 0] + np.log(integ)).sum()

x0 = np.array(d.get("start", [0.0] * p + [np.log(0.5)]), float)
r = optimize.minimize(nll, x0, method="L-BFGS-B", options={"ftol": 1e-15, "gtol": 1e-9, "maxiter": 2000})
th = r.x; n = len(th); h = 1e-4 * (1 + np.abs(th)); H = np.zeros((n, n)); f0 = nll(th)
def at(dv): return nll(th + dv)
for i in range(n):
    ei = np.zeros(n); ei[i] = h[i]
    H[i, i] = (at(ei) - 2 * f0 + at(-ei)) / h[i]**2
    for j in range(i):
        ej = np.zeros(n); ej[j] = h[j]
        H[i, j] = H[j, i] = (at(ei + ej) - at(ei - ej) - at(-ei + ej) + at(-ei - ej)) / (4 * h[i] * h[j])
V = np.linalg.inv(H)
print(json.dumps({"beta": th[:p].tolist(), "sigma": float(np.exp(th[p])), "loglik": float(-r.fun), "se": np.sqrt(np.diag(V))[:p].tolist(), "success": bool(r.success)}))
