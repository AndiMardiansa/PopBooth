/* PopBooth — data: template frame, filter film, stiker.
   Semua template adalah desain orisinal bergaya Pinterest (dibuat dengan
   warna + pola CSS/canvas), bukan salinan aset berhak cipta. */

const CATEGORIES = ['Semua', 'Korea', 'Pastel', 'Y2K', 'Retro', 'Lucu', 'Viral'];

/* layout: 'strip4' (4 foto vertikal, 600x1800) | 'strip3' (3 foto, 600x1400)
   | 'grid' (2x2, 1200x1800) | 'duo' (2 foto berdampingan, 1200x900)
   | 'strip6' (6 foto vertikal, 600x2600) | 'filmstrip' (4 foto sejajar, 1800x600).
   slots = jumlah slot foto. */
const TEMPLATES = [
  // ---- Korea ----
  { id:'life4-putih', name:'Life 4 Cuts Putih', cat:'Korea', layout:'strip4', slots:4,
    bg:'#FFFFFF', ink:'#26221C', frame:'#26221C', accent:'#FF5C8A', pattern:'none',
    caption:'life four cuts', captionColor:'#26221C', tag:'LIFE 4 CUTS' },
  { id:'seoul-hitam', name:'Seoul Hitam', cat:'Korea', layout:'strip4', slots:4,
    bg:'#161616', ink:'#FFFFFF', frame:'#FFFFFF', accent:'#FFD93D', pattern:'none',
    caption:'SEOUL • 2026', captionColor:'#FFFFFF', tag:'SEOUL' },
  { id:'photoism-pink', name:'Photoism Pink', cat:'Korea', layout:'strip4', slots:4,
    bg:'#FF5C8A', ink:'#FFFFFF', frame:'#FFFFFF', accent:'#FFD93D', pattern:'stars',
    caption:'photoism ♡', captionColor:'#FFFFFF', tag:'PHOTOISM' },
  { id:'han-river', name:'Han River Blue', cat:'Korea', layout:'strip4', slots:4,
    bg:'#BDE0FE', ink:'#1D3557', frame:'#FFFFFF', accent:'#FFFFFF', pattern:'waves',
    caption:'han river vibes', captionColor:'#1D3557', tag:'HAN RIVER' },
  // ---- Pastel ----
  { id:'pastel-kawaii', name:'Pastel Kawaii', cat:'Pastel', layout:'strip4', slots:4,
    bg:'#FFD6E8', ink:'#7A2E4A', frame:'#FFFFFF', accent:'#FFFFFF', pattern:'dots',
    caption:'best day ♡', captionColor:'#D6336C', tag:'KAWAII' },
  { id:'mint-soda', name:'Mint Soda', cat:'Pastel', layout:'strip3', slots:3,
    bg:'#C8F2DC', ink:'#14532D', frame:'#FFFFFF', accent:'#FFFFFF', pattern:'dots',
    caption:'mint soda', captionColor:'#14532D', tag:'MINT SODA' },
  { id:'butter-yellow', name:'Butter Yellow', cat:'Pastel', layout:'strip4', slots:4,
    bg:'#FFE66D', ink:'#5C4A00', frame:'#FFFFFF', accent:'#FF8FAB', pattern:'stripes',
    caption:'butter day', captionColor:'#5C4A00', tag:'BUTTER' },
  { id:'strawberry-milk', name:'Strawberry Milk', cat:'Pastel', layout:'grid', slots:4,
    bg:'#FFC9D6', ink:'#7A2E4A', frame:'#FFFFFF', accent:'#FF5C8A', pattern:'hearts',
    caption:'strawberry milk', captionColor:'#C2255C', tag:'STRAWBERRY' },
  // ---- Y2K ----
  { id:'y2k-chrome', name:'Y2K Chrome', cat:'Y2K', layout:'strip4', slots:4,
    bg:'linear-gradient(180deg,#F2F2F5,#C9C9D4)', ink:'#26221C', frame:'#FFFFFF', accent:'#FFD93D', pattern:'stars',
    caption:'Y2K ★ baby', captionColor:'#26221C', tag:'Y2K CHROME', bgSolid:'#D9D9E2' },
  { id:'checkerboard', name:'Checkerboard', cat:'Y2K', layout:'strip4', slots:4,
    bg:'#FFFFFF', ink:'#26221C', frame:'#26221C', accent:'#26221C', pattern:'checker',
    caption:'check this out', captionColor:'#26221C', tag:'CHECKER' },
  { id:'midnight-grid', name:'Midnight Grid', cat:'Y2K', layout:'grid', slots:4,
    bg:'#1B1B2F', ink:'#FFFFFF', frame:'#5EEAD4', accent:'#5EEAD4', pattern:'grid',
    caption:'midnight club', captionColor:'#5EEAD4', tag:'MIDNIGHT' },
  { id:'retro-flip', name:'Retro Flip', cat:'Y2K', layout:'strip3', slots:3,
    bg:'#B388FF', ink:'#FFFFFF', frame:'#FFFFFF', accent:'#FFD93D', pattern:'stars',
    caption:'flip phone era', captionColor:'#FFFFFF', tag:'RETRO FLIP' },
  // ---- Retro ----
  { id:'retro-film', name:'Retro Film', cat:'Retro', layout:'strip4', slots:4,
    bg:'#FFF3D6', ink:'#5C4A00', frame:'#26221C', accent:'#26221C', pattern:'film',
    caption:'est. 1998', captionColor:'#5C4A00', tag:'RETRO FILM' },
  { id:'koran-pagi', name:'Koran Pagi', cat:'Retro', layout:'strip4', slots:4,
    bg:'#F5F1E6', ink:'#26221C', frame:'#26221C', accent:'#8A8171', pattern:'lines',
    caption:'KORAN PAGI', captionColor:'#26221C', tag:'KORAN PAGI' },
  { id:'vintage-sepia', name:'Vintage Sepia', cat:'Retro', layout:'strip3', slots:3,
    bg:'#E8DCC4', ink:'#5C4A00', frame:'#FFFFFF', accent:'#B08968', pattern:'dots',
    caption:'vintage vibes', captionColor:'#5C4A00', tag:'VINTAGE' },
  // ---- Lucu ----
  { id:'gingham-ceri', name:'Gingham Ceri', cat:'Lucu', layout:'strip4', slots:4,
    bg:'#FFD6DE', ink:'#7A2E4A', frame:'#FFFFFF', accent:'#FF5C8A', pattern:'gingham',
    caption:'cherry on top ♥', captionColor:'#C2255C', tag:'CHERRY' },
  { id:'dino-land', name:'Dino Land', cat:'Lucu', layout:'grid', slots:4,
    bg:'#D8F3DC', ink:'#14532D', frame:'#FFFFFF', accent:'#FFD93D', pattern:'confetti',
    caption:'rawr!', captionColor:'#14532D', tag:'DINO LAND' },
  { id:'confetti-pop', name:'Confetti Pop', cat:'Lucu', layout:'strip4', slots:4,
    bg:'#FFFFFF', ink:'#26221C', frame:'#26221C', accent:'#FF5C8A', pattern:'confetti',
    caption:'party time!', captionColor:'#FF5C8A', tag:'CONFETTI' },
  // ---- Baru: Duo (2 pose) ----
  { id:'coquette-bow', name:'Coquette Bow', cat:'Pastel', layout:'duo', slots:2,
    bg:'#FFD6E8', ink:'#7A2E4A', frame:'#FFFFFF', accent:'#FF5C8A', pattern:'bows',
    caption:'so coquette ♡', captionColor:'#C2255C', tag:'COQUETTE' },
  { id:'peach-fizz', name:'Peach Fizz', cat:'Pastel', layout:'duo', slots:2,
    bg:'#FFDAB9', ink:'#7A3B12', frame:'#FFFFFF', accent:'#FF9E6D', pattern:'dots',
    caption:'peach fizz', captionColor:'#C2571B', tag:'PEACH' },
  { id:'tiket-konser', name:'Tiket Konser', cat:'Viral', layout:'duo', slots:2,
    bg:'#FFF3D6', ink:'#26221C', frame:'#26221C', accent:'#FF5C8A', pattern:'ticket',
    caption:'admit one ♡', captionColor:'#C2255C', tag:'TIKET' },
  // ---- Baru: Trio (3 pose) ----
  { id:'matcha-green', name:'Matcha Green', cat:'Pastel', layout:'strip3', slots:3,
    bg:'#C9D6A3', ink:'#3F5A1E', frame:'#FFFFFF', accent:'#7A9B57', pattern:'leaves',
    caption:'matcha time', captionColor:'#3F5A1E', tag:'MATCHA' },
  // ---- Baru: Strip 4 ----
  { id:'sunset-gradient', name:'Sunset Gradient', cat:'Viral', layout:'strip4', slots:4,
    bg:'linear-gradient(180deg,#FFD93D,#FF9A8B)', ink:'#5C2E00', frame:'#FFFFFF', accent:'#FFFFFF', pattern:'dots',
    caption:'golden hour', captionColor:'#7A3B12', tag:'SUNSET', bgSolid:'#FF9A8B',
    bgStops:['#FFD93D', '#FF9A8B', '#FF6A88'] },
  { id:'butterfly-garden', name:'Butterfly Garden', cat:'Lucu', layout:'strip4', slots:4,
    bg:'#D8F3DC', ink:'#14532D', frame:'#FFFFFF', accent:'#FF8FAB', pattern:'butterflies',
    caption:'butterfly garden', captionColor:'#2D6A4F', tag:'BUTTERFLY' },
  // ---- Baru: Grid ----
  { id:'noir-editorial', name:'Noir Editorial', cat:'Retro', layout:'grid', slots:4,
    bg:'#0F0F0F', ink:'#FFFFFF', frame:'#FFFFFF', accent:'#D9D9D9', pattern:'none',
    caption:'noir • editorial', captionColor:'#FFFFFF', tag:'NOIR' },
  // ---- Baru: Filmstrip horizontal (4 pose) ----
  { id:'filmstrip-h', name:'Filmstrip Horizontal', cat:'Retro', layout:'filmstrip', slots:4,
    bg:'#161616', ink:'#FFFFFF', frame:'#FFFFFF', accent:'#FFD93D', pattern:'film',
    caption:'roll 01 • 2026', captionColor:'#FFFFFF', tag:'FILMSTRIP' },
  // ---- Baru: Strip 6 (6 pose) ----
  { id:'denim-y2k', name:'Denim Y2K', cat:'Y2K', layout:'strip6', slots:6,
    bg:'#7FA8D9', ink:'#FFFFFF', frame:'#FFFFFF', accent:'#FFFFFF', pattern:'stitch',
    caption:'denim days', captionColor:'#FFFFFF', tag:'DENIM' },
  { id:'bubblegum-pop', name:'Bubblegum Pop', cat:'Y2K', layout:'strip6', slots:6,
    bg:'#FF9ECD', ink:'#7A2E4A', frame:'#FFFFFF', accent:'#FFFFFF', pattern:'stars',
    caption:'bubblegum pop', captionColor:'#7A2E4A', tag:'BUBBLEGUM' },
  { id:'cloud-nine', name:'Cloud Nine', cat:'Korea', layout:'strip6', slots:6,
    bg:'#FFFFFF', ink:'#5B6B8C', frame:'#BDE0FE', accent:'#BDE0FE', pattern:'clouds',
    caption:'cloud nine', captionColor:'#5B6B8C', tag:'CLOUD 9' },
];

