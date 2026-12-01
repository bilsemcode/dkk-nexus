import { addStrings } from './i18n.js';
const TR = {
  'pwa.ready': 'Çevrimdışı hazır', 'pwa.registering': 'Çevrimdışı kullanım hazırlanıyor…', 'pwa.update': 'Yeni sürüm hazır',
  'pwa.unsupported': 'Çevrimdışı kurulum bu bağlamda yok', 'pwa.unsupportedHint': 'Tarayıcı destekliyorsa https:// veya localhost üzerinden açın.',
  'pwa.disabled': 'Çevrimdışı önbellek kapalı', 'pwa.cleared': 'Çevrimdışı önbellek silindi', 'pwa.clearedHint': 'Sayfa yenilenince yeniden kurulur.',
  'pwa.error': 'Çevrimdışı kurulum başarısız', 'pwa.errorHint': 'Uygulama çalışmaya devam eder. Bağlantıyı kontrol edip sayfayı yenileyin.', 'pwa.blocked': 'Bu önizlemede çevrimdışı kurulum yok', 'pwa.blockedHint': 'Bu görüntüleme ortamı çevrimdışı önbelleğe (service worker) izin vermez. Tüm analizler burada da çalışır; çevrimdışı kullanım ve uygulama kurulumu için yayın adresini (https) açın.', 'pwa.tech': 'Teknik ayrıntı', 'pwa.sub': '{n} dosya · sürüm {v}', 'pwa.subProgress': '{c}/{n} dosya önbellekte',
  'pwa.offlineChip': 'Çevrimdışı', 'pwa.offlineTitle': 'Bağlantı yok. DKK NEXUS çalışmaya devam eder; veri setleri zaten yalnızca bu cihazdadır.',
  'pwa.install': 'Uygulamayı yükle', 'pwa.apply': 'Yeni sürümü uygula', 'pwa.applyNow': 'Yine de uygula', 'pwa.cancel': 'Vazgeç',
  'pwa.applyHint': 'Sayfa yenilenecek.', 'pwa.applyWarn': 'Yenileme, yüklediğiniz veri setini bellekten siler (veriler hiçbir yere kaydedilmez). Önce sonuçları dışa aktarın.',
  'pwa.clear': 'Çevrimdışı önbelleği temizle', 'pwa.more': 'Çevrimdışı ayrıntıları',
  'pwa.privacy': 'Önbellekte yalnızca uygulama dosyaları bulunur; veri setleriniz hiçbir zaman saklanmaz.',
};
const EN = {
  'pwa.ready': 'Ready offline', 'pwa.registering': 'Preparing offline use…', 'pwa.update': 'New version ready',
  'pwa.unsupported': 'Offline install is not available here', 'pwa.unsupportedHint': 'If your browser supports it, open the app over https:// or localhost.',
  'pwa.disabled': 'Offline cache is off', 'pwa.cleared': 'Offline cache cleared', 'pwa.clearedHint': 'It is set up again when the page reloads.',
  'pwa.error': 'Offline setup failed', 'pwa.errorHint': 'The app keeps working. Check the connection and reload the page.', 'pwa.blocked': 'No offline install in this preview', 'pwa.blockedHint': 'This viewing environment does not allow the offline cache (service worker). All analyses still work here; for offline use and installing the app, open the published (https) address.', 'pwa.tech': 'Technical detail', 'pwa.sub': '{n} files · version {v}', 'pwa.subProgress': '{c}/{n} files cached',
  'pwa.offlineChip': 'Offline', 'pwa.offlineTitle': 'No connection. DKK NEXUS keeps working; datasets are only on this device anyway.',
  'pwa.install': 'Install app', 'pwa.apply': 'Apply new version', 'pwa.applyNow': 'Apply anyway', 'pwa.cancel': 'Cancel',
  'pwa.applyHint': 'The page will reload.', 'pwa.applyWarn': 'Reloading removes the dataset you loaded from memory (data is never saved anywhere). Export your results first.',
  'pwa.clear': 'Clear offline cache', 'pwa.more': 'Offline details',
  'pwa.privacy': 'The cache holds app files only; your datasets are never stored.',
};
addStrings(TR, EN);
