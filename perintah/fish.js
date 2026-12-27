const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
const FISH_PATH = path.join(BASE_DIR, "fish.json");
fs.mkdirSync(CACHE_DIR, { recursive: true });

try {
  const nunito = path.join(ASSETS_DIR, "Nunito-ExtraBold.ttf");
  if (fs.existsSync(nunito)) Canvas.registerFont(nunito, { family: "Nunito" });
} catch {}
try {
  const fredoka = path.join(ASSETS_DIR, "Fredoka-Bold.ttf");
  if (fs.existsSync(fredoka)) Canvas.registerFont(fredoka, { family: "Fredoka" });
} catch {}
const FONT_TITLE = `"Fredoka", "Nunito", sans-serif`;
const FONT_BODY = `"Nunito", sans-serif`;

function loadFish() {
  try {
    if (!fs.existsSync(FISH_PATH)) return {};
    return JSON.parse(fs.readFileSync(FISH_PATH, "utf8") || "{}");
  } catch { return {}; }
}
function saveFish(data) {
  try { fs.mkdirSync(BASE_DIR, { recursive: true }); fs.writeFileSync(FISH_PATH, JSON.stringify(data, null, 2), "utf8"); } catch {}
}
function getFish(all, id) {
  if (!all[id]) all[id] = { bait: 0, rod: 0, inv: {}, caught: 0, earned: 0, best: null, capacity: 15, level: 1, exp: 0 };
  if (!all[id].capacity) all[id].capacity = 15;
  if (!all[id].level) all[id].level = 1;
  if (!all[id].exp) all[id].exp = 0;
  return all[id];
}
function normalisasiInv(fish) {
  for (const entry of Object.values(fish.inv || {})) {
    if (!entry.id) {
      const ikan = cariIkan(entry.nama, entry.bintang);
      if (ikan) entry.id = ikan.id;
    }
  }
}

const HARGA_UMPAN = 3;

const PANCING = [
  { nama: "Bambu", harga: 0, level: 1, luck: 0, beratBonus: 1, maxBintang: 2, zonk: 0.30, maxBerat: 2 },
  { nama: "Kayu", harga: 200, level: 5, luck: 1, beratBonus: 1.05, maxBintang: 3, zonk: 0.27, maxBerat: 5 },
  { nama: "Besi", harga: 700, level: 15, luck: 2, beratBonus: 1.1, maxBintang: 3, zonk: 0.24, maxBerat: 10 },
  { nama: "Karbon", harga: 2000, level: 25, luck: 3, beratBonus: 1.2, maxBintang: 4, zonk: 0.20, maxBerat: 25 },
  { nama: "Emas", harga: 4000, level: 40, luck: 5, beratBonus: 1.3, maxBintang: 4, zonk: 0.16, maxBerat: 50 },
  { nama: "Legendaris", harga: 10000, level: 60, luck: 8, beratBonus: 1.5, maxBintang: 5, zonk: 0.12, maxBerat: 120 },
  { nama: "Mithril", harga: 20000, level: 70, luck: 10, beratBonus: 1.6, maxBintang: 5, zonk: 0.10, maxBerat: 150 },
  { nama: "Naga", harga: 30000, level: 85, luck: 13, beratBonus: 1.8, maxBintang: 5, zonk: 0.08, maxBerat: 200 },
  { nama: "Dewa Laut", harga: 100000, level: 100, luck: 16, beratBonus: 2, maxBintang: 5, zonk: 0.05, maxBerat: 300 }
];

