/* PopBooth — logika booth (vanilla JS, tanpa framework).
   Semua proses jalan di browser: kamera, filter, compose strip, download.
   Tidak ada data yang dikirim ke server. */

'use strict';

/* ---------- helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
function hashStr(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function hexLuma(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* ---------- state ---------- */
const state = {
  templateId: 'life4-putih',
  filterId: 'original',
  poseCount: 4,
  photos: [null, null, null, null, null, null], // canvas sumber per slot (belum difilter)
  selectedSlot: 0,
  stickers: [], // {id, char, x, y (fraksi 0..1), size (fraksi lebar strip), rot, color}
  caption: 'best day ♡',
  showDate: true,
  brand: 'PopBooth',
  stream: null,
  facing: 'user',
  mirror: true,
  capturing: false,
  cat: 'Semua',
  selSticker: null,
};
let stickerSeq = 0;

const currentTemplate = () => TEMPLATES.find((t) => t.id === state.templateId) || TEMPLATES[0];
const currentFilter = () => FILTERS.find((f) => f.id === state.filterId) || FILTERS[0];
const todayID = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---------- mesin filter piksel (untuk PNG final; jalan di semua browser) ---------- */
function applyPixelFilter(srcCanvas, filter) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(srcCanvas, 0, 0);
  const adj = filter.adj || {};
  const hasAdj = Object.keys(adj).length > 0;
  if (hasAdj) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const br = adj.brightness !== undefined ? adj.brightness : 1;
    const ct = adj.contrast !== undefined ? adj.contrast : 1;
    const sat = adj.saturation !== undefined ? adj.saturation : 1;
    const gs = adj.grayscale !== undefined ? adj.grayscale : 0;
    const sp = adj.sepia !== undefined ? adj.sepia : 0;
    const hue = adj.hue !== undefined ? adj.hue : 0;
    const fade = adj.fade !== undefined ? adj.fade : 0;
    const rad = (hue * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];
      // brightness + contrast
      r = (r - 128) * ct + 128; g = (g - 128) * ct + 128; b = (b - 128) * ct + 128;
      r *= br; g *= br; b *= br;
      // grayscale (dicampur sesuai gs)
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = r + (luma - r) * gs; g = g + (luma - g) * gs; b = b + (luma - b) * gs;
      // saturasi
      const l2 = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l2 + (r - l2) * sat; g = l2 + (g - l2) * sat; b = l2 + (b - l2) * sat;
      // sepia (dicampur sesuai sp)
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = r + (sr - r) * sp; g = g + (sg - g) * sp; b = b + (sb - b) * sp;
      // hue rotate (ruang YIQ)
      if (hue !== 0) {
        const Y = 0.299 * r + 0.587 * g + 0.114 * b;
        const I = 0.596 * r - 0.274 * g - 0.322 * b;
        const Q = 0.211 * r - 0.523 * g + 0.312 * b;
        const I2 = I * cos - Q * sin, Q2 = I * sin + Q * cos;
        r = Y + 0.956 * I2 + 0.621 * Q2;
        g = Y - 0.272 * I2 - 0.647 * Q2;
        b = Y - 1.106 * I2 + 1.703 * Q2;
      }
      // fade: angkat warna gelap
      if (fade) { r += (205 - r) * fade * 0.5; g += (205 - g) * fade * 0.5; b += (205 - b) * fade * 0.5; }
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    ctx.putImageData(img, 0, 0);
  }
  if (filter.grain) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 22;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }
  if (filter.vignette) {
    const g2 = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
    g2.addColorStop(0, 'rgba(255,255,255,0)');
    g2.addColorStop(1, 'rgba(60,40,20,0.32)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  }
  return c;
}

/* ---------- pola template (dipakai preview DOM + canvas final) ---------- */
function drawPattern(ctx, t, w, h) {
  const R = rng(hashStr(t.id));
  const acc = t.accent || '#FF5C8A';
  ctx.save();
  if (t.pattern === 'dots') {
    ctx.fillStyle = acc; ctx.globalAlpha = 0.5;
    for (let y = 24; y < h; y += 48) for (let x = 24; x < w; x += 48) {
      ctx.beginPath(); ctx.arc(x + ((y / 48) % 2 ? 24 : 0), y, 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (t.pattern === 'stars') {
    ctx.fillStyle = acc; ctx.globalAlpha = 0.85; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 16; i++) {
      ctx.font = (14 + R() * 16) + 'px sans-serif';
      ctx.fillText(R() > 0.5 ? '★' : '✦', R() * w, R() * h);
    }
  } else if (t.pattern === 'hearts') {
    ctx.fillStyle = acc; ctx.globalAlpha = 0.7; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 14; i++) {
      ctx.font = (16 + R() * 14) + 'px sans-serif';
      ctx.fillText('♥', R() * w, R() * h);
    }
  } else if (t.pattern === 'waves') {
    ctx.strokeStyle = acc; ctx.globalAlpha = 0.5; ctx.lineWidth = 5;
    for (let y = 60; y < h; y += 110) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 10) { const yy = y + Math.sin((x / w) * Math.PI * 2) * 12; x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
      ctx.stroke();
    }
  } else if (t.pattern === 'stripes') {
    ctx.fillStyle = acc; ctx.globalAlpha = 0.22;
    for (let x = -h; x < w + h; x += 56) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 24 + h, h); ctx.lineTo(x + h, h); ctx.closePath(); ctx.fill();
    }
  } else if (t.pattern === 'checker') {
    // Pita checker di tepi atas + kiri + kanan saja — tepi bawah dibiarkan
    // polos supaya caption, tanggal, dan brand tetap terbaca.
    const s = 26;
    for (let x = 0; x < w; x += s) {
      const top = ((x / s) % 2 === 0);
      ctx.fillStyle = top ? '#26221C' : '#FFFFFF'; ctx.fillRect(x, 0, s, s);
      ctx.fillStyle = top ? '#FFFFFF' : '#26221C'; ctx.fillRect(x, s, s, s);
    }
    for (let y = 0; y < h; y += s) {
      const left = ((y / s) % 2 === 0);
      ctx.fillStyle = left ? '#26221C' : '#FFFFFF'; ctx.fillRect(0, y, s, s);
      ctx.fillStyle = left ? '#FFFFFF' : '#26221C'; ctx.fillRect(s, y, s, s);
      ctx.fillStyle = left ? '#26221C' : '#FFFFFF'; ctx.fillRect(w - 2 * s, y, s, s);
      ctx.fillStyle = left ? '#FFFFFF' : '#26221C'; ctx.fillRect(w - s, y, s, s);
    }
  } else if (t.pattern === 'grid') {
    ctx.strokeStyle = acc; ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  } else if (t.pattern === 'film') {
    // Film vertikal: lubang sprocket di tepi kiri + kanan.
    // Film horizontal (filmstrip): lubang di tepi atas + bawah.
    ctx.fillStyle = 'rgba(38,34,28,0.9)';
    if (w > h) {
      for (let x = 14; x < w - 14; x += 30) {
        rr(ctx, x, 12, 18, 12, 3); ctx.fill();
        // Baris bawah digeser ke tepi paling bawah supaya tidak menabrak
        // teks brand (baseline di h-20).
        rr(ctx, x, h - 14, 18, 8, 3); ctx.fill();
      }
    } else {
      for (let y = 14; y < h - 14; y += 30) {
        rr(ctx, 12, y, 18, 12, 3); ctx.fill();
        rr(ctx, w - 30, y, 18, 12, 3); ctx.fill();
      }
    }
  } else if (t.pattern === 'bows' || t.pattern === 'butterflies' || t.pattern === 'clouds' || t.pattern === 'leaves') {
    const glyph = { bows: '🎀', butterflies: '🦋', clouds: '☁', leaves: '🍃' }[t.pattern];
    const count = t.pattern === 'clouds' ? 10 : t.pattern === 'bows' ? 14 : 12;
    ctx.fillStyle = acc; ctx.globalAlpha = t.pattern === 'clouds' ? 0.8 : 0.85;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < count; i++) {
      ctx.font = (18 + R() * 16) + 'px sans-serif';
      ctx.fillText(glyph, R() * w, R() * h);
    }
  } else if (t.pattern === 'ticket') {
    // Garis perforasi putus-putus ala stub tiket, di atas area caption.
    const py = h - 176;
    ctx.strokeStyle = acc; ctx.globalAlpha = 0.8; ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(0, py, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w, py, 12, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.55; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('✂  ✂  ✂', w / 2, py - 26);
  } else if (t.pattern === 'stitch') {
    // Jahitan denim: garis putus-putus horizontal + vertikal.
    ctx.strokeStyle = '#FFFFFF'; ctx.globalAlpha = 0.45; ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    for (let y = 40; y < h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let x = 40; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.setLineDash([]);
  } else if (t.pattern === 'lines') {
    ctx.strokeStyle = acc; ctx.globalAlpha = 0.3; ctx.lineWidth = 2;
    for (let y = 20; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  } else if (t.pattern === 'gingham') {
    ctx.globalAlpha = 0.16; ctx.fillStyle = acc;
    for (let x = 0; x < w; x += 80) ctx.fillRect(x, 0, 40, h);
    for (let y = 0; y < h; y += 80) ctx.fillRect(0, y, w, 40);
  } else if (t.pattern === 'confetti') {
    const cols = ['#FF5C8A', '#FFD93D', '#5EEAD4', '#BDE0FE', '#B388FF'];
    for (let i = 0; i < 48; i++) {
      ctx.globalAlpha = 0.85; ctx.fillStyle = cols[Math.floor(R() * cols.length)];
      ctx.save(); ctx.translate(R() * w, R() * h); ctx.rotate(R() * Math.PI);
      if (R() > 0.5) ctx.fillRect(-5, -2, 10, 4); else { ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }
  ctx.restore();
}

const patternCache = new Map();
function patternDataURL(t, w) {
  const key = t.id + ':' + w;
  if (patternCache.has(key)) return patternCache.get(key);
  const L = LAYOUTS[t.layout];
  const h = Math.round((w * L.h) / L.w);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (t.bg.indexOf('linear-gradient') === 0) {
    const stops = t.bgStops || ['#F2F2F5', '#C9C9D4'];
    const g = ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach((c, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), c));
    ctx.fillStyle = g;
  } else ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, w, h);
  drawPattern(ctx, t, w, h);
  const url = c.toDataURL('image/png');
  patternCache.set(key, url);
  return url;
}

/* ---------- geometri slot ---------- */
function slotRects(L) {
  const areaW = L.w - L.pad * 2;
  const areaH = L.h - L.pad * 2 - L.capH;
  const sw = (areaW - L.gap * (L.cols - 1)) / L.cols;
  const sh = (areaH - L.gap * (L.rows - 1)) / L.rows;
  const out = [];
  for (let i = 0; i < L.cols * L.rows; i++) {
    const col = i % L.cols, row = Math.floor(i / L.cols);
    out.push({ x: L.pad + col * (sw + L.gap), y: L.pad + row * (sh + L.gap), w: sw, h: sh });
  }
  return out;
}
function drawCover(ctx, img, x, y, w, h) {
  const iw = img.width, ih = img.height;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
function photoDataURL(canvas) { return canvas ? canvas.toDataURL('image/jpeg', 0.88) : null; }

/* ---------- audio beep (opsional, aman bila gagal) ---------- */
let actx = null;
function beep(freq, dur) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = freq || 880;
    g.gain.setValueAtTime(0.12, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + (dur || 0.12));
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + (dur || 0.12));
  } catch (e) { /* audio tidak tersedia — abaikan */ }
}

