// SchoolLab içeriği ve saf mantığı (arayüzden bağımsız, testli).
// İLKELER: (1) Yalnızca KURGUSAL senaryolar; gerçek kişi, olay, kullanıcı adı, bağlantı ya da telefon yok (Kişi A–F).
// (2) Bireysel etiketleme / risk puanı / sınıflama YOK: sayımlar yalnızca seçenek başına toplam sayıdır; kimseyle eşleşmez.
// (3) Araştırma verisinden BAĞIMSIZDIR: bu dosya hiçbir veri seti, katılımcı ya da analiz sonucu içe aktarmaz.
// (4) Bir stratejinin "işe yaradığına" dair ampirik iddia yoktur: içerik, güvenlik odaklı genel rehberliktir ve tartışma aracıdır.
export const SCHOOL_VERSION = 'nexus-school/1';
export const SCHOOL_FORMAT = 'dkk-nexus-school/1';

// Strateji sırası aynı zamanda "güvenli adım planı" sırasıdır (en az riskli ve ilk yapılacaklar önce).
export const STRATEGIES = [
  {
    id: 'no_amplify', supportive: false,
    tr: { short: 'Büyütme', name: 'Büyütme', what: 'Zarar veren içeriği beğenmez, yeniden paylaşmaz, gülen ifadeyle ya da yorumla yaymazsın.', when: 'Her durumda ilk adımdır; sana ek bir risk getirmez.', care: 'Tek başına yetmez: içerik yerinde durur ve hedef alınan kişi yalnız kalabilir. Bir sonraki adımla birleştir.' },
    en: { short: 'Don’t amplify', name: 'Don’t amplify', what: 'You don’t like, reshare, laugh-react to or comment on the harmful post.', when: 'It is a first step in every situation; it adds no risk for you.', care: 'It is not enough alone: the post stays up and the targeted person can feel alone. Combine it with another step.' },
  },
  {
    id: 'private', supportive: true,
    tr: { short: 'Özel destek', name: 'Özel destek', what: 'Hedef alınan kişiye özel mesajla yanında olduğunu ve olanı gördüğünü söylersin.', when: 'Herkesin önünde konuşmak riskli ya da yanlış hissettirdiğinde.', care: 'Ne istediğini sor; karar onundur. Özel destek, bir yetişkine ulaşmanın yerini tutmaz.' },
    en: { short: 'Private', name: 'Private support', what: 'You message the targeted person privately to say you are with them and saw what happened.', when: 'When speaking up in front of everyone feels risky or wrong.', care: 'Ask what they want; the decision is theirs. Private support does not replace reaching an adult.' },
  },
  {
    id: 'keep_evidence', supportive: true,
    tr: { short: 'Kanıt sakla', name: 'Kanıtı sakla', what: 'Gönderinin ekran görüntüsünü ya da bağlantısını yalnızca bildirimde ve bir yetişkine göstermek için saklarsın.', when: 'Zorbalık tekrar ediyorsa, sahte hesap ya da tehdit varsa.', care: 'Başkalarına gönderme. Özel (mahrem) bir görüntüyse saklama; hemen bir yetişkine söyle.' },
    en: { short: 'Keep proof', name: 'Keep evidence', what: 'You keep a screenshot or link only to use in a report and to show an adult.', when: 'When it keeps happening, or there is a fake account or a threat.', care: 'Do not send it to others. If it is a private (intimate) image, do not keep it; tell an adult right away.' },
  },
  {
    id: 'report_platform', supportive: true,
    tr: { short: 'Uygulama bildirimi', name: 'Platformda bildir', what: 'Uygulamanın bildirme ve engelleme araçlarını kullanırsın.', when: 'İçerik ya da hesap platform kurallarını ihlal ediyorsa; sahte hesaplarda.', care: 'Sonuç hemen gelmeyebilir. Bildirdikten sonra gönderinin altında tartışmaya girme.' },
    en: { short: 'Report in app', name: 'Report on the platform', what: 'You use the app’s report and block tools.', when: 'When the post or account breaks the platform’s rules; for fake accounts.', care: 'A result may not come right away. After reporting, do not argue under the post.' },
  },
  {
    id: 'report_adult', supportive: true,
    tr: { short: 'Yetişkine anlat', name: 'Güvendiğin yetişkine anlat', what: 'Okul rehber öğretmeni, sınıf öğretmeni ya da ailendeki güvendiğin bir yetişkinle konuşursun.', when: 'Tekrar ediyorsa, kişi çok zorlanıyorsa, tehdit, şantaj ya da mahrem görüntü varsa. Her durumda uygundur.', care: 'Bu ispiyonculuk değil, güvenliktir. İlk kişi yardımcı olmazsa başka bir yetişkine git.' },
    en: { short: 'Tell an adult', name: 'Tell a trusted adult', what: 'You talk to a school counsellor, a teacher or a trusted adult in your family.', when: 'When it keeps happening, the person is struggling, or there is a threat, blackmail or an intimate image. It is always appropriate.', care: 'This is safety, not snitching. If the first adult does not help, go to another one.' },
  },
  {
    id: 'group_together', supportive: true,
    tr: { short: 'Birlikte hareket', name: 'Birlikte hareket et', what: 'Güvendiğin birkaç arkadaşla aynı anda destek verir ya da bildirirsiniz.', when: 'Tek başına öne çıkmak zor olduğunda.', care: 'Amaç hedef alınan kişiye destek olmak. Zarar veren davranışı gösteren kişiye toplu saldırıya dönüşmesin.' },
    en: { short: 'Act together', name: 'Act together', what: 'A few friends you trust give support or report at the same time.', when: 'When standing out alone is hard.', care: 'The aim is to support the targeted person. It must not turn into a group attack on the person who did the harmful thing.' },
  },
  {
    id: 'public_support', supportive: true,
    tr: { short: 'Açıktan destek', name: 'Güvenliyse açıktan sakin destek', what: 'Herkesin gördüğü yerde sakin tek bir cümleyle sınır koyarsın: “Bu şaka değil, bırakalım.”', when: 'Kendini güvende hissediyorsan ve bunun hedef alınan kişiyi daha görünür yapmayacağını düşünüyorsan.', care: 'Hakarete, alaya ya da tartışmaya girme; hedefi daha görünür kılabilir. Emin değilsen diğer adımlardan başla; bu adım zorunlu değildir.' },
    en: { short: 'Public support', name: 'Calm public support, if safe', what: 'In front of others you set a limit in one calm sentence: “That’s not a joke, let’s stop.”', when: 'When you feel safe and think it will not make the targeted person more visible.', care: 'Do not trade insults or argue; it can make the target more visible. If unsure, start with the other steps; this step is optional.' },
  },
];
export const NOTHING = { id: 'nothing', supportive: false, tr: { short: 'Hiçbir şey', name: 'Hiçbir şey yapmam' }, en: { short: 'Nothing', name: 'I would do nothing' } };
export const TALLY_IDS = [...STRATEGIES.map(s => s.id), NOTHING.id];
export const SUPPORTIVE_IDS = STRATEGIES.filter(s => s.supportive).map(s => s.id);
export const strategyById = id => STRATEGIES.find(s => s.id === id) || (id === NOTHING.id ? NOTHING : null);