const IKAN = [
  { nama: "Ikan Kecil", bintang: 1, min: 0.1, max: 0.5 },
  { nama: "Ikan Mas", bintang: 1, min: 0.2, max: 1 },
  { nama: "Lele", bintang: 1, min: 0.2, max: 1.2 },
  { nama: "Mujair", bintang: 1, min: 0.2, max: 0.8 },
  { nama: "Sepat", bintang: 1, min: 0.1, max: 0.4 },
  { nama: "Wader", bintang: 1, min: 0.1, max: 0.3 },
  { nama: "Nila", bintang: 2, min: 0.3, max: 2 },
  { nama: "Gurame", bintang: 2, min: 0.5, max: 2.2 },
  { nama: "Patin", bintang: 2, min: 0.8, max: 3 },
  { nama: "Bawal", bintang: 2, min: 0.4, max: 1.8 },
  { nama: "Tawes", bintang: 2, min: 0.3, max: 1.2 },
  { nama: "Kembung", bintang: 2, min: 0.2, max: 0.9 },
  { nama: "Kakap", bintang: 3, min: 1, max: 5 },
  { nama: "Tuna", bintang: 3, min: 2, max: 7 },
  { nama: "Salmon", bintang: 3, min: 1.5, max: 7 },
  { nama: "Kerapu", bintang: 3, min: 1, max: 6 },
  { nama: "Baronang", bintang: 3, min: 0.5, max: 2 },
  { nama: "Tongkol", bintang: 3, min: 1, max: 4 },
  { nama: "Hiu Kecil", bintang: 4, min: 5, max: 20 },
  { nama: "Ikan Pedang", bintang: 4, min: 8, max: 30 },
  { nama: "Marlin", bintang: 4, min: 10, max: 40 },
  { nama: "Pari", bintang: 4, min: 3, max: 20 },
  { nama: "Arwana", bintang: 4, min: 1, max: 4 },
  { nama: "Belut Listrik", bintang: 4, min: 2, max: 10 },
  { nama: "Ikan Emas", bintang: 5, min: 0.5, max: 2 },
  { nama: "Naga Laut", bintang: 5, min: 20, max: 70 },
  { nama: "Leviathan", bintang: 5, min: 30, max: 100 },
  { nama: "Kraken Kecil", bintang: 5, min: 15, max: 50 },
  { nama: "Ikan Pelangi", bintang: 5, min: 0.3, max: 1 },
  { nama: "Raja Tuna", bintang: 5, min: 25, max: 80 },
  { nama: "Betok", bintang: 1, min: 0.1, max: 0.4 },
  { nama: "Gabus", bintang: 1, min: 0.3, max: 1.2 },
  { nama: "Keting", bintang: 1, min: 0.1, max: 0.6 },
  { nama: "Baung", bintang: 2, min: 0.5, max: 2.5 },
  { nama: "Jelawat", bintang: 2, min: 0.4, max: 1.6 },
  { nama: "Sidat", bintang: 2, min: 0.3, max: 1.5 },
  { nama: "Kakap Merah", bintang: 3, min: 1, max: 6 },
  { nama: "Ekor Kuning", bintang: 3, min: 0.8, max: 3.5 },
  { nama: "Cakalang", bintang: 3, min: 1.5, max: 8 },
  { nama: "Tuna Sirip Biru", bintang: 4, min: 10, max: 45 },
  { nama: "Hiu Macan", bintang: 4, min: 15, max: 60 },
  { nama: "Pari Manta", bintang: 4, min: 20, max: 70 },
  { nama: "Naga Emas", bintang: 5, min: 15, max: 70 },
  { nama: "Kraken", bintang: 5, min: 40, max: 120 },
  { nama: "Ikan Dewa", bintang: 5, min: 10, max: 50 }
];
IKAN.forEach((ikan, i) => { ikan.id = i + 1; });
const cariIkan = (nama, star) => IKAN.find(i => i.nama === nama && i.bintang === star);

const HARGA_PER_KG = { 1: 3, 2: 5, 3: 10, 4: 20, 5: 40 };
const EXP_IKAN = { 1: 7, 2: 10, 3: 13, 4: 18, 5: 25 };
const expDibutuhkan = (level) => 100 + (level - 1) * 50;

function tambahExp(fish, star) {
  const dapat = EXP_IKAN[star] || 0;
  fish.exp += dapat;
  let naik = 0;
  while (fish.exp >= expDibutuhkan(fish.level)) {
    fish.exp -= expDibutuhkan(fish.level);
    fish.level += 1;
    naik += 1;
  }
  return { dapat, naik };
}

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString("id-ID");
const bintang = (n) => "★".repeat(n) + "☆".repeat(5 - n);

function rollBintang(luck, maxBintang) {
  const roll = Math.random() * 100 - luck;
  let star = 1;
  if (roll < 0.2) star = 5;
  else if (roll < 1.5) star = 4;
  else if (roll < 7.5) star = 3;
  else if (roll < 32.5) star = 2;
  return Math.min(star, maxBintang);
}

async function kirimCanvas(api, event, canvas, nama) {
  const tmpPath = path.join(CACHE_DIR, `${nama}_${event.senderID}_${Date.now()}.png`);
  fs.writeFileSync(tmpPath, canvas.toBuffer("image/png"));
  try { await api.sendMessage({ image: { url: tmpPath } }, event.threadID, event.messageID); }
  finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
}

async function loadSafe(url) {
  try {
    if (!url) return null;
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    return await Canvas.loadImage(Buffer.from(await res.arrayBuffer()));
  } catch { return null; }
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

function latar(ctx, W, H, bgImg) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#04122b");
  grad.addColorStop(0.45, "#0a2a52");
  grad.addColorStop(1, "#03101f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  if (bgImg) {
    const kecil = Canvas.createCanvas(90, Math.max(1, Math.round(90 * H / W)));
    drawCover(kecil.getContext("2d"), bgImg, 0, 0, kecil.width, kecil.height);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(kecil, -30, -30, W + 60, H + 60);
    ctx.restore();
    ctx.fillStyle = "rgba(2,10,28,0.62)";
    ctx.fillRect(0, 0, W, H);
  }
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const x = (i * 173) % W, y = (i * 271) % H, r = 3 + (i % 5) * 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(140,220,255,0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200,240,255,0.25)";
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  for (let x = 0; x <= W; x += 10) {
    const y = H - 46 + Math.sin(x / 90) * 16;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = "rgba(20,140,220,0.20)";
  ctx.fill();
  ctx.restore();
}

function kotak(ctx, x, y, w, h, warna, r = 18) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "rgba(24,48,92,0.92)");
  g.addColorStop(1, "rgba(6,14,36,0.95)");
  ctx.fillStyle = g;
  ctx.shadowColor = warna;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = warna;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h * 0.4, [r, r, 0, 0]);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fill();
  ctx.restore();
}