/* Geometri strip final (px). Foto dipotong cover ke rasio slot. */
const LAYOUTS = {
  strip4: { w: 600, h: 1800, pad: 36, gap: 16, capH: 150, cols: 1, rows: 4 },
  strip3: { w: 600, h: 1400, pad: 36, gap: 16, capH: 140, cols: 1, rows: 3 },
  grid:   { w: 1200, h: 1800, pad: 48, gap: 20, capH: 160, cols: 2, rows: 2 },
  duo:    { w: 1200, h: 900, pad: 48, gap: 20, capH: 140, cols: 2, rows: 1 },
  strip6: { w: 600, h: 2600, pad: 36, gap: 14, capH: 140, cols: 1, rows: 6 },
  filmstrip: { w: 1800, h: 600, pad: 36, gap: 16, capH: 150, cols: 4, rows: 1 },
};

/* Filter film.
   css  -> dipakai untuk preview live pada <video> dan <img> (CSS filter).
   adj  -> dipakai mesin piksel saat compose PNG final (jalan di semua browser,
            termasuk Safari yang belum mendukung ctx.filter). */
const FILTERS = [
  { id:'original', name:'Original',   css:'none',
    adj:{} },
  { id:'grain', name:'Film Grain',    css:'contrast(1.06) saturate(1.06)',
    adj:{}, grain:true },
  { id:'y2k', name:'Y2K Fade',        css:'brightness(1.14) contrast(0.82) saturate(0.85) hue-rotate(-12deg)',
    adj:{ brightness:1.14, contrast:0.82, saturation:0.85, hue:-12, fade:0.16 } },
  { id:'pastel', name:'Pastel',       css:'brightness(1.1) saturate(0.72) contrast(0.88)',
    adj:{ brightness:1.1, saturation:0.72, contrast:0.88 } },
  { id:'bw', name:'Hitam Putih',      css:'grayscale(1) contrast(1.18)',
    adj:{ grayscale:1, contrast:1.18 } },
  { id:'sepia', name:'Sepia',         css:'sepia(0.85) contrast(1.05)',
    adj:{ sepia:0.85, contrast:1.05 } },
  { id:'vintage', name:'Vintage',     css:'sepia(0.35) contrast(1.08) brightness(0.96) saturate(1.25)',
    adj:{ sepia:0.35, contrast:1.08, brightness:0.96, saturation:1.25 }, vignette:true },
  { id:'cool', name:'Cool',           css:'saturate(1.25) hue-rotate(18deg) brightness(1.03) contrast(1.04)',
    adj:{ saturation:1.25, hue:18, brightness:1.03, contrast:1.04 } },
  { id:'nineties', name:'90s Fade',   css:'brightness(1.08) contrast(0.85) saturate(0.9)',
    adj:{ brightness:1.08, contrast:0.85, saturation:0.9, fade:0.22 } },
  { id:'fuji', name:'Fuji Film',      css:'saturate(1.35) contrast(1.1) brightness(1.02)',
    adj:{ saturation:1.35, contrast:1.1, brightness:1.02 } },
];

const STICKERS = ['♥','★','✦','✿','❀','♡','✧','☾','☀','♫','🦋','🌸','✨','💖','🍒','⭐'];
