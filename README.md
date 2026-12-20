# PopBooth — Photobooth Online (Production Build)

Photobooth gratis di browser: buka kamera, jepret 4 gaya dengan countdown,
pilih filter film + template frame lucu, tempel stiker, lalu download strip
sebagai PNG resolusi tinggi. Tanpa daftar, tanpa watermark, dan **tanpa
backend** — semua proses jalan di browser pengunjung, jadi tidak ada foto
yang pernah di-upload ke server.

Gaya visual mengikuti referensi SnapBooth: background krem dotted, tombol
stiker pink-kuning dengan hard shadow, headline "Say cheese! Strip foto
lucu, tanpa drama".

## Kenapa stack ini

Static site vanilla **HTML + CSS + JavaScript + Canvas** — tanpa framework,
tanpa build step, tanpa database:

- **Load instan** — total file ~60 KB (+ font Google), tidak ada JS bundle
  ratusan KB seperti React/Next.js.
- **Nol biaya server** — Nginx hanya menyajikan file statis; VPS 1 vCPU /
  1 GB RAM tidak akan keberatan walau banyak pengunjung bersamaan.
- **Privasi** — kamera, filter, dan compose strip semuanya di perangkat
  pengguna. Server tidak pernah menerima satu piksel foto pun.
- **Mudah deploy** — cukup copy file ke server, tidak ada `npm install`,
  tidak ada service yang harus dijaga tetap hidup.

## Fitur

- **Pilih jumlah pose dulu** — Duo (2), Trio (3), Klasik (4), atau Party (6). Slot foto, layout strip, dan daftar template ikut menyesuaikan; bisa diganti kapan saja tanpa reload, foto yang sudah diambil tetap tersimpan.
- **Kamera live** via `getUserMedia` (tombol nyalakan/matikan, balik
  kamera depan/belakang di HP, preview mirror ala selfie).
- **Countdown 3 / 5 / 10 detik** + efek flash + bunyi beep tiap hitungan.
- **Jepret 2–6 foto** (mengikuti jumlah pose); tiap slot bisa
  dijepret ulang atau dihapus satu-satu.
- **Fallback upload galeri** kalau kamera ditolak / tidak ada kamera.
- **10 filter film** — Original, Film Grain, Y2K Fade, Pastel, Hitam Putih,
  Sepia, Vintage, Cool, 90s Fade, Fuji Film. Tampil live di preview kamera; hasil akhir
  di-render ulang dengan mesin piksel sendiri supaya hasilnya sama persis
  di semua browser (termasuk Safari iPhone yang belum mendukung
  `ctx.filter`).
- **29 template frame** dalam 6 kategori (Korea, Pastel, Y2K, Retro,
  Lucu, Viral) — Life 4 Cuts Putih, Seoul Hitam, Photoism Pink, Han River Blue,
  Pastel Kawaii, Mint Soda, Butter Yellow, Strawberry Milk, Y2K Chrome,
  Checkerboard, Midnight Grid, Retro Flip, Retro Film, Koran Pagi,
  Vintage Sepia, Gingham Ceri, Dino Land, Confetti Pop, plus Coquette Bow,
  Peach Fizz, Tiket Konser, Matcha Green, Sunset Gradient, Butterfly
  Garden, Noir Editorial, Filmstrip Horizontal, Denim Y2K, Bubblegum Pop,
  Cloud Nine. Layout strip 4, strip 3, grid 2×2, duo (2 foto berdampingan),
  strip 6, dan filmstrip horizontal, plus tombol **Acak Template**. Semua template
  adalah desain orisinal (warna + pola digambar dengan CSS/canvas),
  terinspirasi gaya Pinterest — bukan salinan aset berhak cipta.
- **Stiker** — 16 stiker (♥ ★ ✦ ✿ ❀ 🦋 🌸 …), klik untuk menempel,
  seret untuk memindah, klik 2x / tombol hapus untuk menghapus.
- **Caption tulisan tangan** (font Caveat), **tanggal otomatis**
  (format Indonesia, bisa dimatikan), dan nama/brand di strip.
- **Download PNG resolusi tinggi** — strip 4: 600×1800, strip 3:
  600×1400, grid 2×2: 1200×1800, duo: 1200×900, strip 6: 600×2600,
  filmstrip: 1800×600 (setara cetak 300 DPI).
- **Responsif** HP + desktop, tanpa overflow horizontal.

## Struktur file

```
photobooth-web/
├── index.html          # struktur halaman (hero, booth, template, hasil, cara pakai)
├── css/
│   └── style.css       # semua styling (tema SnapBooth, responsif)
├── js/
│   ├── templates.js    # data: 18 template, 8 filter, 16 stiker, geometri layout
│   └── app.js          # logika: kamera, countdown, filter piksel, pola,
│                       #   preview strip, stiker drag, compose + download PNG
└── README.md           # file ini
```

## Jalanin lokal

```bash
cd photobooth-web
python3 -m http.server 8000
# buka http://localhost:8000 di browser
```

> Kamera butuh **secure context**: `http://localhost` dihitung aman, jadi
> kamera bisa dites lokal. Kalau diakses lewat `http://<IP-lokal>` biasa,
> browser akan menolak kamera — pakai tombol Upload Foto untuk mengetes
> alur strip tanpa kamera.