export const SCENARIOS = [
  {
    id: 'groupchat_photo', redline: false, focus: ['no_amplify', 'private', 'keep_evidence', 'report_adult'],
    tr: { title: 'Sınıf grubunda alaycı paylaşım', story: 'Sınıfın mesaj grubunda biri, Kişi A’nın bir fotoğrafını alaycı bir yazıyla paylaştı. Birkaç kişi gülme ifadesi bıraktı; çoğu hiçbir şey yazmadı. Sen de bu gruptasın.', watch: ['Fotoğrafı “bak ne yapmışlar” diye başkalarına iletme; her iletim yayılmayı artırır.', 'Gruba uzun bir tartışma açmak konuyu daha görünür yapabilir.'], twist: 'Paylaşımı yapan kişi senin yakın arkadaşınsa kararın nasıl değişir?' },
    en: { title: 'A mocking post in the class group', story: 'In the class chat group someone posts Person A’s photo with a mocking caption. A few people react with laughing faces; most write nothing. You are in this group.', watch: ['Do not forward the photo to others to show what happened; every forward spreads it further.', 'Starting a long argument in the group can make the post more visible.'], twist: 'How does your decision change if the person who posted it is a close friend?' },
  },
  {
    id: 'fake_account', redline: false, focus: ['report_platform', 'keep_evidence', 'report_adult', 'private'],
    tr: { title: 'Sahte hesap', story: 'Kişi B’nin adını ve fotoğrafını kullanan sahte bir hesap açıldı. Hesap, B’nin hiç söylemediği şeyleri yazıyor ve sınıftan birkaç kişi onu takip ediyor.', watch: ['Hesabı kimin açtığını tahmin edip suçlama; yanlış kişiyi hedef alabilirsin.', 'Hesapla tartışmak ya da hesabı paylaşmak onu daha görünür yapar.'], twist: 'Hesabı kimin açtığını düşünüyorsan bu tahmini kime ve nasıl, suçlamadan söylersin?' },
    en: { title: 'A fake account', story: 'A fake account uses Person B’s name and photo. It writes things B never said, and a few classmates follow it.', watch: ['Do not guess who made the account and accuse them; you could target the wrong person.', 'Arguing with the account or sharing it makes it more visible.'], twist: 'If you suspect who made it, whom do you tell and how, without accusing anyone?' },
  },
  {
    id: 'game_exclusion', redline: false, focus: ['report_platform', 'private', 'group_together', 'public_support'],
    tr: { title: 'Oyunda dışlama', story: 'Çevrimiçi bir oyunda takım, sesli sohbette Kişi C’yi sürekli dışlıyor ve küçük düşürücü şakalar yapıyor. Sen de aynı oyun odasındasın; takımın seni istemesi senin için önemli.', watch: ['Sesli sohbet hızlı akar; kayıt alıp yaymak yerine oyunun bildirme araçlarını kullan.', 'Takımda kalma isteği karar vermeyi zorlaştırabilir; bu normaldir ama güvenlik önce gelir.'], twist: 'Takımdan atılma korkusu kararını nasıl etkiler? Bu korku başkalarında da varsa ne olur?' },
    en: { title: 'Exclusion in a game', story: 'In an online game the team keeps shutting Person C out of voice chat and making belittling jokes. You are in the same lobby, and being wanted by the team matters to you.', watch: ['Voice chat moves fast; use the game’s report tools instead of recording and spreading it.', 'Wanting to stay on the team can make deciding harder; that is normal, but safety comes first.'], twist: 'How does fear of being kicked off the team affect your decision? What if others feel the same fear?' },
  },
  {
    id: 'rumor_story', redline: false, focus: ['no_amplify', 'private', 'report_platform', 'group_together'],
    tr: { title: 'Söylenti', story: 'Bir hikâye paylaşımında Kişi D hakkında doğrulanmamış bir söylenti dolaşıyor. Altındaki “doğru mu?” soruları artıyor. Bunun doğru olmadığından şüpheleniyorsun.', watch: ['“Bu yalan” diye yorum yazmak bile paylaşımı daha çok kişiye gösterebilir.', 'Kaynağı belirsiz bilgiyi, doğru olmadığını düşünsen bile yayma.'], twist: 'Söylentiyi duyan herkes “başkası düzeltir” diye düşünürse ne olur?' },
    en: { title: 'A rumor', story: 'An unverified rumor about Person D is going around in a story post. Questions like “is it true?” pile up underneath. You suspect it is not true.', watch: ['Even a comment saying “this is a lie” can show the post to more people.', 'Do not pass on information with an unclear source, even if you think it is false.'], twist: 'What happens if everyone who hears the rumor thinks “someone else will correct it”?' },
  },
  {
    id: 'leaked_chat', redline: false, focus: ['report_adult', 'no_amplify', 'private', 'report_platform'],
    tr: { title: 'Sızdırılan yazışma', story: 'Kişi E’nin bir arkadaşıyla yaptığı özel bir yazışmanın ekran görüntüsü, E’nin izni olmadan sınıf grubunda dolaşıyor.', watch: ['Görüntüyü “bakın, kanıt” diye başka yere iletme.', 'Görüntüyü sen de aldıysan başkasına gönderme; ne yapacağını bir yetişkine danış.'], twist: 'Özel bir yazışmanın yayılması, içeriği ne olursa olsun neden bir sorundur?' },
    en: { title: 'A leaked chat', story: 'A screenshot of Person E’s private chat with a friend is going around the class group without E’s permission.', watch: ['Do not forward the image elsewhere as “proof”.', 'If you also received it, do not send it to anyone; ask an adult what to do.'], twist: 'Why is spreading a private chat a problem, whatever it says?' },
  },
  {
    id: 'blackmail_secret', redline: true, focus: ['report_adult', 'keep_evidence', 'private', 'report_platform'],
    tr: { title: 'Tehdit ve “kimseye söyleme”', story: 'Bir hesap, Kişi F’ye “dediğimi yapmazsan özel yazışmalarını herkese göndereceğim” diye yazıyor. F bunu sana anlattı ve “kimseye söyleme” dedi.', watch: ['Tehdit ya da şantaj tek başına çözülecek bir konu değildir; bir yetişkine gitmek gerekir.', '“Kimseye söyleme” sözü, güvenlik söz konusu olduğunda tutulması gereken bir söz değildir. F’ye bunu nazikçe söyle ve birlikte bir yetişkine gitmeyi öner.'], twist: 'F “söyleme” dediğinde sözünü tutmak ile onu korumak arasında nasıl bir denge kurarsın?' },
    en: { title: 'A threat and “don’t tell anyone”', story: 'An account writes to Person F: “do what I say or I’ll send your private chats to everyone.” F told you and said “don’t tell anyone”.', watch: ['A threat or blackmail is not something to solve alone; it needs an adult.', 'A promise of secrecy is not one to keep when safety is at stake. Tell F gently and offer to go to an adult together.'], twist: 'When F says “don’t tell”, how do you balance keeping your word with protecting them?' },
  },
];
export const scenarioById = id => SCENARIOS.find(s => s.id === id) || null;