function teks(ctx, str, x, y, font, warna, align = "left", glow = null) {
  font = font.replace("Sans", font.startsWith("900") ? FONT_TITLE : FONT_BODY);
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = font;
  ctx.fillStyle = warna;
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 12; }
  ctx.fillText(str, x, y);
  ctx.restore();
}

function pill(ctx, x, y, str, warna) {
  ctx.save();
  ctx.font = `900 20px ${FONT_TITLE}`;
  const w = ctx.measureText(str).width + 34, h = 38;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = "rgba(4,10,28,0.85)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = warna;
  ctx.shadowColor = warna;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.restore();
  teks(ctx, str, x + w / 2, y + h / 2 + 1, "900 20px Sans", "#ffffff", "center", warna);
  return w;
}

async function header(ctx, W, data, judul, sub) {
  const [bgImg, ppImg] = await Promise.all([loadSafe(data.bg), loadSafe(data.pp)]);
  latar(ctx, W, ctx.canvas.height, bgImg);
  teks(ctx, judul, 48, 52, "900 38px Sans", "#ffffff", "left", "rgba(80,200,255,0.95)");
  teks(ctx, sub, 50, 92, "700 19px Sans", "rgba(170,220,255,0.9)");
  ctx.save();
  const line = ctx.createLinearGradient(48, 0, W - 48, 0);
  line.addColorStop(0, "#22c8ff");
  line.addColorStop(1, "rgba(34,200,255,0)");
  ctx.fillStyle = line;
  ctx.shadowColor = "#22c8ff";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(48, 118, W - 96, 3, 2);
  ctx.fill();
  ctx.restore();
  if (ppImg) {
    const cx = W - 96, cy = 68, r = 42;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#22c8ff";
    ctx.shadowColor = "#22c8ff";
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    drawCover(ctx, ppImg, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }
}

async function kirimInv(api, event, data, fish, page = 1) {
  const inv = Object.values(fish.inv || {})
    .sort((a, b) => b.bintang - a.bintang || a.nama.localeCompare(b.nama));
  const perPage = 10;
  const totalPage = Math.max(1, Math.ceil(inv.length / perPage));
  page = Math.min(Math.max(1, page), totalPage);
  const tampil = inv.slice((page - 1) * perPage, page * perPage);
  const W = 1100, margin = 48, rowH = 64, rowGap = 12;
  const H = 150 + Math.max(1, tampil.length) * (rowH + rowGap) + 24;
  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const totalIkan = inv.reduce((s, i) => s + i.jumlah, 0);
  await header(ctx, W, data, "FISH INVENTORY", `${data.nama || "Kiyopon"}  •  ${fmt(totalIkan)}/${fish.capacity} slot  •  ${inv.length} jenis  •  Page ${page}/${totalPage}`);

  if (!tampil.length) {
    kotak(ctx, margin, 150, W - margin * 2, 110, "rgba(80,170,255,0.6)");
    teks(ctx, "Belum ada ikan", W / 2, 205, "900 28px Sans", "rgba(170,220,255,0.85)", "center");
    return kirimCanvas(api, event, canvas, "fishinv");
  }

  const warnaBintang = { 1: "#9fb3c8", 2: "#2ee6a8", 3: "#4da3ff", 4: "#b06bff", 5: "#ffd700" };
  tampil.forEach((ikan, i) => {
    const x = margin, y = 140 + i * (rowH + rowGap), w = W - margin * 2;
    const warna = warnaBintang[ikan.bintang];
    kotak(ctx, x, y, w, rowH, warna, 16);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, 8, rowH, [16, 0, 0, 16]);
    ctx.fillStyle = warna;
    ctx.shadowColor = warna;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.restore();
    const cx = x + 52, cy = y + rowH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(cx - 24, cy - 24, cx + 24, cy + 24);
    g.addColorStop(0, warna);
    g.addColorStop(1, "rgba(6,14,36,0.9)");
    ctx.fillStyle = g;
    ctx.shadowColor = warna;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.stroke();
    ctx.restore();
    teks(ctx, `${String(ikan.id || 0).padStart(2, "0")}`, cx, cy + 1, "900 18px Sans", "#ffffff", "center");
    teks(ctx, ikan.nama, x + 96, cy - 11, "900 24px Sans", "#ffffff", "left", "rgba(0,0,0,0.9)");
    teks(ctx, `${bintang(ikan.bintang)}  •  ${(ikan.totalBerat || 0).toLocaleString("id-ID")} kg`, x + 96, cy + 16, "900 19px Sans", warna, "left", warna);
    teks(ctx, `×${ikan.jumlah}`, x + w - 28, cy, "900 24px Sans", warna, "right", warna);
  });

  return kirimCanvas(api, event, canvas, "fishinv");
}