Tidak ada build step. Edit file, refresh browser, selesai.

## Deploy ke VPS (photobooth.mardiansa.my.id)

Server: `lincah-komodo-88`, Ubuntu 22.04, Nginx sudah terpasang dan sudah
melayani portfolio (`mardiansa.my.id`, root `/opt/portfolio`) + LabCraft
(`labcraft.mardiansa.my.id`). IP shared `38.101.58.53`. Akses SSH seperti
biasa:

```bash
ssh -F /home/hatch/.ssh/config vps-lincah
```

### 1. DNS

Di CloudKilat (tempat domain `mardiansa.my.id` dikelola), tambah record:

| Type | Host | Value | TTL |
|------|------|-------|-----|
| A | `photobooth` | `38.101.58.53` | 3600 |

Lalu daftarkan juga subdomainnya di panel vps.my.id (server → Domain &
Website), karena IP-nya shared — panel perlu tahu domain ini mengarah ke
server ini (sama seperti yang dulu dilakukan untuk `labcraft` dan
`laprakchecker`).

### 2. Upload file

Dari laptop/VM ini (folder `photobooth-web/`):

```bash
cd ~/workspace/photobooth-web
rsync -avz --delete -e "ssh -F /home/hatch/.ssh/config" \
  ./ vps-lincah:/opt/photobooth/
```

Perintah di atas membuat `/opt/photobooth/` di VPS berisi salinan persis
folder ini (`index.html`, `css/`, `js/`).

### 3. Nginx

Buat `/etc/nginx/sites-available/photobooth` di VPS:

```nginx
server {
    listen 80;
    server_name photobooth.mardiansa.my.id;

    root /opt/photobooth;
    index index.html;

    # Keamanan dasar
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options SAMEORIGIN;
    add_header Referrer-Policy no-referrer-when-downgrade;

    # File statis; SPA tidak dipakai jadi tidak ada fallback aneh
    location / {
        try_files $uri $uri/ =404;
    }

    # Aset statis boleh di-cache lama (nama file tidak berubah, tapi
    # kontennya jarang berubah; turunkan max-age kalau sering update)
    location ~* \.(css|js|png|jpg|jpeg|webp|svg|ico|woff2)$ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
    }

    # Kompresi
    gzip on;
    gzip_types text/css application/javascript image/svg+xml;
    gzip_min_length 1024;

    access_log /var/log/nginx/photobooth.access.log;
    error_log /var/log/nginx/photobooth.error.log;
}
```

Aktifkan + tes konfigurasi:

```bash
ln -s /etc/nginx/sites-available/photobooth /etc/nginx/sites-enabled/photobooth
nginx -t && systemctl reload nginx
```

### 4. HTTPS (Let's Encrypt)

Sertifikat yang sudah ada di VPS mencakup `mardiansa.my.id`, `www`,
`labcraft`, `laprakchecker` (berlaku sampai 17 Mar 2027, auto-renew via
timer certbot). Tambahkan subdomain ini ke sertifikat yang sama:

```bash
certbot --nginx -d photobooth.mardiansa.my.id
```

Certbot akan menambahkan blok `listen 443 ssl` + redirect HTTP → HTTPS
secara otomatis. Cek hasilnya:

```bash
curl -sI https://photobooth.mardiansa.my.id/ | head -3
# harus 200, dan kamera hanya bisa dibuka lewat HTTPS ini
```

> **Penting:** `getUserMedia` (kamera) **wajib HTTPS** di semua browser
> modern. Tanpa HTTPS, tombol kamera akan gagal dan pengunjung hanya bisa
> pakai Upload Foto. Inilah kenapa prototipe di dalam preview frame Muse
> tidak bisa membuka kamera — frame itu sandboxed tanpa izin kamera;
> di domain sendiri via HTTPS, kamera pasti bisa dibuka (setelah
> pengunjung mengizinkan di prompt browser).

### 5. Update berikutnya

Setiap ada perubahan di folder ini, ulangi langkah 2 saja (rsync).
Tidak perlu restart Nginx atau service apa pun — file statis langsung
terlayani. Kalau habis update dan tampilan di browser masih yang lama,
itu cache: hard-refresh (`Ctrl+Shift+R` / di iPhone: tutup tab lalu buka
lagi) atau naikkan versi query di CSS/JS bila perlu.

## Catatan

- **Kamera belum terverifikasi end-to-end** — tidak ada kamera di
  lingkungan build ini, jadi alur `getUserMedia` + countdown + capture
  belum pernah dites dengan perangkat kamera nyata. Yang sudah
  terverifikasi: halaman ke-load tanpa console error, semua tombol dan
  template berfungsi, compose strip menghasilkan PNG dengan ukuran yang
  benar (600×1800 / 600×1400 / 1200×1800), dan upload galeri sebagai
  pengganti kamera bekerja. **Tes pertama di HP setelah deploy:**
  buka `https://photobooth.mardiansa.my.id`, izinkan kamera, jepret 4
  foto, download strip.
- Foto pengguna **tidak pernah keluar dari perangkatnya** — tidak ada
  endpoint upload di server ini.
- Font Google (Fredoka, Plus Jakarta Sans, Caveat) dimuat dari CDN;
  kalau CDN tidak terjangkau, halaman tetap tampil dengan font sistem
  sebagai fallback.