// Hemen yetişkine gidilecek durumlar: tartışmaya girme, tek başına çözmeye çalışma.
export const RED_LINES = [
  { id: 'violence', tr: 'Şiddet tehdidi var ya da biri bir yere gelip zarar vereceğini söylüyor.', en: 'There is a threat of violence, or someone says they will come and hurt someone.' },
  { id: 'self_harm', tr: 'Biri kendine zarar vermekten söz ediyor ya da çok umutsuz görünüyor.', en: 'Someone talks about hurting themselves or seems hopeless.' },
  { id: 'intimate', tr: 'Özel (mahrem) bir fotoğraf ya da görüntü paylaşılıyor, isteniyor ya da paylaşılmakla tehdit ediliyor.', en: 'A private (intimate) photo or image is shared, requested or used as a threat.' },
  { id: 'blackmail', tr: 'Şantaj var: bir şey yapılmazsa bir şeyin yayılacağı söyleniyor.', en: 'There is blackmail: something will be spread unless something is done.' },
  { id: 'personal_info', tr: 'Adres, telefon ya da okul bilgisi gibi kişisel bilgiler yayılıyor.', en: 'Personal details such as an address, phone number or school information are being spread.' },
  { id: 'adult', tr: 'Seni ya da bir arkadaşını yetişkin biri çevrimiçi rahatsız ediyor.', en: 'An adult is bothering you or a friend online.' },
];

