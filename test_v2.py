"""PopBooth v2 verification — headless Chromium via Playwright (runs ON the VPS).
Tests: pose picker 2/3/4/6, template filtering, all new templates, new filters,
compose PNG sizes for duo/strip6/filmstrip/grid/strip3, no console errors,
no horizontal overflow at 1280px and 390px.
"""
import json, os, subprocess, sys, time
sys.path.insert(0, '/tmp/shot-venv/lib/python3.10/site-packages')
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8123/'
DL = '/tmp/popbooth-test/dl'
os.makedirs(DL, exist_ok=True)

RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok), detail))
    print(('PASS' if ok else 'FAIL'), '-', name, ('| ' + str(detail) if detail else ''))

FAKE_PHOTO_JS = """
(async (count) => {
  const files = [];
  for (let k = 0; k < count; k++) {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 800, 600);
    g.addColorStop(0, ['#FF5C8A','#FFD93D','#5EEAD4','#B388FF'][k % 4]);
    g.addColorStop(1, '#26221C');
    x.fillStyle = g; x.fillRect(0, 0, 800, 600);
    x.fillStyle = '#FFFFFF'; x.font = '700 90px sans-serif';
    x.fillText('FOTO ' + (k + 1), 220, 320);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    files.push(new File([blob], 'foto' + k + '.png', { type: 'image/png' }));
  }
  const dt = new DataTransfer();
  files.forEach(f => dt.items.add(f));
  const input = document.getElementById('fileInput');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return files.length;
})
"""

