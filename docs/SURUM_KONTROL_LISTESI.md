# Sürüm kapısı — `v1.0.0`

`v1.0.0` etiketi yalnızca **Zorunlu** maddeler kapanınca oluşturulur. Şu an yalnızca aday etiketi **`v1.0.0-rc.1`** kullanılır. Durumlar bu listede gerçeğe göre işaretlenmiştir; çalıştırılmamış/doğrulanmamış hiçbir madde ✅ yazılmamıştır.

## Yazılım (bu depoda, yapıldı)
- ✅ 9 modül çalışıyor, ilk açılışta veri yok / boş durum (0 katılımcı · 0 karar · 0 oturum · "Veri bekleniyor").
- ✅ Birim testleri 183/183; Chrome e2e: Dinamikler 20 · Araştırma 56 · Ana sayfa 21 · Eşik 83 · Bütünlük 60 · ReproLab 100 · Davranış 197 · SchoolLab 104 · Vitrin 113 · PWA 58 · Erişilebilirlik 135 · Performans 54 ölçüm.
- ✅ Doğrulama katmanları K1 (bilinen-cevap), K2 (bağımsız Python/scipy/hashlib), K3 (simülasyon kalibrasyonu) — `docs/DOGRULAMA.md`.
- ✅ Çevrimdışı/PWA (kurulum, güncelleme, önbellek temizleme), TR/EN, mobil + akıllı tahta düzeni.
- ✅ Veri yerelliği: harici istek yok (e2e), veri depoya/önbelleğe/localStorage'a yazılmaz.
- ✅ Belgeler: kullanım kılavuzu, algoritmalar, mimari, çevrimdışı, doğrulama, erişilebilirlik, performans.

## Zorunlu — AÇIK (v1.0.0 öncesi)
- ✅ **R ile bağımsız doğrulama — sentetik test verisi:** CI'da `verify_threshold.R` 62/62, GLMM `lme4::glmer` 9/9 (`docs/R_DOGRULAMA.md`). GLMM uygulandı (duyarlılık analizi).
- ⬜ **R ile doğrulama — gerçek veri:** proje ekibi doğrulama paketini kendi R ortamında çalıştırıp raporu kaydetmeli.
- ⬜ **Proje ekibi işleri** (kapsam gereği yazılım dışı): rapor ve yapay zekâ/öğrenci katkı beyanı revizyonu; araştırma verisinin kaynak doğrulaması; Behavior tanımlarının ekip onayı.
- ⬜ **SchoolLab/Vitrin metinlerinin** okul rehberlik uzmanı incelemesi (yardım hattı 141 bilgisi yalnızca haber kaynaklarına dayanır; resmi kaynakla doğrulanmalı).
- ⬜ **Lisans kararı** (şu an `UNLICENSED`, depo private).

## Önerilen — AÇIK
- ⬜ Safari / Firefox / iOS elle deneme (otomatik testler yalnızca Chrome).
- ⬜ Ekran okuyucu denemesi (NVDA/VoiceOver/TalkBack) ve gerçek kullanıcı denemesi.
- ⬜ Gerçek cihaz (telefon, akıllı tahta, okul bilgisayarı) performans ölçümü; n=200 üstü ölçek.
- ⬜ Canlı https yayında çevrimdışı denemesi (yayın ayrı onay ister).
- ⬜ Küçük örneklem düzeltmeleri (t/F referansı, CR2): az kümede karar kuralının fazla sık "sapma var" demesi ölçüldü (`docs/DOGRULAMA.md`); şu an yalnızca uyarı vardır.
- ✅ CI: GitHub Actions (birim, R doğrulaması, 12 tarayıcı paketi) — `.github/workflows/ci.yml`.

## Onay gerektiren işlemler (yapılmadı)
Depoyu public yapma, canlı yayın/Pages, üretim Sheets/Apps Script/Supabase'e bağlanma, gerçek veri yükleme, ücretli hizmet/anahtar, protokol değişikliği, yeni veri toplama.