/* ---------- kamera ---------- */
const video = $('#video');
const camMsg = $('#camMsg');

function setMsg(text, isErr) {
  camMsg.textContent = text || '';
  camMsg.classList.toggle('err', !!isErr);
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showFallback('Browser ini tidak mendukung akses kamera.');
    return;
  }
  try {
    stopCamera();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: state.facing, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    state.stream = stream;
    video.srcObject = stream;
    video.classList.toggle('mirror', state.mirror && state.facing === 'user');
    video.style.filter = currentFilter().css === 'none' ? '' : currentFilter().css;
    $('#camEmpty').hidden = true;
    $('#recDot').hidden = false;
    $('#btnShoot').disabled = false;
    $('#btnFlip').disabled = false;
    $('#btnCam').textContent = 'Matikan Kamera';
    $('#camFallback').hidden = true;
    setMsg('Kamera nyala — atur pose, lalu klik “Mulai Jepret!”.');
  } catch (err) {
    showFallback(err && err.name === 'NotAllowedError'
      ? 'Izin kamera ditolak. Kamu tetap bisa pakai Upload Foto.'
      : 'Kamera tidak ditemukan / tidak bisa dibuka. Pakai Upload Foto saja.');
  }
}
function stopCamera() {
  if (state.stream) { state.stream.getTracks().forEach((tr) => tr.stop()); state.stream = null; }
  video.srcObject = null;
  $('#camEmpty').hidden = false;
  $('#recDot').hidden = true;
  $('#btnShoot').disabled = true;
  $('#btnFlip').disabled = true;
  $('#btnCam').textContent = 'Nyalakan Kamera';
}
function showFallback(text) {
  setMsg(text, true);
  $('#camFallback').hidden = false;
}

