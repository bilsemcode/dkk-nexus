# Sistemdeki OFL lisanslı DM Sans ve Bitter değişken yazı tiplerini Latin + Türkçe alt-kümesine indirger (çevrimdışı PWA için).
# Kullanım: python3 -I tools/build-fonts.py   (fonttools gerekir; ağ gerekmez)
import shutil
from fontTools import subset
from fontTools.ttLib import TTFont
SRC = '/usr/share/fonts/truetype/google-fonts/ofl'
JOBS = [('dmsans/DMSans[opsz,wght].ttf', 'dmsans.woff', 'dmsans/OFL.txt', 'OFL-DMSans.txt'),
        ('bitter/Bitter[wght].ttf', 'bitter.woff', 'bitter/OFL.txt', 'OFL-Bitter.txt')]
UNICODES = list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x00D7, 0x2264, 0x2265, 0x2248, 0x2260, 0x00B1, 0x00B2, 0x00B3, 0x2070, 0x2071, 0x2074, 0x2075, 0x2080, 0x2081, 0x2082, 0x2083, 0x221E, 0x20BA]
for src, out, lic, licout in JOBS:
    opts = subset.Options(); opts.flavor = 'woff'; opts.layout_features = ['*']; opts.name_IDs = ['*']; opts.notdef_outline = True; opts.hinting = False
    font = TTFont(f'{SRC}/{src}'); sub = subset.Subsetter(opts); sub.populate(unicodes=UNICODES); sub.subset(font)
    font.flavor = 'woff'; font.save(f'assets/fonts/{out}')
    shutil.copy(f'{SRC}/{lic}', f'assets/fonts/{licout}')
    print(out, 'ok')