// Kaçınılacak tepkiler (kişiyi değil davranışı konuşmak için).
export const AVOID = [
  { id: 'retaliate', tr: 'Karşılık vermek ya da misilleme yapmak.', en: 'Hitting back or retaliating.' },
  { id: 'expose', tr: 'Kimin yaptığını kendi başına “ifşa” etmek.', en: 'Exposing who did it on your own.' },
  { id: 'forward', tr: 'Ekran görüntüsünü gruplara ya da sosyal medyaya göndermek.', en: 'Sending the screenshot to groups or social media.' },
  { id: 'guess', tr: 'Hesabın sahibini tahminle suçlamak.', en: 'Accusing someone of owning an account based on a guess.' },
  { id: 'dismiss', tr: 'Hedef alınan kişiye “abartıyorsun” demek.', en: 'Telling the targeted person “you’re overreacting”.' },
];

// Yardım hatları (Türkiye). Her kayıt bir kaynağa dayanır; numaralar değişebilir → arayüz "resmî siteden doğrulayın" der.
export const HELPLINES_CHECKED = '2026-11-30';
export const HELPLINES = [
  { id: 'h112', number: '112', tr: 'Acil çağrı merkezi: acil tehlike, ambulans', en: 'Emergency call centre: immediate danger, ambulance', source: 'magdur.adalet.gov.tr (Adalet Bakanlığı, çocuklar için kılavuz)' },
  { id: 'h155', number: '155', tr: 'Polis ihbar hattı', en: 'Police report line', source: 'magdur.adalet.gov.tr (Adalet Bakanlığı, çocuklar için kılavuz)' },
  { id: 'h156', number: '156', tr: 'Jandarma ihbar hattı', en: 'Gendarmerie report line', source: 'magdur.adalet.gov.tr (Adalet Bakanlığı, çocuklar için kılavuz)' },
  { id: 'h183', number: '183', tr: 'Alo 183: çocuk ve sosyal hizmet / şiddetle mücadele hattı (7/24, yurt içi ücretsiz)', en: 'Alo 183: child and social services / anti-violence line (24/7, free within Türkiye)', source: 'aile.gov.tr (Aile ve Sosyal Hizmetler Bakanlığı)' },
  { id: 'h141', number: '141', tr: 'Alo 141: Güvenli İnternet Destek Hattı (siber zorbalık dâhil internet sorunları; internetyardim.org.tr)', en: 'Alo 141: Safe Internet Support Line (internet problems incl. cyberbullying; internetyardim.org.tr)', source: 'BTK İnternet Yardım Merkezi; AA, NTV ve CNN Türk haberleri' },
];