async function kirimStatus(api, event, data, fish) {
  const rod = PANCING[fish.rod || 0] || PANCING[0];
  const inv = Object.values(fish.inv || {});
  const totalIkan = inv.reduce((s, i) => s + i.jumlah, 0);
  const nilaiInv = inv.reduce((s, i) => s + i.totalHarga, 0);
  const best = fish.best;
  const W = 1100, margin = 48, gap = 16;
  const cardW = (W - margin * 2 - gap) / 2, cardH = 118;
  const H = 150 + 50 + 3 * (cardH + gap) + 100 + 40;
  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  await header(ctx, W, data, "FISH STATUS", `${data.nama || "Kiyopon"}  •  Pemancing Lv.${fish.level}`);

  let px = margin;
  px += pill(ctx, px, 138, `Level ${fish.level}`, "#b06bff") + 14;
  px += pill(ctx, px, 138, `EXP ${fish.exp}/${expDibutuhkan(fish.level)}`, "#2ee6a8") + 14;
  pill(ctx, px, 138, `${fmt(data.yen)} ¥`, "#ffb020");

  const kartu = [
    ["UMPAN", fmt(fish.bait), "#2ee6a8", "◉"],
    ["PANCING", rod.nama, "#4da3ff", "⌁"],
    ["TOTAL TANGKAPAN", `${fmt(fish.caught)} ikan`, "#ffffff", "≋"],
    ["DI INVENTORY", `${fmt(totalIkan)}/${fish.capacity}`, "#22c8ff", "▦"],
    ["NILAI INVENTORY", `${fmt(nilaiInv)} ¥`, "#ffb020", "¥"],
    ["TOTAL PENDAPATAN", `${fmt(fish.earned)} ¥`, "#2ee6a8", "▲"]
  ];
  kartu.forEach(([label, nilai, warna, ikon], i) => {
    const x = margin + (i % 2) * (cardW + gap);
    const y = 192 + Math.floor(i / 2) * (cardH + gap);
    kotak(ctx, x, y, cardW, cardH, warna);
    const cx = x + 48, cy = y + 40;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 23, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(4,10,28,0.85)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = warna;
    ctx.shadowColor = warna;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
    teks(ctx, ikon, cx, cy + 1, "900 23px Sans", warna, "center", warna);
    teks(ctx, label, x + 84, cy, "800 18px Sans", "rgba(180,220,255,0.9)");
    teks(ctx, nilai, x + 28, y + 92, "900 32px Sans", "#ffffff", "left", warna);
  });

  const by = 192 + 3 * (cardH + gap);
  kotak(ctx, margin, by, W - margin * 2, 100, "#ffd700");
  teks(ctx, "★ IKAN TERBAIK", margin + 28, by + 30, "800 19px Sans", "#ffd700", "left", "#ffd700");
  teks(ctx, best ? `${best.nama}  ${bintang(best.bintang)}` : "Belum ada, ayo mancing!", margin + 28, by + 70, "900 30px Sans", "#ffffff", "left", "rgba(255,215,0,0.8)");
  if (best) {
    teks(ctx, `${best.berat.toLocaleString("id-ID")} kg`, W - margin - 28, by + 70, "900 26px Sans", "#ffd700", "right", "#ffd700");
  }
  return kirimCanvas(api, event, canvas, "fishstatus");
}

