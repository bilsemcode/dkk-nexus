# Behavior e2e için BAĞIMSIZ (numpy/scipy) uygulama. NEXUS kodunu kullanmaz.
# Tanımlar docs'taki ve ekrandaki tanımlarla aynıdır (kümeye göre sağlam oran, görünürlük farkı, görünmez destek payı, geçiş matrisi…).
import math
import numpy as np
from scipy.stats import chi2 as chi2d, f as fd
import indep_repro as I

Z95 = 1.959963984540054
DECS = ['support_aggressor', 'silent', 'private_support', 'report', 'public_defend']   # ekrandaki sıra
CONTRASTS = {'extreme': ([0], [4]), 'band': ([0, 1], [3, 4])}

class DS:
    def __init__(self, raw_rows):
        g = lambda k: [r[k] for r in raw_rows]
        self.code = np.array([str(c).strip() for c in g('participant_code')]); self.sc = np.array([str(c).strip() for c in g('scenario_id')])
        self.lv = np.array(g('defender_count'), int); self.dec = np.array([str(c) for c in g('decision')]); self.pd = np.array(g('public_defend'), int)
        self.rt = np.array(g('rt_ms'), float); self.order = np.array(g('order_no'), int); self.grade = np.array(g('grade'), int)
        self.opt = np.array([str(c) for c in g('option_order_group')]); self.n = len(raw_rows)
        self.uc = sorted(set(self.code.tolist())); self.pid = np.array([self.uc.index(c) for c in self.code]) if False else np.searchsorted(np.array(self.uc), self.code)

def cratio(d, m, ev):
    """katılımcı kümelerine göre sağlam oran"""
    n_i = np.bincount(d.pid[m], minlength=len(d.uc)).astype(float); y_i = np.bincount(d.pid[m & ev], minlength=len(d.uc)).astype(float)
    keep = n_i > 0; G = int(keep.sum()); N = n_i.sum(); Y = y_i.sum()
    if N == 0: return dict(n=0, k=0, p=None, se=None, lo=None, hi=None, G=G)
    p = Y / N; se = lo = hi = None
    if G >= 2:
        se = math.sqrt(G / (G - 1) * float(((y_i[keep] - p * n_i[keep]) ** 2).sum())) / N; lo = max(0.0, p - Z95 * se); hi = min(1.0, p + Z95 * se)
    return dict(n=int(N), k=int(Y), p=p, se=se, lo=lo, hi=hi, G=G)

def quant(a):
    a = np.asarray(a, float)
    if len(a) == 0: return None
    q = np.percentile(a, [5, 25, 50, 75, 95]); return dict(n=len(a), p5=q[0], q1=q[1], median=q[2], q3=q[3], p95=q[4], mean=a.mean(), sd=a.std(ddof=1) if len(a) > 1 else None, min=a.min(), max=a.max())

def gap(d, m, low, high, B, seed):
    usable = m & np.isin(d.lv, low + high)
    H = usable & np.isin(d.lv, high); L = usable & np.isin(d.lv, low)
    nH = np.bincount(d.pid[H], minlength=len(d.uc)).astype(float); yH = np.bincount(d.pid[H & (d.pd == 1)], minlength=len(d.uc)).astype(float)
    nL = np.bincount(d.pid[L], minlength=len(d.uc)).astype(float); yL = np.bincount(d.pid[L & (d.pd == 1)], minlength=len(d.uc)).astype(float)
    present = (nH + nL) > 0; G = int(present.sum()); NH, NL = nH.sum(), nL.sum()
    pH, pL = yH.sum() / NH, yL.sum() / NL
    dd = (yH - pH * nH) / NH - (yL - pL * nL) / NL; dd = dd[present]
    diff = pH - pL; se = math.sqrt(G / (G - 1) * float((dd ** 2).sum()))
    both = (nH > 0) & (nL > 0); gaps = (yH[both] / nH[both] - yL[both] / nL[both])   # katılımcı kodu sırası (uc sıralı)
    mm = len(gaps); mean = gaps.mean(); sd = gaps.std(ddof=1); seM = sd / math.sqrt(mm)
    idx = np.floor(I.mulberry_stream(seed, B * mm).reshape(B, mm) * mm).astype(int); means = np.sort(gaps[idx].sum(1) / mm)
    bl, bh = float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))
    hist = np.zeros(10, int)
    for g in gaps:
        b = int(math.floor((g + 1) / 0.2 + 1e-9)); b = min(max(b, 0), 9); hist[b] += 1
    return dict(pH=pH, pL=pL, nH=int(NH), nL=int(NL), diff=diff, se=se, lo=diff - Z95 * se, hi=diff + Z95 * se, m=mm, skipped=G - mm, mean=mean, seM=seM, boot=(bl, bh),
                pos=int((gaps > 1e-12).sum()), zero=int((np.abs(gaps) <= 1e-12).sum()), neg=int((gaps < -1e-12).sum()), hist=hist.tolist())

