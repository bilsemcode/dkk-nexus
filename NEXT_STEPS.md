# NEXT_STEPS
## Kullanıcıdan gerekenler
1. **Veri kaynağı belgesi**: "DKK Nihai Veri Aktarımı" 240 katılımcı/7.200 karar nasıl üretildi? (ham oturum günlüğü, tahsis kayıtları, kurum/tarih/öğrenci sayısı, MEB izni ile kurum eşlemesi: `BILSEM`, `FATMA-ZEHRA`, `TED-KOLEJI` hangi izinli kuruma karşılık geliyor?)
2. GitHub'da **boş PRIVATE repo `bilsemcode/dkk-nexus`** açın; sonra yerel depo push edilecek (bu oturumda gh belirteci geçersiz).
3. Yapay zekâ kullanım beyanının güncellenmesi kararı (Claude/Gemini katkısı).
## Geliştirme
1. Eski `buildOrder`'ın Node eşdeğeri + regresyon testi (deney korunumu).
2. Integrity arayüzü (rozetler, kalite raporu, manifest dışa aktarma).
3. Threshold arayüzü (grafikler, Web Worker, 1.000/5.000/10.000 tekrar).
4. R ortamında lme4 GLMM referansı; JS/Python ile karşılaştırma.
5. Dynamics (ABM) çekirdeği + testler.