async function flipCamera() {
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  await startCamera();
}

function snapPhoto() {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const c = document.createElement('canvas'); c.width = vw; c.height = vh;
  const ctx = c.getContext('2d');
  if (state.mirror && state.facing === 'user') { ctx.translate(vw, 0); ctx.scale(-1, 1); }
  ctx.drawImage(video, 0, 0, vw, vh);
  return c;
}
function flashGo() {
  const f = $('#flash');
  f.classList.remove('go');
  void f.offsetWidth; // restart animasi
  f.classList.add('go');
}

async function captureSlot(slotIdx) {
  const cdEl = $('#countdown');
  const secs = parseInt($('#cdSelect').value, 10) || 3;
  for (let n = secs; n >= 1; n--) {
    cdEl.textContent = n; cdEl.hidden = false;
    beep(660, 0.1);
    await sleep(1000);
  }
  cdEl.hidden = true;
  flashGo();
  beep(1320, 0.18);
  state.photos[slotIdx] = snapPhoto();
  renderSlots();
  renderStripPreview();
}

async function startCapture() {
  if (state.capturing) return;
  if (!state.stream) { setMsg('Nyalakan kamera dulu, atau upload foto dari galeri.', true); return; }
  const t = currentTemplate();
  state.capturing = true;
  $('#btnShoot').disabled = true;
  try {
    for (let i = 0; i < t.slots; i++) {
      if (state.photos[i]) continue;
      state.selectedSlot = i;
      renderSlots();
      await captureSlot(i);
    }
    setMsg('Semua foto sudah diambil! Pilih template, lalu download strip-nya. 🎉');
    document.getElementById('hasil').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } finally {
    state.capturing = false;
    $('#btnShoot').disabled = false;
  }
}