def hetero(d, m):
    used = m & (d.pd >= 0); ids = sorted(set(d.sc[used].tolist())); idx = {s: i for i, s in enumerate(ids)}
    sc_i = np.array([idx[s] for s in d.sc[used]]); X = np.zeros((used.sum(), 2 + len(ids) - 1)); X[:, 0] = 1; X[:, 1] = d.lv[used]
    for r, j in enumerate(sc_i):
        if j > 0: X[r, 1 + j] = 1
    y = d.pd[used].astype(float); b, p, br = I.fit_logit(X, y)
    uniq = sorted(set(d.code[used].tolist())); cl = np.searchsorted(np.array(uniq), d.code[used]); G = len(uniq); V = I.cr1(X, y, p, br, cl, G)
    bs, Vs = b[2:], V[2:, 2:]; chi = float(bs @ np.linalg.solve(Vs, bs)); df = len(bs); F = (G - df) / (df * (G - 1)) * chi; df2 = G - df
    return dict(chi2=chi, df=df, F=F, df2=df2, p=float(fd.sf(F, df, df2)), pchi=float(chi2d.sf(chi, df)), G=G)

def log_hist(v, K=24):
    lo, hi = v.min(), v.max(); l0, l1 = math.log(lo), math.log(hi); counts = [0] * K
    for x in v:
        b = int(math.floor((math.log(x) - l0) / (l1 - l0) * K)); b = min(max(b, 0), K - 1); counts[b] += 1
    return counts

def expected(d, m):
    """kapsam maskesi m için tüm ekran değerleri"""
    E = {}; E['n'] = int(m.sum()); E['participants'] = int(len(set(d.code[m].tolist())))
    pdm = m & (d.pd >= 0)
    E['pd'] = cratio(d, pdm, d.pd == 1); E['dose'] = [cratio(d, pdm & (d.lv == l), d.pd == 1) for l in range(5)]
    E['cat'] = {dec: cratio(d, m, d.dec == dec) for dec in DECS}
    E['cond_cat'] = [{dec: cratio(d, m & (d.lv == l), d.dec == dec) for dec in DECS} for l in range(5)]
    E['gap'] = {k: gap(d, m, lo, hi, 1000, 12345) for k, (lo, hi) in CONTRASTS.items()}
    sup = m & np.isin(d.dec, ['private_support', 'public_defend'])
    E['hidden'] = {'all': cratio(d, sup, d.dec == 'private_support'), **{l: cratio(d, sup & (d.lv == l), d.dec == 'private_support') for l in range(5)}}
    E['rt'] = quant(d.rt[m]); E['rt_cond'] = [quant(d.rt[m & (d.lv == l)]) for l in range(5)]; E['rt_dec'] = {dec: quant(d.rt[m & (d.dec == dec)]) for dec in DECS}
    pm = [np.median(d.rt[m & (d.pid == i)]) for i in range(len(d.uc)) if (m & (d.pid == i)).any()]; E['rt_pmed'] = float(np.median(pm))
    E['rt_hist'] = log_hist(d.rt[m]); E['rt_flags'] = dict(fast=int((d.rt[m] < 1000).sum()), long=int((d.rt[m] > 120000).sum()))
    orders = sorted(set(d.order[m].tolist())); E['by_order'] = [dict(order=o, rt=quant(d.rt[m & (d.order == o)]), pd=float(d.pd[m & (d.order == o)].mean())) for o in orders]
    scs = sorted(set(d.sc[m].tolist())); E['scs'] = scs; E['sc'] = {s: cratio(d, pdm & (d.sc == s), d.pd == 1) for s in scs}
    E['heat_sc'] = {s: [(int((m & (d.sc == s) & (d.lv == l)).sum()), int((m & (d.sc == s) & (d.lv == l) & (d.pd == 1)).sum())) for l in range(5)] for s in scs}
    E['het'] = hetero(d, m)
    # örüntüler
    dom = {k: 0 for k in DECS + ['mixed']}; ent = []
    for i in range(len(d.uc)):
        mi = m & (d.pid == i)
        if not mi.any(): continue
        c = np.array([(d.dec[mi] == dec).sum() for dec in DECS]); mx = c.max(); tops = np.where(c == mx)[0]; dom[DECS[tops[0]] if len(tops) == 1 else 'mixed'] += 1
        pr = c[c > 0] / c.sum(); ent.append(float(-(pr * np.log2(pr)).sum()))
    E['dom'] = dom; maxH = math.log2(5); eh = [0] * 8
    for e in ent:
        b = int(math.floor(e / maxH * 8 + 1e-9)); eh[min(b, 7)] += 1
    E['ent'] = dict(q=quant(ent), hist=eh, maxH=maxH)
    cnt = np.zeros((5, 5), int)
    for i in range(len(d.uc)):
        ix = np.where(m & (d.pid == i))[0]
        if len(ix) < 2: continue
        ix = ix[np.argsort(d.order[ix], kind='stable')]
        for a, b in zip(ix[:-1], ix[1:]):
            if d.order[a] == d.order[b]: continue
            cnt[DECS.index(d.dec[a]), DECS.index(d.dec[b])] += 1
    N = int(cnt.sum()); rs, cs = cnt.sum(1), cnt.sum(0); E['trans'] = dict(counts=cnt.tolist(), N=N, repeat=float(np.trace(cnt) / N), expected=float(((rs / N) * (cs / N)).sum()), rows=(cnt / np.maximum(rs[:, None], 1)).tolist())
    g = lambda arr: sorted(set(arr[m].tolist()))
    E['grade'] = {v: dict(n=int((m & (d.grade == v)).sum()), parts=len(set(d.code[m & (d.grade == v)].tolist())), shares={dec: float((d.dec[m & (d.grade == v)] == dec).mean()) for dec in DECS}) for v in g(d.grade)}
    return E