def png_size(path):
    # Baca dimensi langsung dari header IHDR PNG (tanpa PIL).
    import struct
    with open(path, 'rb') as f:
        data = f.read(33)
    assert data[:8] == b'\x89PNG\r\n\x1a\n', 'bukan PNG: ' + path
    w, h = struct.unpack('>II', data[16:24])
    return (w, h)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        errors = []
        page.on('console', lambda m: errors.append('console.' + m.type + ': ' + m.text) if m.type in ('error',) else None)
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(BASE, wait_until='networkidle')
        page.wait_for_timeout(800)

        # --- pose picker exists, default 4 ---
        pose_btns = page.locator('.pose-btn')
        check('pose picker: 4 tombol', pose_btns.count() == 4, pose_btns.count())
        check('pose default 4 aktif', page.locator('.pose-btn.active .pose-num').inner_text() == '4')
        check('slot count awal 0/4', page.locator('#slotCount').inner_text() == '0/4')
        check('template pose 4 = 19 kartu', page.locator('.tpl-card').count() == 19, page.locator('.tpl-card').count())
        check('kategori Viral ada', page.locator('.cat-tab', has_text='Viral').count() == 1)
        check('filter 90s Fade ada', page.locator('.filter-chip', has_text='90s Fade').count() == 1)
        check('filter Fuji Film ada', page.locator('.filter-chip', has_text='Fuji Film').count() == 1)
        check('filter total 10', page.locator('.filter-chip').count() == 10, page.locator('.filter-chip').count())

        # --- pose 2 ---
        page.locator('.pose-btn', has_text='Duo').click()
        page.wait_for_timeout(300)
        check('pose 2: slot 0/2', page.locator('#slotCount').inner_text() == '0/2')
        check('pose 2: 3 kartu template', page.locator('.tpl-card').count() == 3, page.locator('.tpl-card').count())
        check('pose 2: template auto Coquette Bow', page.locator('.tpl-card.active .tpl-name').inner_text() == 'Coquette Bow')
        page.evaluate(FAKE_PHOTO_JS, 2)
        page.wait_for_function("document.getElementById('slotCount').textContent === '2/2'", timeout=8000)
        check('pose 2: upload 2 foto -> 2/2', True)
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        path2 = os.path.join(DL, 'duo.png')
        dl.save_as(path2)
        check('pose 2: compose PNG 1200x900', png_size(path2) == (1200, 900), png_size(path2))

        # --- pose 6 (foto lama tersimpan) ---
        page.locator('.pose-btn', has_text='Party').click()
        page.wait_for_timeout(300)
        check('pose 6: slot 2/6 (foto lama tersimpan)', page.locator('#slotCount').inner_text() == '2/6')
        check('pose 6: 3 kartu template', page.locator('.tpl-card').count() == 3, page.locator('.tpl-card').count())
        page.evaluate(FAKE_PHOTO_JS, 4)
        page.wait_for_function("document.getElementById('slotCount').textContent === '6/6'", timeout=8000)
        check('pose 6: upload 4 lagi -> 6/6', True)
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        path6 = os.path.join(DL, 'strip6.png')
        dl.save_as(path6)
        check('pose 6: compose PNG 600x2600', png_size(path6) == (600, 2600), png_size(path6))

        # --- pose 4: grid + filmstrip ---
        page.locator('.pose-btn', has_text='Klasik').click()
        page.wait_for_timeout(300)
        check('pose 4: slot 4/4 (foto lama)', page.locator('#slotCount').inner_text() == '4/4')
        page.locator('.tpl-card', has_text='Noir Editorial').click()
        page.wait_for_timeout(300)
        check('pose 4: pilih Noir Editorial', page.locator('.tpl-card.active .tpl-name').inner_text() == 'Noir Editorial')
        check('pose 4: preview aspect 1200/1800', page.locator('#stripPreview').evaluate("el => el.style.aspectRatio") == '1200 / 1800')
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        pathg = os.path.join(DL, 'grid.png')
        dl.save_as(pathg)
        check('pose 4 grid: compose PNG 1200x1800', png_size(pathg) == (1200, 1800), png_size(pathg))
        page.locator('.tpl-card', has_text='Filmstrip Horizontal').click()
        page.wait_for_timeout(300)
        check('pose 4: pilih Filmstrip', page.locator('.tpl-card.active .tpl-name').inner_text() == 'Filmstrip Horizontal')
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        pathf = os.path.join(DL, 'filmstrip.png')
        dl.save_as(pathf)
        check('pose 4 filmstrip: compose PNG 1800x600', png_size(pathf) == (1800, 600), png_size(pathf))

        # --- pose 3: matcha ---
        page.locator('.pose-btn', has_text='Trio').click()
        page.wait_for_timeout(300)
        check('pose 3: slot 3/3', page.locator('#slotCount').inner_text() == '3/3')
        check('pose 3: 4 kartu template', page.locator('.tpl-card').count() == 4, page.locator('.tpl-card').count())
        page.locator('.tpl-card', has_text='Matcha Green').click()
        page.wait_for_timeout(300)
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        path3 = os.path.join(DL, 'strip3.png')
        dl.save_as(path3)
        check('pose 3: compose PNG 600x1400', png_size(path3) == (600, 1400), png_size(path3))

        # --- semua template baru bisa dipilih + preview berubah ---
        new_templates = [
            ('Coquette Bow', 2), ('Peach Fizz', 2), ('Tiket Konser', 2),
            ('Matcha Green', 3),
            ('Sunset Gradient', 4), ('Butterfly Garden', 4), ('Noir Editorial', 4),
            ('Filmstrip Horizontal', 4),
            ('Denim Y2K', 6), ('Bubblegum Pop', 6), ('Cloud Nine', 6),
        ]
        pose_label = {2: 'Duo', 3: 'Trio', 4: 'Klasik', 6: 'Party'}
        for name, pose in new_templates:
            page.locator('.pose-btn', has_text=pose_label[pose]).click()
            page.wait_for_timeout(200)
            page.locator('.tpl-card', has_text=name).click()
            page.wait_for_timeout(200)
            active = page.locator('.tpl-card.active .tpl-name').inner_text()
            check('template baru bisa dipilih: ' + name, active == name, active)

        # --- random template menghormati pose ---
        page.locator('.pose-btn', has_text='Duo').click()
        page.wait_for_timeout(200)
        page.locator('#btnRandom').click()
        page.wait_for_timeout(300)
        meta = page.locator('.tpl-card.active .tpl-meta').inner_text()
        check('acak template pose 2 tetap Duo', 'Duo' in meta, meta)

        # --- kategori Viral per pose ---
        page.locator('.pose-btn', has_text='Klasik').click()
        page.wait_for_timeout(200)
        page.locator('.cat-tab', has_text='Viral').click()
        page.wait_for_timeout(200)
        check('kategori Viral pose 4 = 1 kartu (Sunset)', page.locator('.tpl-card').count() == 1, page.locator('.tpl-card').count())
        page.locator('.pose-btn', has_text='Duo').click()
        page.wait_for_timeout(200)
        check('kategori Viral pose 2 = 1 kartu (Tiket)', page.locator('.tpl-card').count() == 1, page.locator('.tpl-card').count())
        page.locator('.cat-tab', has_text='Semua').click()
        page.wait_for_timeout(200)
        # kategori kosong -> empty state
        page.locator('.pose-btn', has_text='Party').click()
        page.wait_for_timeout(200)
        page.locator('.cat-tab', has_text='Viral').click()
        page.wait_for_timeout(200)
        check('kategori kosong tampil empty state', page.locator('.tpl-empty').count() == 1)
        page.locator('.cat-tab', has_text='Semua').click()

        # --- filter baru tidak error saat compose (pakai template grid) ---
        page.locator('.pose-btn', has_text='Klasik').click()
        page.wait_for_timeout(200)
        page.locator('.tpl-card', has_text='Noir Editorial').click()
        page.wait_for_timeout(200)
        page.locator('.filter-chip', has_text='90s Fade').click()
        page.wait_for_timeout(200)
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        path90 = os.path.join(DL, 'nineties.png')
        dl.save_as(path90)
        check('filter 90s Fade: compose OK', png_size(path90) == (1200, 1800), png_size(path90))
        page.locator('.filter-chip', has_text='Fuji Film').click()
        page.wait_for_timeout(200)
        with page.expect_download() as dl_info:
            page.locator('#btnDownload').click()
        dl = dl_info.value
        pathfj = os.path.join(DL, 'fuji.png')
        dl.save_as(pathfj)
        check('filter Fuji Film: compose OK', png_size(pathfj) == (1200, 1800), png_size(pathfj))

        # --- overflow desktop ---
        ow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        check('tanpa overflow horizontal 1280px', not ow)

        # --- mobile 390px ---
        page.set_viewport_size({'width': 390, 'height': 844})
        page.wait_for_timeout(500)
        ow_m = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        check('tanpa overflow horizontal 390px', not ow_m)
        check('pose picker tampil di HP', page.locator('.pose-btn').count() == 4)
        page.locator('.pose-btn', has_text='Party').click()
        page.wait_for_timeout(300)
        check('pose 6 di HP: slot 6/6', page.locator('#slotCount').inner_text() == '6/6')

        browser.close()

    check('nol console error / pageerror JS', len(errors) == 0, errors[:5])
    failed = [r for r in RESULTS if not r[1]]
    print('\n==== RINGKASAN: %d/%d lolos, %d gagal ====' % (len(RESULTS) - len(failed), len(RESULTS), len(failed)))
    for name, ok, detail in failed:
        print('GAGAL:', name, '|', detail)
    return 1 if failed else 0

if __name__ == '__main__':
    sys.exit(main())