async function retakeSlot() {
  if (state.capturing || !state.stream) return;
  state.photos[state.selectedSlot] = null;
  renderSlots(); renderStripPreview();
  await captureSlot(state.selectedSlot);
}

/* ---------- upload galeri ---------- */
function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('file bukan gambar')); };
    img.src = url;
  });
}
async function handleUpload(files) {
  const t = currentTemplate();
  let added = 0;
  for (const file of Array.from(files || [])) {
    const emptyIdx = state.photos.findIndex((p, i) => !p && i < t.slots);
    if (emptyIdx === -1) break;
    try {
      const img = await loadImageFile(file);
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
      const ctx = c.getContext('2d');
      drawCover(ctx, img, 0, 0, 1280, 720);
      state.photos[emptyIdx] = c;
      added++;
    } catch (e) { /* lewati file yang gagal */ }
  }
  renderSlots(); renderStripPreview();
  if (added) setMsg(added + ' foto dari galeri sudah masuk. ' + (state.photos.filter(Boolean).length < t.slots ? 'Masih ada slot kosong — upload lagi atau nyalakan kamera.' : 'Semua slot terisi!'));
  else setMsg('Tidak ada foto yang masuk — slot sudah penuh atau file bukan gambar.', true);
}

/* ---------- pilih jumlah pose ---------- */
const POSE_OPTIONS = [
  { n: 2, label: 'Duo', sub: '2 foto' },
  { n: 3, label: 'Trio', sub: '3 foto' },
  { n: 4, label: 'Klasik', sub: '4 foto' },
  { n: 6, label: 'Party', sub: '6 foto' },
];
function renderPosePicker() {
  const box = $('#posePicker');
  box.innerHTML = '';
  POSE_OPTIONS.forEach((o) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pose-btn' + (state.poseCount === o.n ? ' active' : '');
    b.setAttribute('aria-pressed', state.poseCount === o.n ? 'true' : 'false');
    const num = document.createElement('span');
    num.className = 'pose-num'; num.textContent = o.n;
    const lab = document.createElement('span');
    lab.className = 'pose-lab'; lab.textContent = o.label + ' · ' + o.sub;
    b.appendChild(num); b.appendChild(lab);
    b.addEventListener('click', () => setPose(o.n));
    box.appendChild(b);
  });
}
function setPose(n) {
  if (state.poseCount === n) return;
  state.poseCount = n;
  // Foto yang sudah ada di luar jumlah baru tetap tersimpan — kalau balik
  // ke jumlah pose sebelumnya, foto itu muncul lagi.
  const t = currentTemplate();
  if (t.slots !== n) {
    const sameCat = TEMPLATES.find((x) => x.cat === t.cat && x.slots === n);
    const pick = sameCat || TEMPLATES.find((x) => x.slots === n);
    if (pick) {
      state.templateId = pick.id;
      state.caption = pick.caption;
      $('#captionInput').value = pick.caption;
    }
  }
  if (state.selectedSlot >= n) state.selectedSlot = 0;
  renderPosePicker(); renderTemplates(); renderSlots(); renderStripPreview();
  setMsg('Pose diatur ke ' + n + ' foto — template ikut menyesuaikan. Pilih template lain kalau mau.');
}

