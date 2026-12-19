"""Generate per-frame evidence from the original PDF and Playwright captures.
Requires PyMuPDF and Pillow as development-only dependencies.
"""
from pathlib import Path
import fitz
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tests/visual/captures'
FILES = {1: '01-home.png', 2: '02-rawat-jalan-mobile.png', 3: '03-rawat-inap-mobile.png', 4: '04-igd-mobile.png', 5: '05-ruang-operasi-mobile.png', 6: '06-aktivitas-medis-mobile.png', 7: '07-dashboard.png'}
for index, name in enumerate(('rawat-jalan', 'rawat-inap', 'igd', 'ruang-operasi', 'aktivitas-medis')):
    FILES[8 + 2 * index] = f'{8 + 2 * index}-{name}.png'
    FILES[9 + 2 * index] = f'{9 + 2 * index}-{name}-selesai.png'

doc = fitz.open(ROOT / 'references/klinik.pdf')
for number in range(1, 18):
    page = doc[number - 1]
    pix = page.get_pixmap(alpha=False)
    ref = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    # PDF pages 2–6 contain a 44px operating-system status bar absent from the site.
    if 2 <= number <= 6:
        ref = ref.crop((0, 44, ref.width, ref.height))
    actual = Image.open(OUT / FILES[number]).convert('RGB')
    w = max(ref.width, actual.width)
    h = max(ref.height, actual.height)
    left = Image.new('RGB', (w, h), 'white'); left.paste(ref, (0, 0))
    right = Image.new('RGB', (w, h), 'white'); right.paste(actual, (0, 0))
    side = Image.new('RGB', (w * 2, h), 'white'); side.paste(left, (0, 0)); side.paste(right, (w, 0))
    side.save(OUT / f'frame-{number:02}-side-by-side.png', optimize=True)
    Image.blend(left, right, 0.5).save(OUT / f'frame-{number:02}-overlay.png', optimize=True)
print('Generated 17 side-by-side comparisons and 17 overlays. Mobile reference excludes 44px device status bar.')