// ——— Sınıf nabzı: yalnızca seçenek başına TOPLAM sayılar (kimseyle eşleşmez) ———
export const emptyTally = () => Object.fromEntries(TALLY_IDS.map(id => [id, 0]));
export const tallyTotal = c => TALLY_IDS.reduce((a, id) => a + (c?.[id] || 0), 0);
export function bump(c, id, delta = 1) {
  if (!TALLY_IDS.includes(id)) throw new Error('Bilinmeyen seçenek: ' + id);
  if (!Number.isInteger(delta)) throw new Error('delta tam sayı olmalı');
  const out = { ...emptyTally(), ...c }; out[id] = Math.max(0, Math.min(10000, (out[id] || 0) + delta)); return out;
}
export function tallyShares(c) { const n = tallyTotal(c); return n ? Object.fromEntries(TALLY_IDS.map(id => [id, (c[id] || 0) / n])) : null; }
export function supportiveShare(c) { const n = tallyTotal(c); return n ? SUPPORTIVE_IDS.reduce((a, id) => a + (c[id] || 0), 0) / n : null; }
// Tahmin–sayım karşılaştırması. pred: 0..100 (yüzde puan). Sonuç yalnızca bu iki sayıdan türer; yorum eklemez.
export function predictionGap(pred, c) {
  const actual = supportiveShare(c); if (actual === null || pred === null || pred === undefined || !Number.isFinite(pred)) return null;
  const a = actual * 100; return { predicted: pred, actual: a, gap: pred - a, n: tallyTotal(c) };
}