/* ---------- slot foto ---------- */
function renderSlots() {
  const t = currentTemplate();
  const box = $('#slots');
  box.innerHTML = '';
  box.style.gridTemplateColumns = 'repeat(' + Math.min(t.slots, 4) + ',1fr)';
  const filled = state.photos.slice(0, t.slots).filter(Boolean).length;
  $('#slotCount').textContent = filled + '/' + t.slots;
  for (let i = 0; i < t.slots; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'slot' + (state.selectedSlot === i ? ' sel' : '');
    b.setAttribute('aria-label', 'Slot foto ' + (i + 1));
    const ph = state.photos[i];
    if (ph) {
      const img = document.createElement('img');
      img.src = photoDataURL(ph);
      img.alt = 'Foto ' + (i + 1);
      img.style.filter = currentFilter().css === 'none' ? '' : currentFilter().css;
      b.appendChild(img);
      const x = document.createElement('span');
      x.className = 'slot-x'; x.textContent = '×'; x.title = 'Hapus foto ini';
      x.addEventListener('click', (ev) => {
        ev.stopPropagation();
        state.photos[i] = null;
        renderSlots(); renderStripPreview();
      });
      b.appendChild(x);
    } else {
      const n = document.createElement('span');
      n.className = 'slot-no'; n.textContent = i + 1;
      b.appendChild(n);
    }
    b.addEventListener('click', () => {
      state.selectedSlot = i;
      renderSlots();
      $('#btnRetake').disabled = !state.stream || !state.photos[i];
      $('#btnClearSlot').disabled = !state.photos[i];
    });
    box.appendChild(b);
  }
  $('#btnRetake').disabled = !state.stream || !state.photos[state.selectedSlot];
  $('#btnClearSlot').disabled = !state.photos[state.selectedSlot];
}

/* ---------- filter ---------- */
function renderFilters() {
  const box = $('#filters');
  box.innerHTML = '';
  FILTERS.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filter-chip' + (state.filterId === f.id ? ' active' : '');
    b.textContent = f.name;
    b.addEventListener('click', () => {
      state.filterId = f.id;
      video.style.filter = f.css === 'none' ? '' : f.css;
      renderFilters(); renderSlots(); renderStripPreview();
    });
    box.appendChild(b);
  });
}

