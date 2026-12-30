const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const axios = require("axios");
const https = require("node:https");
const http = require("node:http");
const { createCanvas, loadImage, registerFont } = require("canvas");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
const DATA_PATH = path.join(BASE_DIR, "ba.json");
fs.mkdirSync(CACHE_DIR, { recursive: true });

for (const [f, fam] of [["Nunito-ExtraBold.ttf","Nunito"],["Fredoka-Bold.ttf","Fredoka"]]) {
  try { const p = path.join(ASSETS_DIR, f); if (fs.existsSync(p)) registerFont(p, { family: fam }); } catch {}
}

const CONFIG = { hargaPull: 15 };
const KARTU_URL = "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/ba.json";
const LOGO_URL = "https://pomf2.lain.la/f/9vbolila.png";
let KARTU = [], KARTU_TIME = 0, TOTAL_W = 0, loadingKartu = null;

let DB = null, saveTimer = null, saving = false;
function loadDB() {
  if (DB) return DB;
  try { DB = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) || {}; } catch { DB = {}; }
  return DB;
}
function saveDB() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (saving) return saveDB();
    saving = true;
    try {
      const tmp = DATA_PATH + ".tmp";
      await fsp.writeFile(tmp, JSON.stringify(DB));
      await fsp.rename(tmp, DATA_PATH);
    } catch {} finally { saving = false; }
  }, 1500);
}

if (!global.__renderState) global.__renderState = { chain: Promise.resolve(), queue: 0 };
function enqueueRender(fn) {
  const st = global.__renderState;
  if (st.queue >= 3) return Promise.reject(new Error("BUSY"));
  st.queue++;
  const run = st.chain.then(fn, fn);
  st.chain = run.catch(() => {});
  return run.finally(() => st.queue--);
}

const imgCache = new Map();
const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 4 });
const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 4 });

async function fetchCardBuffer(url) {
  if (imgCache.has(url)) {
    const b = imgCache.get(url);
    imgCache.delete(url); imgCache.set(url, b);
    return b;
  }
  let lastErr;
  for (let a = 1; a <= 2; a++) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer", timeout: 10000, httpAgent, httpsAgent,
        headers: {
          "User-Agent": "Mozilla/5.0",
          "Accept": "image/webp,image/png,image/jpeg,*/*",
          "Referer": "https://pomf2.lain.la/"
        },
        proxy: false, maxRedirects: 3, maxContentLength: 8 * 1024 * 1024
      });
      if (!res.data || res.data.length < 100) throw new Error("Gambar kosong");
      const buf = Buffer.from(res.data);
      imgCache.set(url, buf);
      if (imgCache.size > 4) imgCache.delete(imgCache.keys().next().value);
      return buf;
    } catch (e) { lastErr = e; if (a < 2) await new Promise(r => setTimeout(r, 600)); }
  }
  throw lastErr;
}

let logoPromise = null;
function getLogoImage() {
  if (!logoPromise) {
    logoPromise = (async () => {
      const img = await loadImage(await fetchCardBuffer(LOGO_URL));
      const scale = Math.min(1, 500 / img.width);
      const lw = Math.round(img.width * scale), lh = Math.round(img.height * scale);
      const c = createCanvas(lw, lh), x = c.getContext("2d");
      x.drawImage(img, 0, 0, lw, lh);
      const data = x.getImageData(0, 0, lw, lh), d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i+1], b = d[i+2];
        if (r < 25 && g < 25 && b < 25) { d[i+3] = 0; continue; }
        if (Math.abs(r-g) < 20 && Math.abs(g-b) < 20 && r < 140) { d[i] = 255; d[i+1] = 255; d[i+2] = 255; }
      }
      x.putImageData(data, 0, 0);
      return c;
    })().catch(() => { logoPromise = null; return null; });
  }
  return logoPromise;
}

