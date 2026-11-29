"""Bağımsız referans: JS motorundan FARKLI algoritma (scipy BFGS) ile lojistik regresyon ve dağılım fonksiyonları.
Girdi (stdin, JSON): {"X": [[...]], "y": [...], "chi2": [[x, df], ...], "z": [z, ...]}
Çıktı (stdout, JSON): beta, loglik, chi2 sf, iki yönlü normal p.
Not: R/lme4 (GLMM) referansı bu ortamda mevcut değildir (R kurulu değil); bu betik GLMM'yi DOĞRULAMAZ.
"""
import json, sys
import numpy as np
from scipy import optimize, stats

d = json.load(sys.stdin)
X = np.array(d["X"], float); y = np.array(d["y"], float)

def nll(b):
    z = X @ b
    return -(y @ z - np.logaddexp(0, z).sum()) + 0.5 * 1e-8 * (b @ b)

def grad(b):
    z = X @ b
    return -(X.T @ (y - 1 / (1 + np.exp(-z)))) + 1e-8 * b

res = optimize.minimize(nll, np.zeros(X.shape[1]), jac=grad, method="BFGS", options={"gtol": 1e-10, "maxiter": 1000})
beta = res.x
ll = -(nll(beta) - 0.5 * 1e-8 * (beta @ beta))
out = {"beta": beta.tolist(), "loglik": float(ll), "converged": bool(res.success)}
out["chi2sf"] = [float(stats.chi2.sf(x, df)) for x, df in d.get("chi2", [])]
out["normsf2"] = [float(2 * stats.norm.sf(abs(z))) for z in d.get("z", [])]
json.dump(out, sys.stdout)