/* ---------- template ---------- */
function renderCatTabs() {
  const box = $('#catTabs');
  box.innerHTML = '';
  CATEGORIES.forEach((cat) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cat-tab' + (state.cat === cat ? ' active' : '');
    b.textContent = cat;
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => { state.cat = cat; renderCatTabs(); renderTemplates(); });
    box.appendChild(b);
  });
}
const LAYOUT_LABELS = { strip4: 'Strip 4', strip3: 'Strip 3', grid: 'Grid 2×2', duo: 'Duo', strip6: 'Strip 6', filmstrip: 'Filmstrip' };
function miniCard(t) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'tpl-card' + (state.templateId === t.id ? ' active' : '');
  const mini = document.createElement('div');
  mini.className = 'tpl-mini';
  mini.style.backgroundImage = 'url(' + patternDataURL(t, 180) + ')';
  mini.style.backgroundSize = '100% 100%';
  const L = LAYOUTS[t.layout];
  const tag = document.createElement('span');
  tag.className = 'tag'; tag.textContent = t.tag; tag.style.color = t.ink;
  mini.appendChild(tag);
  const phWrap = document.createElement('div');
  phWrap.className = 'tpl-photos';
  phWrap.style.display = 'grid';
  phWrap.style.gridTemplateColumns = 'repeat(' + L.cols + ', 1fr)';
  phWrap.style.gridTemplateRows = 'repeat(' + L.rows + ', 1fr)';
  const n = L.cols * L.rows;
  for (let i = 0; i < n; i++) {
    const ph = document.createElement('div');
    ph.className = 'ph';
    ph.style.background = 'linear-gradient(135deg, rgba(255,255,255,.75), rgba(255,255,255,.45))';
    phWrap.appendChild(ph);
  }
  mini.appendChild(phWrap);
  const cap = document.createElement('span');
  cap.className = 'cap'; cap.textContent = t.caption; cap.style.color = t.captionColor;
  mini.appendChild(cap);
  const name = document.createElement('div');
  name.className = 'tpl-name'; name.textContent = t.name;
  const meta = document.createElement('p');
  meta.className = 'tpl-meta';
  meta.textContent = t.cat + ' • ' + (LAYOUT_LABELS[t.layout] || t.layout);
  card.appendChild(mini); card.appendChild(name); card.appendChild(meta);
  card.addEventListener('click', () => selectTemplate(t.id));
  return card;
}
function renderTemplates() {
  const grid = $('#tplGrid');
  grid.innerHTML = '';
  const list = TEMPLATES.filter((t) => t.slots === state.poseCount && (state.cat === 'Semua' || t.cat === state.cat));
  if (!list.length) {
    const em = document.createElement('p');
    em.className = 'tpl-empty';
    em.textContent = 'Belum ada template ' + state.cat + ' untuk ' + state.poseCount + ' pose — coba kategori lain ya.';
    grid.appendChild(em);
    return;
  }
  list.forEach((t) => grid.appendChild(miniCard(t)));
}
function selectTemplate(id) {
  state.templateId = id;
  const t = currentTemplate();
  state.caption = t.caption;
  $('#captionInput').value = t.caption;
  if (state.selectedSlot >= t.slots) state.selectedSlot = 0;
  renderTemplates(); renderSlots(); renderStripPreview();
}
function randomTemplate() {
  const pool = TEMPLATES.filter((t) => t.slots === state.poseCount && t.id !== state.templateId);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  selectTemplate(pick.id);
  setMsg('Template acak: ' + pick.name + ' — klik Download kalau sudah cocok!');
  document.getElementById('template').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- preview strip (DOM) ---------- */
function stickerColorFor(t) {
  const base = t.bgSolid || t.bg;
  return hexLuma(base) < 0.45 ? '#FFFFFF' : '#FF5C8A';
}
function renderStripPreview() {
  const t = currentTemplate();
  const L = LAYOUTS[t.layout];
  const prev = $('#stripPreview');
  prev.innerHTML = '';
  prev.style.backgroundImage = 'url(' + patternDataURL(t, 320) + ')';
  prev.style.backgroundSize = '100% 100%';
  prev.style.aspectRatio = L.w + ' / ' + L.h;

  const photos = document.createElement('div');
  photos.className = 'sp-photos';
  photos.style.display = 'grid';
  photos.style.gridTemplateColumns = 'repeat(' + L.cols + ', 1fr)';
  photos.style.gap = (L.gap / L.w * 100) + '%';
  photos.style.padding = (L.pad / L.w * 100) + '%';
  const f = currentFilter();
  for (let i = 0; i < L.cols * L.rows; i++) {
    const cell = document.createElement('div');
    cell.className = 'sp-photo';
    cell.style.aspectRatio = (slotRects(L)[i].w) + ' / ' + (slotRects(L)[i].h);
    cell.style.border = '3px solid ' + t.frame;
    cell.style.borderRadius = '5px';
    const ph = state.photos[i];
    if (ph) {
      const img = document.createElement('img');
      img.src = photoDataURL(ph);
      img.alt = 'Foto ' + (i + 1);
      img.style.filter = f.css === 'none' ? '' : f.css;
      cell.appendChild(img);
    } else {
      const em = document.createElement('div');
      em.className = 'sp-empty';
      em.textContent = '📷 ' + (i + 1);
      cell.appendChild(em);
    }
    photos.appendChild(cell);
  }
  prev.appendChild(photos);

  const cap = document.createElement('div');
  cap.className = 'sp-cap';
  cap.textContent = state.caption || ' ';
  cap.style.color = t.captionColor;
  cap.style.fontSize = Math.max(20, Math.round(320 * 0.085)) + 'px';
  prev.appendChild(cap);

  if (state.showDate) {
    const d = document.createElement('div');
    d.className = 'sp-date';
    d.textContent = todayID();
    d.style.color = t.ink;
    prev.appendChild(d);
  }
  const brand = document.createElement('div');
  brand.className = 'sp-brand';
  brand.textContent = (state.brand || 'PopBooth') + ' ♡';
  brand.style.color = t.ink;
  prev.appendChild(brand);

  state.stickers.forEach((s) => {
    const el = document.createElement('div');
    el.className = 'sticker-el' + (state.selSticker === s.id ? ' sel' : '');
    el.textContent = s.char;
    el.style.left = (s.x * 100) + '%';
    el.style.top = (s.y * 100) + '%';
    el.style.fontSize = Math.round(s.size * 320) + 'px';
    el.style.color = s.color;
    el.style.transform = 'translate(-50%,-50%) rotate(' + s.rot + 'deg)';
    el.dataset.sid = s.id;
    prev.appendChild(el);
  });
}

/* ---------- stiker ---------- */
function renderStickerTray() {
  const tray = $('#stickerTray');
  tray.innerHTML = '';
  STICKERS.forEach((ch) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sticker-btn';
    b.textContent = ch;
    b.setAttribute('aria-label', 'Tempel stiker ' + ch);
    b.addEventListener('click', () => addSticker(ch));
    tray.appendChild(b);
  });
}
function addSticker(ch) {
  const t = currentTemplate();
  const s = {
    id: ++stickerSeq,
    char: ch,
    x: 0.2 + Math.random() * 0.6,
    y: 0.15 + Math.random() * 0.6,
    size: 0.11,
    rot: Math.round(Math.random() * 24 - 12),
    color: stickerColorFor(t),
  };
  state.stickers.push(s);
  state.selSticker = s.id;
  renderStripPreview();
  updateDelStickerBtn();
}
function updateDelStickerBtn() {
  $('#btnDelSticker').disabled = state.selSticker === null;
}
function bindStickerDrag() {
  const prev = $('#stripPreview');
  let drag = null;
  prev.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.sticker-el');
    if (!el) { state.selSticker = null; renderStripPreview(); updateDelStickerBtn(); return; }
    const id = parseInt(el.dataset.sid, 10);
    const s = state.stickers.find((k) => k.id === id);
    if (!s) return;
    state.selSticker = id;
    renderStripPreview(); updateDelStickerBtn();
    const rect = prev.getBoundingClientRect();
    drag = { s, dx: ev.clientX - rect.left - s.x * rect.width, dy: ev.clientY - rect.top - s.y * rect.height };
    ev.preventDefault();
  });
  prev.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const rect = prev.getBoundingClientRect();
    drag.s.x = Math.min(0.97, Math.max(0.03, (ev.clientX - rect.left - drag.dx) / rect.width));
    drag.s.y = Math.min(0.97, Math.max(0.03, (ev.clientY - rect.top - drag.dy) / rect.height));
    renderStripPreview();
  });
  const end = () => { drag = null; };
  prev.addEventListener('pointerup', end);
  prev.addEventListener('pointercancel', end);
  prev.addEventListener('dblclick', (ev) => {
    const el = ev.target.closest('.sticker-el');
    if (!el) return;
    const id = parseInt(el.dataset.sid, 10);
    state.stickers = state.stickers.filter((k) => k.id !== id);
    state.selSticker = null;
    renderStripPreview(); updateDelStickerBtn();
  });
}