async function kirimTop(api, event, data, allFish, getData) {
  const daftar = Object.entries(allFish)
    .filter(([, f]) => f && f.best)
    .map(([id, f]) => {
      let nama = "Kiyopon";
      try { nama = (getData(id) || {}).nama || nama; } catch {}
      return { id, nama, level: f.level || 1, best: f.best };
    })
    .sort((a, b) => b.best.bintang - a.best.bintang || b.best.berat - a.best.berat)
    .slice(0, 10);

  const W = 1100, margin = 48, rowH = 72, rowGap = 12;
  const H = 150 + Math.max(1, daftar.length) * (rowH + rowGap) + 50;
  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  await header(ctx, W, data, "TOP FISH", "Ikan tier tertinggi dan terberat");

  if (!daftar.length) {
    kotak(ctx, margin, 150, W - margin * 2, 110, "rgba(80,170,255,0.6)");
    teks(ctx, "Belum ada yang dapet ikan", W / 2, 192, "900 28px Sans", "#ffffff", "center");
    teks(ctx, "Jadi yang pertama", W / 2, 230, "700 20px Sans", "rgba(170,220,255,0.85)", "center");
    return kirimCanvas(api, event, canvas, "fishtop");
  }

  const warnaBintang = { 1: "#9fb3c8", 2: "#2ee6a8", 3: "#4da3ff", 4: "#b06bff", 5: "#ffd700" };
  const warnaRank = ["#ffd700", "#d7e3f0", "#ff9a3d"];
  daftar.forEach((u, i) => {
    const x = margin, y = 140 + i * (rowH + rowGap), w = W - margin * 2;
    const warna = warnaBintang[u.best.bintang];
    const rank = warnaRank[i] || "rgba(120,180,230,0.8)";
    const aku = String(u.id) === String(event.senderID);
    kotak(ctx, x, y, w, rowH, aku ? "#2ee6a8" : warna, 16);
    const cx = x + 54, cy = y + rowH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(cx - 26, cy - 26, cx + 26, cy + 26);
    g.addColorStop(0, rank);
    g.addColorStop(1, "rgba(6,14,36,0.9)");
    ctx.fillStyle = g;
    ctx.shadowColor = rank;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.stroke();
    ctx.restore();
    teks(ctx, `#${i + 1}`, cx, cy + 1, "900 21px Sans", "#ffffff", "center");
    teks(ctx, `${u.nama}${aku ? " (kamu)" : ""}`, x + 98, cy - 13, "900 24px Sans", "#ffffff", "left", "rgba(0,0,0,0.9)");
    teks(ctx, `${u.best.nama}  ${bintang(u.best.bintang)}`, x + 98, cy + 16, "800 20px Sans", warna, "left", warna);
    const str = `${u.best.berat.toLocaleString("id-ID")} kg`;
    ctx.save();
    ctx.font = `900 20px ${FONT_TITLE}`;
    const pw = ctx.measureText(str).width + 34;
    ctx.restore();
    pill(ctx, x + w - pw - 24, cy - 19, str, warna);
  });

  return kirimCanvas(api, event, canvas, "fishtop");
}

async function kirimToko(api, event, data, fish) {
  const rodIndex = fish.rod || 0;
  const W = 1100, margin = 48, gap = 16;
  const cardW = (W - margin * 2 - gap) / 2, cardH = 104;
  const rowH = 58, rowGap = 10;
  const listY = 150 + cardH + 46;
  const H = listY + PANCING.length * (rowH + rowGap) + 24;
  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  await header(ctx, W, data, "FISH SHOP", `${data.nama || "Kiyopon"}  •  ${fmt(data.yen)} ¥  •  Level ${fish.level}`);

  const kartu = [
    ["UMPAN", `${HARGA_UMPAN} ¥ / biji`, `Umpanmu: ${fmt(fish.bait)}  •  ,fish buy umpan 10`, "#2ee6a8"],
    ["UPGRADE INV", "100 ¥ / +5 slot", `Slot: ${fish.capacity}/100  •  ,fish upgrade`, "#ffb020"]
  ];
  kartu.forEach(([label, nilai, sub, warna], i) => {
    const x = margin + i * (cardW + gap), y = 140;
    kotak(ctx, x, y, cardW, cardH, warna);
    teks(ctx, label, x + 24, y + 28, "800 18px Sans", warna, "left", warna);
    teks(ctx, nilai, x + 24, y + 58, "900 28px Sans", "#ffffff", "left", warna);
    teks(ctx, sub, x + 24, y + 86, "700 16px Sans", "rgba(180,220,255,0.9)");
  });

  teks(ctx, "PANCING", margin, listY - 22, "900 22px Sans", "#ffffff", "left", "rgba(80,200,255,0.9)");
  teks(ctx, ",fish buy rod <nama>", W - margin, listY - 22, "700 17px Sans", "rgba(170,220,255,0.85)", "right");

  PANCING.forEach((p, i) => {
    const x = margin, y = listY + i * (rowH + rowGap), w = W - margin * 2;
    const dipakai = i === rodIndex, punya = i < rodIndex;
    const terkunci = fish.level < p.level;
    const warna = dipakai ? "#2ee6a8" : punya ? "#4da3ff" : terkunci ? "#5a6b80" : "#ffb020";
    kotak(ctx, x, y, w, rowH, warna, 14);
    const cx = x + 46, cy = y + rowH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 21, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(cx - 21, cy - 21, cx + 21, cy + 21);
    g.addColorStop(0, warna);
    g.addColorStop(1, "rgba(6,14,36,0.9)");
    ctx.fillStyle = g;
    ctx.shadowColor = warna;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.stroke();
    ctx.restore();
    teks(ctx, `${i + 1}`, cx, cy + 1, "900 19px Sans", "#ffffff", "center");
    teks(ctx, p.nama, x + 84, cy - 10, "900 22px Sans", terkunci ? "rgba(200,215,230,0.75)" : "#ffffff", "left", "rgba(0,0,0,0.9)");
    teks(ctx, `Maks ${bintang(p.maxBintang)}  •  Kuat ${p.maxBerat} kg`, x + 84, cy + 15, "800 16px Sans", warna, "left", warna);
    const kanan = dipakai ? "✓ Dipakai" : punya ? "Punya" : `${fmt(p.harga)} ¥`;
    teks(ctx, kanan, x + w - 24, cy - 10, "900 21px Sans", warna, "right", warna);
    teks(ctx, terkunci && !punya && !dipakai ? `Butuh Level ${p.level}` : `Level ${p.level}+`, x + w - 24, cy + 15, "700 16px Sans", "rgba(180,220,255,0.9)", "right");
  });

  return kirimCanvas(api, event, canvas, "fishtoko");
}