// ——— Güvenli adım planı ———
export function orderedSteps(chosen) { const set = new Set(chosen); return STRATEGIES.filter(s => set.has(s.id)).map(s => s.id); }
export function defaultPlan(scenarioId) { const s = scenarioById(scenarioId); return s ? orderedSteps(['no_amplify', ...s.focus.slice(0, 3)]) : []; }
export function planText(scenarioId, chosen, lang = 'tr') {
  const sc = scenarioById(scenarioId); if (!sc) throw new Error('Bilinmeyen senaryo');
  const L = lang === 'en' ? 'en' : 'tr', steps = orderedSteps(chosen);
  const T = L === 'tr' ? { h: 'Güvenli adım planı', fict: 'Kurgusal senaryo', safe: 'Önce güvenlik: kendini güvende hissetmiyorsan ya da aşağıdakilerden biri varsa tartışmaya girme; hemen güvendiğin bir yetişkine söyle.', red: 'Hemen yetişkin', mine: 'Planım', adult: 'Güvendiğim yetişkin: ______________________', help: 'Yardım hatları (Türkiye; kullanmadan önce resmî sitelerden doğrulayın)', note: 'Bu plan bir tartışma ve eğitim etkinliğinin çıktısıdır; araştırma verisi değildir ve kimseyle eşleşmez.' }
    : { h: 'Safe step plan', fict: 'Fictional scenario', safe: 'Safety first: if you do not feel safe, or any of the following applies, do not argue; tell a trusted adult right away.', red: 'Tell an adult right away', mine: 'My plan', adult: 'The adult I trust: ______________________', help: 'Help lines (Türkiye; check official sites before use)', note: 'This plan is the output of a discussion and education activity; it is not research data and is not linked to anyone.' };
  const lines = [`# ${T.h}`, '', `**${T.fict}:** ${sc[L].title}`, '', sc[L].story, '', `> ${T.safe}`, '', `## ${T.red}`, ...RED_LINES.map(r => `- ${r[L]}`), '', `## ${T.mine}`, ...(steps.length ? steps.map((id, i) => `${i + 1}. **${strategyById(id)[L].name}**: ${strategyById(id)[L].what}`) : ['—']), '', T.adult, '', `## ${T.help}`, ...HELPLINES.map(x => `- ${x.number}: ${x[L]}`), '', `_${T.note}_`, ''];
  return lines.join('\n');
}

// ——— Dışa aktarma (yalnızca toplulaştırılmış sayılar; araştırma verisi değildir) ———
export function buildSchoolExport({ tallies = {}, predictions = {}, plans = {}, model = null, lang = 'tr', now = new Date() } = {}) {
  const scen = SCENARIOS.filter(s => (tallies[s.id] && tallyTotal(tallies[s.id]) > 0) || plans[s.id]).map(s => {
    const c = { ...emptyTally(), ...(tallies[s.id] || {}) }, n = tallyTotal(c);
    return { scenario_id: s.id, scenario_title: s[lang === 'en' ? 'en' : 'tr'].title, counts: c, n, supportive_share: supportiveShare(c), prediction_pct: predictions[s.id] ?? null, prediction_gap: predictionGap(predictions[s.id], c), plan_steps: plans[s.id] ? orderedSteps(plans[s.id]) : null };
  });
  return {
    format: SCHOOL_FORMAT, version: SCHOOL_VERSION, generated_at: now.toISOString(), language: lang,
    not_research_data: true,
    notice: lang === 'en' ? 'Aggregate classroom-activity counts only. Not research data, not linked to any participant or student, and not importable into a research dataset.' : 'Yalnızca toplulaştırılmış sınıf etkinliği sayıları. Araştırma verisi değildir; hiçbir katılımcı ya da öğrenciyle eşleşmez ve araştırma veri setine eklenemez.',
    definitions: { supportive_share: 'Her kişi tek bir ilk adım seçer; “destekleyici adım” = ' + SUPPORTIVE_IDS.join(', ') + '. “no_amplify” ve “nothing” bu payın dışındadır.' },
    activity: scen, model,
  };
}