/* ---------- compose + download PNG ---------- */
async function composeStrip() {
  const t = currentTemplate();
  const L = LAYOUTS[t.layout];
  const c = document.createElement('canvas');
  c.width = L.w; c.height = L.h;
  const ctx = c.getContext('2d');
  if (t.bg.indexOf('linear-gradient') === 0) {
    const stops = t.bgStops || ['#F2F2F5', '#C9C9D4'];
    const g = ctx.createLinearGradient(0, 0, 0, L.h);
    stops.forEach((c, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), c));
    ctx.fillStyle = g;
  } else ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, L.w, L.h);
  drawPattern(ctx, t, L.w, L.h);

  const f = currentFilter();
  const rects = slotRects(L);
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const ph = state.photos[i];
    ctx.save();
    rr(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.clip();
    if (ph) {
      const filtered = applyPixelFilter(ph, f);
      drawCover(ctx, filtered, r.x, r.y, r.w, r.h);
    } else {
      ctx.fillStyle = '#F3EAD3';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = '#B7A67E';
      ctx.font = '700 64px Fredoka, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('📷', r.x + r.w / 2, r.y + r.h / 2);
    }
    ctx.restore();
    ctx.strokeStyle = t.frame; ctx.lineWidth = 4;
    rr(ctx, r.x, r.y, r.w, r.h, 6); ctx.stroke();
  }

  for (const s of state.stickers) {
    ctx.save();
    ctx.translate(s.x * L.w, s.y * L.h);
    ctx.rotate((s.rot * Math.PI) / 180);
    ctx.font = Math.round(s.size * L.w) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2;
    ctx.fillStyle = s.color;
    ctx.fillText(s.char, 0, 0);
    ctx.restore();
  }

  try { await document.fonts.load('700 44px Caveat'); await document.fonts.ready; } catch (e) { /* pakai fallback cursive */ }
  const capSize = t.layout === 'grid' ? 58 : t.layout === 'duo' ? 56 : t.layout === 'filmstrip' ? 64 : 46;
  ctx.font = '700 ' + capSize + 'px Caveat, cursive';
  ctx.fillStyle = t.captionColor;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(state.caption || ' ', L.w / 2, L.h - L.capH + 58);
  if (state.showDate) {
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = t.ink;
    ctx.globalAlpha = 0.65;
    ctx.fillText(todayID(), L.w / 2, L.h - L.capH + 96);
    ctx.globalAlpha = 1;
  }
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.55;
  ctx.fillText((state.brand || 'PopBooth') + ' ♡', L.w / 2, L.h - 20);
  ctx.globalAlpha = 1;
  return c;
}