async function loadKARTU() {
  if (KARTU.length && Date.now() - KARTU_TIME < 30 * 60 * 1000) return KARTU;
  if (loadingKartu) return loadingKartu;
  loadingKartu = (async () => {
    try {
      const { data } = await axios.get(KARTU_URL, { timeout: 10000 });
      const arr = Array.isArray(data) ? data : (data.cards || data.data || []);
      if (arr.length) {
        KARTU = arr;
        TOTAL_W = 0;
        for (const c of KARTU) TOTAL_W += Number(c.dropRate) || 0;
        KARTU_TIME = Date.now();
      }
    } catch {} finally { loadingKartu = null; }
    return KARTU;
  })();
  return loadingKartu;
}

const tierColor = b => b >= 3 ? "#FF3B30" : b === 2 ? "#FFC93C" : "#2AA5E0";
const toJpeg = (canvas, q = 0.85) => new Promise((res, rej) =>
  canvas.toBuffer((e, b) => e ? rej(e) : res(b), "image/jpeg", { quality: q }));

function weightedRandom() {
  let r = Math.random() * TOTAL_W;
  for (const c of KARTU) { r -= Number(c.dropRate) || 0; if (r < 0) return c; }
  return KARTU[KARTU.length - 1];
}

function drawLock(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#E84118";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 5, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cx - 6, cy - 1, 12, 10, 2);
  ctx.fill();
  ctx.fillStyle = "#E84118";
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

async function makeCardCanvas(cardData, ownerName) {
  const profilUrl = cardData.profil || cardData.card;
  const [img, profilImg, logo] = await Promise.all([
    fetchCardBuffer(cardData.card).then(b => loadImage(b)),
    profilUrl === cardData.card ? Promise.resolve(null) : fetchCardBuffer(profilUrl).then(b => loadImage(b)).catch(() => null),
    getLogoImage()
  ]);
  const thumbImg = profilImg || img;
  const W = Math.min(1000, Math.max(800, img.width));
  const H = Math.round(img.height * (W / img.width));
  const TIER = tierColor(cardData.bint);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, W, H);
  ctx.strokeStyle = TIER; ctx.lineWidth = 7; ctx.strokeRect(0, 0, W, H);
  if (logo) {
    const logoW = W * 0.32, logoH = logoW * (logo.height / logo.width);
    ctx.drawImage(logo, W * 0.03, H * 0.025, logoW, logoH);
  }
  const FONT = `"Nunito", sans-serif`;
  const FONT_NAMA = `"Fredoka", "Nunito", sans-serif`;
  ctx.textBaseline = "middle";
  let owner = ownerName || "Kiyopon";
  if (owner.length > 18) owner = owner.slice(0, 17) + "…";
  const stripH = H * 0.048, stripY = H - stripH;
  ctx.fillStyle = "#DFF3FF"; ctx.fillRect(0, stripY, W, stripH);
  ctx.fillStyle = TIER; ctx.fillRect(0, stripY, W, Math.max(2, H * 0.004));
  ctx.fillStyle = "#1B3A5A";
  ctx.font = `900 ${Math.round(H * 0.018)}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(`PEMILIK ${owner.toUpperCase()}`, W * 0.03, stripY + stripH / 2);
  ctx.textAlign = "right";
  ctx.fillText(`HARGA ${cardData.harga} YEN`, W * 0.97, stripY + stripH / 2);
  ctx.textAlign = "left";

  const boxW = W * 0.58, boxH = H * 0.125;
  const boxX = W - boxW - W * 0.03, boxY = stripY - boxH - H * 0.02;
  ctx.fillStyle = "rgba(15,30,55,0.92)";
  ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, H * 0.012); ctx.fill();
  ctx.strokeStyle = TIER; ctx.lineWidth = Math.max(2, H * 0.002);
  ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, boxH, H * 0.012); ctx.stroke();
  ctx.fillStyle = TIER;
  ctx.fillRect(boxX, boxY + boxH - H * 0.004, boxW, H * 0.004);

  const thumb = boxH * 0.82;
  const thumbX = boxX + boxW - thumb - boxH * 0.09;
  const thumbY = boxY + (boxH - thumb) / 2;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(thumbX, thumbY, thumb, thumb, H * 0.008); ctx.clip();
  const ps = Math.max(thumb / thumbImg.width, thumb / thumbImg.height);
  ctx.drawImage(thumbImg, thumbX - (thumbImg.width * ps - thumb) / 2, thumbY - (thumbImg.height * ps - thumb) / 2, thumbImg.width * ps, thumbImg.height * ps);
  ctx.restore();
  ctx.strokeStyle = "#FFF"; ctx.lineWidth = Math.max(2, H * 0.002);
  ctx.beginPath(); ctx.roundRect(thumbX, thumbY, thumb, thumb, H * 0.008); ctx.stroke();

  const textX = boxX + W * 0.035, textMaxW = thumbX - textX - W * 0.02;
  let namaSize = H * 0.038;
  ctx.font = `900 ${Math.round(namaSize)}px ${FONT_NAMA}`;
  while (ctx.measureText(cardData.nama).width > textMaxW && namaSize > H * 0.024) {
    namaSize -= 1;
    ctx.font = `900 ${Math.round(namaSize)}px ${FONT_NAMA}`;
  }
  ctx.fillStyle = "#FFF";
  ctx.fillText(cardData.nama, textX, boxY + boxH * 0.32);
  ctx.fillStyle = TIER;
  ctx.font = `800 ${Math.round(H * 0.020)}px ${FONT}`;
  ctx.fillText(`ID ${cardData.id}`, textX, boxY + boxH * 0.60);
  const starSize = H * 0.026;
  ctx.font = `${Math.round(starSize)}px sans-serif`;
  for (let i = 0; i < cardData.bint; i++) ctx.fillText("★", textX + i * starSize * 1.15, boxY + boxH * 0.83);
  return toJpeg(canvas, 0.88);
}

async function makeInvCanvas(cards, ownerName, page, totalPages) {
  const W = 1500, HEADER_H = 120, COLS = 5, ROWS = 2, GAP = 15, PAD_X = 21, SCALE = 0.85;
  const CELL_W = (W - PAD_X * 2 - GAP * (COLS - 1)) / COLS, CELL_H = 300;
  const H = HEADER_H + (CELL_H + GAP) * ROWS + 21;

  const map = new Map();
  for (const c of cards) {
    if (!map.has(c.id)) map.set(c.id, { ...c, _count: 1, _locked: c.locked ? 1 : 0 });
    else { const g = map.get(c.id); g._count++; if (c.locked) g._locked++; }
  }
  const sorted = [...map.values()].sort((a, b) =>
    (b.bint || 0) - (a.bint || 0) || (b._locked > 0) - (a._locked > 0) ||
    String(a.id).localeCompare(String(b.id)));
  const pageCards = sorted.slice((page - 1) * 10, page * 10);

  const [logo, imgs] = await Promise.all([
    getLogoImage(),
    Promise.all(pageCards.map(c => fetchCardBuffer(c.profil || c.card).then(b => loadImage(b)).catch(() => null)))
  ]);

  const canvas = createCanvas(Math.round(W * SCALE), Math.round(H * SCALE));
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  const FONT = `"Nunito", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#12233F"; ctx.fillRect(0, 0, W, H);
  if (logo) {
    const logoH = 64, logoW = logoH * (logo.width / logo.height);
    ctx.drawImage(logo, PAD_X, 16, logoW, logoH);
  } else {
    ctx.fillStyle = "#FFF"; ctx.font = `900 41px ${FONT}`; ctx.textAlign = "left";
    ctx.fillText("BLUE ARCHIVE", PAD_X, 44);
  }
  ctx.textAlign = "right";
  ctx.fillStyle = "#FFF"; ctx.font = `900 21px ${FONT}`;
  ctx.fillText(`HALAMAN ${page}/${totalPages}`, W - PAD_X, 44);
  ctx.fillStyle = "#7ED6FF"; ctx.font = `900 20px ${FONT}`;
  ctx.fillText(`PEMILIK ${String(ownerName || "User").toUpperCase()}`, W - PAD_X, 78);
  ctx.textAlign = "left";
  ctx.fillStyle = "#2AA5E0"; ctx.fillRect(PAD_X, 105, W - PAD_X * 2, 3);

  if (!pageCards.length) {
    ctx.fillStyle = "#A0B4D2";
    ctx.font = `italic 700 26px "Fredoka", "Nunito", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("Belum ada kartu", W / 2, HEADER_H + 210);
    return toJpeg(canvas, 0.85);
  }

  pageCards.forEach((card, i) => {
    const pImg = imgs[i];
    const x = PAD_X + (i % COLS) * (CELL_W + GAP);
    const y = HEADER_H + Math.floor(i / COLS) * (CELL_H + GAP);
    const color = tierColor(card.bint);

    ctx.fillStyle = "#1E3358";
    ctx.beginPath(); ctx.roundRect(x, y, CELL_W, CELL_H, 16); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, y, CELL_W, CELL_H, 16); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, CELL_W, 8, [16, 16, 0, 0]); ctx.fill();

    const thumbW = CELL_W - 28, thumbH = 168, thumbX = x + 14, thumbY = y + 18;
    if (pImg) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(thumbX, thumbY, thumbW, thumbH, 12); ctx.clip();
      const ps = Math.max(thumbW / pImg.width, thumbH / pImg.height);
      ctx.drawImage(pImg, thumbX - (pImg.width * ps - thumbW) / 2, thumbY - (pImg.height * ps - thumbH) / 2, pImg.width * ps, pImg.height * ps);
      ctx.restore();
    }

    if (card._locked > 0) drawLock(ctx, thumbX + 22, thumbY + 22, 18);

    if (card._count > 1) {
      const badge = `${card._count}×`;
      ctx.font = `900 22px ${FONT}`;
      const bw = ctx.measureText(badge).width + 24, bh = 32;
      const bx = thumbX + thumbW - bw - 8, by = thumbY + 8;
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, bh / 2); ctx.fill();
      ctx.fillStyle = "#FFF"; ctx.textAlign = "center";
      ctx.fillText(badge, bx + bw / 2, by + bh / 2 + 1);
      ctx.textAlign = "left";
    }

    let namaSize = 28;
    ctx.font = `900 ${namaSize}px ${FONT}`;
    while (ctx.measureText(card.nama || "???").width > thumbW && namaSize > 20) {
      namaSize--;
      ctx.font = `900 ${namaSize}px ${FONT}`;
    }
    ctx.fillStyle = "#FFF";
    ctx.fillText(card.nama || "???", thumbX, y + 214);
    ctx.fillStyle = "#8AA3C0"; ctx.font = `800 20px ${FONT}`;
    ctx.fillText(`ID ${card.id}`, thumbX, y + 242);
    ctx.fillStyle = color; ctx.font = `24px sans-serif`;
    ctx.fillText("★".repeat(card.bint || 0), thumbX, y + 268);
    ctx.fillStyle = "#FFF"; ctx.font = `800 20px ${FONT}`; ctx.textAlign = "right";
    ctx.fillText(`${card.harga} YEN`, x + CELL_W - 14, y + 268);
    ctx.textAlign = "left";
  });

  return toJpeg(canvas, 0.85);
}

module.exports = {
  hady: {
    nama: "ba", penulis: "Hady Zen", kuldown: 8, peran: 0,
    tutor: "<pull/bulk/inv/sell/wipe/lock/unlock/show>", kategori: "gacha", harga: 15
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const userID = event.senderID;
    const reply = m => api.sendMessage(m, event.threadID, event.messageID);
    const cmd = (args[0] || "").toLowerCase();

    if (["pull", "bulk"].includes(cmd)) {
      await loadKARTU();
      if (!KARTU.length) return reply("Data kartu gagal dimuat, coba lagi bentar.");
    }

    const db = loadDB();
    if (!db[userID]) db[userID] = [];
    const inv = db[userID];
    const getYen = () => Number(getData?.(userID)?.yen ?? getData?.(userID)?.money ?? 0) || 0;
    const userName = getData?.(userID)?.name || getData?.(userID)?.nama || "User";

    async function sendImage(buf) {
      const tmp = path.join(CACHE_DIR, `ba_${userID}_${Date.now()}.jpg`);
      await fsp.writeFile(tmp, buf);
      try { return await api.sendMessage({ image: { url: tmp } }, event.threadID, event.messageID); }
      finally { setTimeout(() => fsp.unlink(tmp).catch(() => {}), 8000); }
    }

    async function renderAndSend(fn) {
      try { return await sendImage(await enqueueRender(fn)); }
      catch (e) {
        if (e.message === "BUSY") return reply("Lagi rame, tunggu bentar terus coba lagi ya.");
        console.error("[ba]", e.message);
        return reply("Gagal bikin gambar, coba lagi bentar.");
      }
    }

    if (cmd === "pull") {
      if (getYen() < CONFIG.hargaPull) return reply(`Kamu butuh *${CONFIG.hargaPull} yen* buat gacha.`);
      const hasil = weightedRandom();
      setUser(userID, "yen", getYen() - CONFIG.hargaPull);
      setUser(userID, "gacha", (getData(userID).gacha || 0) + 1);
      inv.push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, bint: hasil.bint, harga: hasil.harga, locked: false });
      saveDB();
      return renderAndSend(() => makeCardCanvas(hasil, userName));
    }

    if (cmd === "bulk") {
      const jumlah = Math.min(10, Math.max(1, parseInt(args[1], 10) || 10));
      const biaya = CONFIG.hargaPull * jumlah;
      if (getYen() < biaya) return reply(`Kamu butuh *${biaya} yen* buat bulk *${jumlah} kartu*.`);
      const sisa = getYen() - biaya, list = [];
      for (let i = 0; i < jumlah; i++) {
        const h = weightedRandom(); list.push(h);
        inv.push({ nama: h.nama, id: h.id, card: h.card, profil: h.profil, bint: h.bint, harga: h.harga, locked: false });
      }
      setUser(userID, "yen", sisa);
      setUser(userID, "gacha", (getData(userID).gacha || 0) + jumlah);
      saveDB();
      const seen = new Map();
      for (const h of list) seen.has(h.id) ? seen.get(h.id)._count++ : seen.set(h.id, { ...h, _count: 1 });
      const txt = [...seen.values()].map(h =>
        `*${h.id}* ${h.nama}${h._count > 1 ? ` ${h._count}×` : ""} (${"★".repeat(h.bint)})`).join("\n");
      const selisih = list.reduce((s, h) => s + (Number(h.harga) || 0), 0) - biaya;
      return reply(`*BULK (${jumlah})*\n\n${txt}\n\nBiaya: *${biaya.toLocaleString("id-ID")} yen*\n${selisih >= 0 ? "Untung" : "Rugi"}: *${selisih >= 0 ? "+" : ""}${selisih.toLocaleString("id-ID")} yen*\nYenmu: *${sisa.toLocaleString("id-ID")} yen*`);
    }

    if (cmd === "inv") {
      const totalPages = Math.max(1, Math.ceil(new Set(inv.map(c => c.id)).size / 10));
      const page = Math.min(totalPages, Math.max(1, parseInt(args[1], 10) || 1));
      return renderAndSend(() => makeInvCanvas(inv, userName, page, totalPages));
    }

    if (cmd === "show") {
      if (!args[1]) return reply("Masukkan *id kartu* yang mau di pamerkan.");
      const card = inv.find(c => String(c.id).toLowerCase() === String(args[1]).toLowerCase());
      if (!card) return reply("Kamu gak punya kartu itu, *gacha* dulu sana.");
      return renderAndSend(() => makeCardCanvas(card, userName));
    }

    if (cmd === "sell" || cmd === "sellc") {
      const ids = args.slice(1).join(" ").split(/[\s,]+/).filter(Boolean);
      if (!ids.length) return reply("Masukkan id yang mau di jual, contoh ,*ba sell 01, 02*.");
      let yen = getYen(), total = 0;
      const sold = [], locked = [], notFound = [];
      for (const id of ids) {
        const idx = inv.findIndex(c => String(c.id).toLowerCase() === id.toLowerCase() && !c.locked);
        if (idx !== -1) { const s = inv.splice(idx, 1)[0]; yen += s.harga; total += s.harga; sold.push(s); }
        else if (inv.some(c => String(c.id).toLowerCase() === id.toLowerCase() && c.locked)) locked.push(id);
        else notFound.push(id);
      }
      if (sold.length) { setUser(userID, "yen", yen); saveDB(); }
      let msg = sold.length ? `kamu menjual *${sold.length}* item seharga *${total}* yen.` : "";
      if (locked.length) msg += `${msg ? "\n" : ""}Kartu ${locked.join(", ")} terkunci, buka dulu pakai ,*ba unlock ${locked.join(", ")}*.`;
      if (notFound.length) msg += `${msg ? "\n" : ""}Kartu dengan id *${notFound.join(", ")}* gak ada dalam *inventaris* kamu.`;
      return reply(msg);
    }

    if (cmd === "wipe") {
      const tiers = args.slice(1).join(" ").split(/[\s,]+/).map(s => parseInt(s, 10)).filter(n => n >= 1 && n <= 3);
      if (!tiers.length) return reply("Masukkan *tier* kartu yg mau di jual *(1 - 3)*.");
      const toSell = inv.filter(c => tiers.includes(c.bint) && !c.locked);
      if (!toSell.length) return reply(`Tidak ada kartu *B${tiers.join(", b")}* yang terjual *(terkunci/tidak ada)*.`);
      const total = toSell.reduce((s, c) => s + c.harga, 0);
      db[userID] = inv.filter(c => !(tiers.includes(c.bint) && !c.locked));
      setUser(userID, "yen", getYen() + total);
      saveDB();
      return reply(`kamu menjual *${toSell.length} item* seharga *${total} yen*.`);
    }

    if (cmd === "lock" || cmd === "unlock") {
      const ids = args.slice(1).join(" ").split(/[\s,]+/).filter(Boolean);
      if (!ids.length) return reply(`Mau ${cmd} id berapa, contoh ,*ba ${cmd} 01, 02*.`);
      const isLock = cmd === "lock", done = [], fail = [];
      for (const id of ids) {
        const idx = inv.findIndex(c => String(c.id).toLowerCase() === id.toLowerCase() && Boolean(c.locked) !== isLock);
        if (idx !== -1) { inv[idx].locked = isLock; done.push(id); } else fail.push(id);
      }
      if (done.length) saveDB();
      let msg = done.length ? `kamu ${isLock ? "mengunci" : "membuka kunci"} *${done.length} item (${done.join(", ")})*.` : "";
      if (fail.length) msg += `${msg ? "\n" : ""}Kartu *${fail.join(", ")}* ${isLock ? "sudah terkunci" : "tidak terkunci"} atau gak ada.`;
      return reply(msg);
    }

    return reply(`*BLUE ARCHIVE*\n\nHarga pull: ${CONFIG.hargaPull} yen\nBulk (maks 10): ${CONFIG.hargaPull} yen x jumlah\nHarga jual: *B1* 10 yen, *B2* 20 yen, *B3* 40 yen\n\nPerintah:\n,ba pull - Tarik 1 kartu\n,ba bulk [1-10] - Tarik banyak kartu, cuma text\n,ba inv [page] - Lihat inventaris\n,ba show <id> - Pamer kartu\n,ba sell <id>, <id> - Jual kartu\n,ba wipe <tier> - Jual semua kartu di tier itu\n,ba lock <id>, <id> - Kunci kartu agar tidak ke jual\n,ba unlock <id>, <id> - Buka kunci kartu biar bisa jual`);
  }
};