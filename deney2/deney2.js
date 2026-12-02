/* DKK NEXUS — Deney 2 alternatif arayüzü: YALNIZCA görsel süsleme.
   Deney betiğine (deney/index.html ile birebir aynı) hiçbir şey yazmaz; yalnızca ekrandaki durumu OKUR ve başlık, aşama göstergesi,
   ilerleme çubuğu, avatar ve alt bilgi çizer. Senaryolar, deney akışı, seçenek sırası, süre ölçümü ve kayıt mantığı değişmez.
   Görünür karar süresi göstergesi yalnızca gösterim (önizleme/test) modunda ya da ?demo=1 ile açılır; ölçümü etkilemez. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const body = document.body; if (!body || !$('study')) return;
  body.classList.add('d2');
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
    practice: svg('<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 8.5l2 2"/>'),
    code: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><circle cx="9" cy="12" r="2"/><path d="M13.5 10.5h4M13.5 13.5h3"/>'),
    chat: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>'),
    survey: svg('<rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 4.5V3.5h6v1M8.5 10h7M8.5 13.5h7M8.5 17h4"/>'),
    check: svg('<path d="M6 12.5l4 4 8-9" stroke-width="2.4"/>'),
    user: svg('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
    lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><path d="M12 14.5v2.5"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  };

  // ── Üst başlık: mevcut DG logosu ve "Dijital Grup İletişimi" (bağlantı durumu ve test uyarısı aynı öğelerdir, yalnızca taşınır)
  const hero = document.createElement('header'); hero.className = 'd2-hero';
  hero.innerHTML = `<div class="d2-deco" aria-hidden="true"><svg viewBox="0 0 800 120" preserveAspectRatio="xMaxYMid slice">
      <defs><linearGradient id="d2g" x1="0" x2="1"><stop offset="0" stop-color="#C6A56B" stop-opacity="0"/><stop offset=".6" stop-color="#C6A56B" stop-opacity=".9"/><stop offset="1" stop-color="#E2C88F" stop-opacity=".6"/></linearGradient>
      <linearGradient id="d2s" x1="0" x2="1"><stop offset="0" stop-color="#2F7D76" stop-opacity="0"/><stop offset="1" stop-color="#3E8F86" stop-opacity=".55"/></linearGradient>
      <pattern id="d2p" width="26" height="22.5" patternUnits="userSpaceOnUse"><path d="M6.5 0h13l6.5 11.25-6.5 11.25h-13L0 11.25z" fill="none" stroke="#fff" stroke-opacity=".05"/></pattern></defs>
      <rect width="800" height="120" fill="url(#d2p)"/>
      <path d="M260 120C420 104 520 60 640 30S780 0 800 0v120z" fill="url(#d2s)"/>
      <path d="M330 120C470 100 560 66 670 40S770 12 800 8" fill="none" stroke="url(#d2g)" stroke-width="2"/>
      <path d="M430 120C540 104 610 82 700 62S780 44 800 42" fill="none" stroke="#C6A56B" stroke-opacity=".35" stroke-width="1"/></svg></div>
    <div class="d2-hero-in"><div class="d2-logo-slot"></div><span class="d2-sep" aria-hidden="true"></span>
      <div class="d2-title"><b>Dijital Grup İletişimi</b><span>Katılımcı ekranı</span></div><div class="d2-hero-side"></div></div>`;
  const logo = document.querySelector('.top .logo'); if (logo) hero.querySelector('.d2-logo-slot').replaceWith(logo.cloneNode(true));
  const side = hero.querySelector('.d2-hero-side'); ['testNotice', 'sync'].forEach(id => { const el = $(id); if (el) side.appendChild(el); });
  body.insertBefore(hero, body.firstChild);

  // ── Aşama göstergesi + senaryo ilerlemesi (shell'in başında)
  const shell = document.querySelector('.shell');
  const STEPS = [['Bilgilendirme', 'info'], ['Alıştırma', 'practice'], ['Katılımcı kodu', 'code'], ['30 senaryo', 'chat'], ['Son anket', 'survey']];
  const steps = document.createElement('ol'); steps.className = 'd2-steps'; steps.setAttribute('aria-label', 'Uygulama aşamaları');
  steps.innerHTML = STEPS.map(([l, i], k) => (k ? '<li class="d2-line" aria-hidden="true"></li>' : '') + `<li class="d2-step" data-k="${k}" data-ico="${i}"><span class="d2-ico">${IC[i]}</span><span class="d2-label">${l}</span></li>`).join('');
  const prog = document.createElement('div'); prog.className = 'd2-progress'; prog.setAttribute('aria-hidden', 'true');
  prog.innerHTML = '<span>Senaryo <b class="d2-pn">1/30</b></span><div class="d2-bar"><i></i></div>';
  shell.insertBefore(prog, shell.firstChild); shell.insertBefore(steps, prog);

  // ── Alt bilgi
  const foot = document.createElement('footer'); foot.className = 'd2-foot';
  foot.innerHTML = `<div class="d2-pill d2-code">${IC.user}<span>Katılımcı kodu: <b class="d2-cv">—</b></span></div>
    <p class="d2-safe">${IC.lock}<span>Yanıtların gizlidir. Burada doğru ya da yanlış cevap yoktur. Kendini özgürce ifade edebilirsin.</span></p>
    <div class="d2-pill d2-time" hidden>${IC.clock}<span>Karar süresi: <b class="d2-tv">00:00</b></span></div>`;
  shell.appendChild(foot);

  const SCREEN_STEP = { start: 0, practice: 1, prepare: 2, study: 3, break: 3, awareness: 4, done: 5 };
  const readState = () => { try { return typeof state === 'object' && state ? state : null; } catch { return null; } }; // eslint-disable-line no-undef
  const DEMO = !!document.querySelector('[data-preview="test"]') || new URLSearchParams(location.search).has('demo');

  const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
  function sync() {
    const active = document.querySelector('.screen.active'); const k = active ? SCREEN_STEP[active.id] ?? 0 : 0;
    steps.querySelectorAll('.d2-step').forEach(li => {
      const i = +li.dataset.k, done = i < k, act = i === k;
      const key = done ? 'done' : act ? 'active' : 'todo'; if (li.dataset.st === key) return; li.dataset.st = key; // yalnızca değişince yaz (gözlemci döngüsü olmaz)
      li.classList.toggle('is-done', done); li.classList.toggle('is-active', act);
      if (act) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.querySelector('.d2-ico').innerHTML = done ? IC.check : IC[li.dataset.ico];
    });
    const inStudy = active && (active.id === 'study' || active.id === 'break');
    if (prog.classList.contains('on') !== !!inStudy) prog.classList.toggle('on', !!inStudy);
    const pt = ($('progressText') || {}).textContent || ''; const m = pt.match(/(\d+)\s*\/\s*30/);
    set(prog.querySelector('.d2-pn'), (m ? m[1] : '1') + '/30');
    const w = ($('progressFill') && $('progressFill').style.width) || '0%', bar = prog.querySelector('i'); if (bar.style.width !== w) bar.style.width = w;
    const st = readState(); set(foot.querySelector('.d2-cv'), (st && st.code) || '—');
    const tb = foot.querySelector('.d2-time'); if (!(active && active.id === 'study') && !tb.hidden) tb.hidden = true; // süre yalnızca senaryo ekranında
  }
  // Mesajlar: her mesaja aynı biçimde avatar (baş harf) ve balon eklenir; metin ve sıra değişmez
  function decorate(box) {
    box.querySelectorAll('.msg').forEach(msg => {
      if (msg.querySelector('.d2-av')) return;
      const who = msg.querySelector('.who'); if (!who) return;
      const text = [...msg.childNodes].filter(n => n !== who);
      const span = document.createElement('span'); span.className = 'd2-text'; text.forEach(n => span.appendChild(n)); msg.appendChild(span);
      const av = document.createElement('span'); av.className = 'd2-av'; av.setAttribute('aria-hidden', 'true');
      av.textContent = (who.textContent.trim()[0] || '?').toLocaleUpperCase('tr'); msg.insertBefore(av, who);
    });
  }
  const mo = new MutationObserver(() => { ['messages', 'practiceMessages'].forEach(id => $(id) && decorate($(id))); sync(); });
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style'] });
  sync(); ['messages', 'practiceMessages'].forEach(id => $(id) && decorate($(id)));

  // Sabit yerleşim: sohbet alanı ve karar kartları 30 senaryonun EN UZUNUNA göre tek bir yüksekliğe sabitlenir; böylece kartlar
  // senaryodan senaryoya yukarı-aşağı kaymaz. Ölçüm ekran dışı bir kopyada, deneyin verisi yalnızca okunarak yapılır (senaryo
  // açılırken ek iş yok; süre ölçümü etkilenmez). Genişlik değişince (döndürme/yeniden boyutlandırma) yeniden hesaplanır.
  const msgHtml = list => list.map(([w, t]) => '<div class="msg"><div class="who">' + esc(w) + '</div>' + esc(t) + '</div>').join('');
  const esc = v => String(v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
  let lastW = 0;
  function stabilize() {
    let S, R, C, G; try { S = scenarios; R = reactionSets; C = choiceBase; G = commentOwnerGenitive; } catch { return; } // eslint-disable-line no-undef
    const cs = getComputedStyle(shell), w = Math.round(shell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    if (!w || w === lastW) return; lastW = w;
    const probe = document.createElement('div'); probe.className = 'card study'; probe.setAttribute('aria-hidden', 'true'); probe.inert = true;
    probe.style.cssText = `display:block;position:absolute;left:-99999px;top:0;visibility:hidden;width:${w}px`;
    probe.innerHTML = '<div class="studygrid"><div class="chat"><div class="chathead"><b>Grup</b><span>Grup konuşması</span></div><div class="messages"></div></div><div class="decision"><div class="choices"></div></div></div>';
    body.appendChild(probe);
    const pm = probe.querySelector('.messages'), pc = probe.querySelector('.choices'); let mh = 0, ch = 0;
    for (const sc of S) {
      const set = R[sc.id] || { defend: [], neutral: [] };
      const peers = [0, 1, 2, 3].map(i => { const d = set.defend[i] || '', n = set.neutral[i] || ''; return ['Ali', d.length > n.length ? d : n]; });
      pm.innerHTML = msgHtml([...sc.pre, sc.aggr, ...peers]); decorate(pm); mh = Math.max(mh, pm.offsetHeight);
      const owner = G(sc.aggr[0]);
      pc.innerHTML = C.map(c => '<div class="choice">' + esc(c.label.replace('{yorumSahibi}', owner)) + '</div>').join('');
      pc.querySelectorAll('.choice').forEach(x => { ch = Math.max(ch, x.offsetHeight); });
    }
    probe.remove();
    body.style.setProperty('--d2-mh', mh + 'px'); body.style.setProperty('--d2-ch', ch + 'px');
  }
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(stabilize, 120); });
  stabilize(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastW = 0; stabilize(); });

  // Gösterim modunda karar süresi: deneyin kendi başlangıç zamanını (state.scenarioStartedAt) yalnızca okur; geri sayım ve uyarı yok
  if (DEMO) {
    const box = foot.querySelector('.d2-time'), tv = foot.querySelector('.d2-tv'); let frozen = null;
    setInterval(() => {
      const st = readState(), study = $('study'); const on = !!(st && study && study.classList.contains('active') && st.scenarioStartedAt);
      box.hidden = !on; if (!on) { frozen = null; return; }
      const locked = !!document.querySelector('#choices .choice:disabled');
      const ms = locked ? (frozen ??= performance.now() - st.scenarioStartedAt) : (frozen = null, performance.now() - st.scenarioStartedAt);
      const s = Math.max(0, Math.floor(ms / 1000)); set(tv, String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'));
    }, 250);
  }
})();