async function downloadStrip() {
  const btn = $('#btnDownload');
  const t = currentTemplate();
  if (!state.photos.slice(0, t.slots).some(Boolean)) {
    setMsg('Belum ada foto — nyalakan kamera atau upload foto dulu.', true);
    document.getElementById('booth').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = 'Menyiapkan PNG…';
  try {
    const canvas = await composeStrip();
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'popbooth-' + t.id + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setMsg('Strip berhasil di-download! Cek folder Download kamu. 💾');
  } catch (e) {
    setMsg('Gagal membuat PNG: ' + (e && e.message ? e.message : 'error tidak dikenal'), true);
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

/* ---------- init ---------- */
function init() {
  if (!window.isSecureContext) $('#secureWarn').hidden = false;

  renderFilters();
  renderPosePicker();
  renderCatTabs();
  renderTemplates();
  renderSlots();
  renderStripPreview();
  renderStickerTray();
  bindStickerDrag();

  $('#btnCam').addEventListener('click', () => {
    if (state.stream) { stopCamera(); setMsg('Kamera dimatikan.'); }
    else startCamera();
  });
  $('#btnFlip').addEventListener('click', flipCamera);
  $('#btnShoot').addEventListener('click', startCapture);
  $('#btnRetake').addEventListener('click', retakeSlot);
  $('#btnClearSlot').addEventListener('click', () => {
    state.photos[state.selectedSlot] = null;
    renderSlots(); renderStripPreview();
  });
  const pickFiles = () => $('#fileInput').click();
  $('#btnUpload').addEventListener('click', pickFiles);
  $('#btnUpload2').addEventListener('click', pickFiles);
  $('#fileInput').addEventListener('change', (ev) => {
    handleUpload(ev.target.files);
    ev.target.value = '';
  });
  $('#btnRandom').addEventListener('click', randomTemplate);
  $('#btnDelSticker').addEventListener('click', () => {
    if (state.selSticker === null) return;
    state.stickers = state.stickers.filter((k) => k.id !== state.selSticker);
    state.selSticker = null;
    renderStripPreview(); updateDelStickerBtn();
  });
  $('#captionInput').addEventListener('input', (ev) => {
    state.caption = ev.target.value;
    renderStripPreview();
  });
  $('#dateToggle').addEventListener('change', (ev) => {
    state.showDate = ev.target.checked;
    renderStripPreview();
  });
  $('#brandInput').addEventListener('input', (ev) => {
    state.brand = ev.target.value;
    renderStripPreview();
  });
  $('#btnDownload').addEventListener('click', downloadStrip);
  $('#btnAgain').addEventListener('click', () => {
    state.photos = [null, null, null, null, null, null];
    state.stickers = [];
    state.selSticker = null;
    renderSlots(); renderStripPreview(); updateDelStickerBtn();
    setMsg('Siap foto ulang — slot sudah dikosongkan.');
    document.getElementById('booth').scrollIntoView({ behavior: 'smooth' });
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