module.exports = {
  hady: {
    nama: "fish",
    penulis: "Hady Zen",
    kuldown: 5,
    peran: 0,
    tutor: "<inv/status/top/toko/sell/wipe/upgrade/bulk/info>",
    kategori: "game",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const reply = (m) => api.sendMessage(m, threadID, messageID);
    const data = getData(event.senderID) || {};
    const allFish = loadFish();
    const fish = getFish(allFish, event.senderID);
    normalisasiInv(fish);
    const sub = (args[0] || "").toLowerCase();
    const rodIndex = fish.rod || 0;
    const rod = PANCING[rodIndex] || PANCING[0];

    if (sub === "inv") return kirimInv(api, event, data, fish, parseInt(args[1], 10) || 1);
    if (sub === "status") return kirimStatus(api, event, data, fish);
    if (sub === "top") return kirimTop(api, event, data, allFish, getData);
    if (sub === "toko") return kirimToko(api, event, data, fish);

    if (sub === "buy") {
      const barang = (args[1] || "").toLowerCase();

      if (barang === "umpan") {
        const jumlah = parseInt(args[2], 10);
        if (isNaN(jumlah) || jumlah <= 0) return reply("Masukkan jumlah, contoh *,fish buy umpan 10*");
        const total = jumlah * HARGA_UMPAN;
        if ((data.yen || 0) < total) return reply(`Yen gak cukup, butuh *${fmt(total)} yen*, kamu punya *${fmt(data.yen)} yen*.`);
        setUser(event.senderID, "yen", data.yen - total);
        fish.bait = (fish.bait || 0) + jumlah;
        saveFish(allFish);
        return reply(`Berhasil beli *${jumlah} umpan* seharga *${fmt(total)} yen*.\nUmpan sekarang: *${fmt(fish.bait)}*`);
      }

      if (barang === "rod") {
        const namaRod = args.slice(2).join(" ").toLowerCase();
        const index = PANCING.findIndex(p => p.nama.toLowerCase() === namaRod);
        if (index === -1) return reply("Pancing gak ada, cek *,fish toko*");
        const target = PANCING[index];
        if (index <= rodIndex) return reply(`Kamu udah punya pancing *${target.nama}*.`);
        if (fish.level < target.level) return reply(`Pancing *${target.nama}* butuh level fish *${target.level}*, level fish kamu *${fish.level}*.`);
        if ((data.yen || 0) < target.harga) return reply(`Yen gak cukup, butuh *${fmt(target.harga)} yen*, kamu punya *${fmt(data.yen)} yen*.`);
        setUser(event.senderID, "yen", data.yen - target.harga);
        fish.rod = index;
        saveFish(allFish);
        return reply(`Berhasil beli pancing *${target.nama}* seharga *${fmt(target.harga)} yen*.`);
      }
      return api.sendMessage("Sub perintah salah, pakai *,fish buy <umpan/rod>*", event.threadID, event.messageID);
    }

    if (sub === "upgrade") {
      const BIAYA = 100, TAMBAH = 5, MAKS = 100;
      if (fish.capacity >= MAKS) return reply(`Inventory udah maks *${MAKS} slot*, gak bisa upgrade lagi.`);
      if ((data.yen || 0) < BIAYA) return reply(`Yen gak cukup, upgrade butuh *${BIAYA} yen*, kamu punya *${fmt(data.yen)} yen*.`);
      setUser(event.senderID, "yen", data.yen - BIAYA);
      fish.capacity = Math.min(MAKS, fish.capacity + TAMBAH);
      saveFish(allFish);
      return reply(`Inventory naik jadi *${fish.capacity} slot*, biaya *${BIAYA} yen*`);
    }

    const jualEntry = (entry, jumlah) => {
      const harga = Math.round(entry.totalHarga * jumlah / entry.jumlah);
      entry.totalBerat = Math.round((entry.totalBerat - entry.totalBerat * jumlah / entry.jumlah) * 10) / 10;
      entry.totalHarga -= harga;
      entry.jumlah -= jumlah;
      return harga;
    };
    const selesaiJual = (totalIkan, totalHarga, pesan) => {
      for (const [key, entry] of Object.entries(fish.inv)) {
        if (entry.jumlah <= 0) delete fish.inv[key];
      }
      setUser(event.senderID, "yen", (data.yen || 0) + totalHarga);
      fish.earned = (fish.earned || 0) + totalHarga;
      saveFish(allFish);
      return reply(`${pesan}\nDapat: *${fmt(totalHarga)} yen*\nYen sekarang: *${fmt((data.yen || 0) + totalHarga)} yen*`);
    };

    if (sub === "sell") {
      const target = (args[1] || "").toLowerCase();
      if (!target) {
        return reply(
          `Cara jual:\n` +
          `*,fish sell 7* - Jual 1 ikan ID 7\n` +
          `*,fish sell 7 3* - Jual 3 ikan ID 7\n` +
          `*,fish sell 7 all* - Jual semua ID 7\n` +
          `*,fish sell all* - Jual semua ikan\n` +
          `ID ikan lihat di *.fish inv*`
        );
      }
      if (target === "all") {
        const list = Object.values(fish.inv || {});
        const totalIkan = list.reduce((s, i) => s + i.jumlah, 0);
        if (!totalIkan) return reply("Inventory kosong, belum ada ikan buat dijual.");
        const totalHarga = list.reduce((s, i) => s + jualEntry(i, i.jumlah), 0);
        return selesaiJual(totalIkan, totalHarga, `Berhasil jual *${fmt(totalIkan)} ikan*.`);
      }
      const id = parseInt(target, 10);
      const entry = Object.values(fish.inv || {}).find(i => i.id === id);
      if (isNaN(id) || !entry) return reply(`Ikan ID *${target}* gak ada di inventory kamu.`);
      let jumlah = 1;
      if ((args[2] || "").toLowerCase() === "all") jumlah = entry.jumlah;
      else if (args[2]) jumlah = parseInt(args[2], 10);
      if (isNaN(jumlah) || jumlah <= 0) return reply("Jumlahnya gak valid, contoh *.fish sell 7 3*");
      if (jumlah > entry.jumlah) return reply(`Kamu cuma punya *${entry.jumlah} ${entry.nama}*.`);
      const totalHarga = jualEntry(entry, jumlah);
      return selesaiJual(jumlah, totalHarga, `Berhasil jual *${jumlah} ${entry.nama}* ${bintang(entry.bintang)}.`);
    }

    if (sub === "wipe") {
      const tier = parseInt((args[1] || "").replace(/[^0-9]/g, ""), 10);
      if (isNaN(tier) || tier < 1 || tier > 5) {
        return reply("Masukkan tier ikan, contoh *,fish wipe 1*.");
      }
      const list = Object.values(fish.inv || {}).filter(i => i.bintang === tier);
      const totalIkan = list.reduce((s, i) => s + i.jumlah, 0);
      if (!totalIkan) return reply(`Gak ada ikan ${bintang(tier)} di inventory kamu.`);
      const totalHarga = list.reduce((s, i) => s + jualEntry(i, i.jumlah), 0);
      return selesaiJual(totalIkan, totalHarga, `Berhasil jual *${fmt(totalIkan)} ikan* ${bintang(tier)}.`);
    }

    if (sub && sub === "info") {
      return reply(
        `🎣 *FISH*\n` +
        `━━━━━━━━━━━━━━━━━\n` +
        `*,fish* - Mancing (1 umpan)\n` +
        `*,fish bulk [1-5]* - Mancing sekaligus\n` +
        `*,fish inv [page]* - Lihat inventory (10 ikan/page)\n` +
        `*,fish status* - Status pemancing\n` +
        `*,fish top* - Top ikan terbaik\n` +
        `*,fish toko* - Toko pancing\n` +
        `*,fish buy bait* - Beli umpan\n` +
        `*,fish buy rod* - Beli pancing\n` +
        `*,fish upgrade* - +5 slot (100 yen, maks 100)\n` +
        `*,fish sell <id> [jumlah/all]* - Jual ikan pakai ID\n` +
        `*,fish sell all* - Jual semua ikan\n` +
        `*,fish wipe <1-5>* - Jual semua ikan tier itu`
      );
    }

    if (sub === "bulk") {
      let jumlah = parseInt(args[1], 10);
      if (isNaN(jumlah) || jumlah <= 0) jumlah = 10;
      if (jumlah > 10) jumlah = 10;

      const isiAwal = Object.values(fish.inv || {}).reduce((s, i) => s + i.jumlah, 0);
      const slotSisa = fish.capacity - isiAwal;
      if (slotSisa <= 0) {
        return reply(`Inventory penuh *${isiAwal}/${fish.capacity}*, jual dulu ikan atau upgrade inventory.`);
      }
      if ((fish.bait || 0) < 1) {
        return reply(`Umpan habis, beli dulu *,fish buy umpan 10* (${HARGA_UMPAN} yen / biji)`);
      }

      const percobaan = Math.min(jumlah, fish.bait, slotSisa);
      const baris = [];
      let totalHarga = 0, totalExp = 0, totalNaik = 0, dapet = 0;

      for (let n = 1; n <= percobaan; n++) {
        fish.bait -= 1;
        if (Math.random() < rod.zonk) {
          baris.push(`${n}. Zonk, gak dapet apa-apa`);
          continue;
        }
        const star = rollBintang(rod.luck, rod.maxBintang);
        const pilihan = IKAN.filter(i => i.bintang === star);
        const ikan = pilihan[Math.floor(Math.random() * pilihan.length)];
        const berat = Math.round((ikan.min + Math.random() * (ikan.max - ikan.min)) * rod.beratBonus * 10) / 10;
        const harga = Math.max(1, Math.round(berat * HARGA_PER_KG[star]));
        if (berat > rod.maxBerat) {
          baris.push(`${n}. Senar putus! *${ikan.nama}* ${bintang(star)} ${berat.toLocaleString("id-ID")} kg kabur`);
          continue;
        }
        const inv = fish.inv || {};
        const key = `${ikan.nama}|${star}`;
        if (!inv[key]) inv[key] = { id: ikan.id, nama: ikan.nama, bintang: star, jumlah: 0, totalBerat: 0, totalHarga: 0 };
        inv[key].jumlah += 1;
        inv[key].totalBerat = Math.round((inv[key].totalBerat + berat) * 10) / 10;
        inv[key].totalHarga += harga;
        fish.inv = inv;
        fish.caught = (fish.caught || 0) + 1;
        const best = fish.best;
        if (!best || star > best.bintang || (star === best.bintang && berat > best.berat)) {
          fish.best = { nama: ikan.nama, bintang: star, berat };
        }
        const hasilExp = tambahExp(fish, star);
        totalExp += hasilExp.dapat;
        totalNaik += hasilExp.naik;
        totalHarga += harga;
        dapet += 1;
        baris.push(`${n}. *${ikan.nama}* ${bintang(star)} • ${berat.toLocaleString("id-ID")} kg • ${fmt(harga)} yen`);
      }
      saveFish(allFish);

      return reply(
        `🎣 *BULK FISHING x${percobaan}*\n` +
        `━━━━━━━━━━━━━━━━━\n` +
        baris.join("\n") + `\n` +
        `━━━━━━━━━━━━━━━━━\n` +
        `Exp: *+${totalExp}*\n` +
        `Dapet: *${dapet} ikan* • Harga: *${fmt(totalHarga)} yen*\n` +
        `Umpan sisa: *${fmt(fish.bait)}* • Slot: *${isiAwal + dapet}/${fish.capacity}*`
      );
    }

    const isiInv = Object.values(fish.inv || {}).reduce((s, i) => s + i.jumlah, 0);
    if (isiInv >= fish.capacity) {
      return reply(`Inventory penuh *${isiInv}/${fish.capacity}*, jual dulu ikan atau upgrade inventory.`);
    }

    if ((fish.bait || 0) < 1) {
      return reply(`Umpan habis, beli dulu *,fish buy umpan 10* (${HARGA_UMPAN} yen / biji)`);
    }

    fish.bait -= 1;
    saveFish(allFish);

    if (Math.random() < rod.zonk) {
      return reply(`Yah, gak dapet apa-apa. Umpan sisa *${fmt(fish.bait)}*.`);
    }

    const star = rollBintang(rod.luck, rod.maxBintang);
    const pilihan = IKAN.filter(i => i.bintang === star);
    const ikan = pilihan[Math.floor(Math.random() * pilihan.length)];
    const berat = Math.round((ikan.min + Math.random() * (ikan.max - ikan.min)) * rod.beratBonus * 10) / 10;
    const harga = Math.max(1, Math.round(berat * HARGA_PER_KG[star]));

    if (berat > rod.maxBerat) {
      return reply(
        `Senar putus! *${ikan.nama}* ${bintang(star)} seberat *${berat.toLocaleString("id-ID")} kg* kabur.\n` +
        `Pancing *${rod.nama}* cuma kuat sampai *${rod.maxBerat} kg*.\n` +
        `Umpan sisa: *${fmt(fish.bait)}*`
      );
    }

    const inv = fish.inv || {};
    const key = `${ikan.nama}|${star}`;
    if (!inv[key]) inv[key] = { id: ikan.id, nama: ikan.nama, bintang: star, jumlah: 0, totalBerat: 0, totalHarga: 0 };
    inv[key].jumlah += 1;
    inv[key].totalBerat = Math.round((inv[key].totalBerat + berat) * 10) / 10;
    inv[key].totalHarga += harga;
    fish.inv = inv;
    fish.caught = (fish.caught || 0) + 1;

    const best = fish.best;
    if (!best || star > best.bintang || (star === best.bintang && berat > best.berat)) {
      fish.best = { nama: ikan.nama, bintang: star, berat };
    }
    const { dapat: expDapat, naik: levelNaik } = tambahExp(fish, star);
    saveFish(allFish);

    return reply(
      `🎣 *DAPET IKAN!*\n` +
      `━━━━━━━━━━━━━━━━━\n` +
      `*${ikan.nama}*\n${bintang(star)}\n` +
      `Berat: *${berat.toLocaleString("id-ID")} kg*\n` +
      `Harga: *${fmt(harga)} yen*\n` +
      `Exp: *+${expDapat}*\n` +
      `━━━━━━━━━━━━━━━━━\n` +
      `Umpan sisa: *${fmt(fish.bait)}* • Slot: *${isiInv + 1}/${fish.capacity}*`
    );
  }
};
