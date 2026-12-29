const path = require("node:path");
const fs = require("node:fs");
const axios = require("axios");
const https = require("node:https");
const http = require("node:http");
const { createCanvas, loadImage, registerFont } = require("canvas");

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
const DATA_PATH = path.join(BASE_DIR, "ba.json");
fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });

try {
  const fontPath = path.join(ASSETS_DIR, "Nunito-ExtraBold.ttf");
  if (fs.existsSync(fontPath)) registerFont(fontPath, { family: "Nunito" });
} catch {}
try {
  const fredokaPath = path.join(ASSETS_DIR, "Fredoka-Bold.ttf");
  if (fs.existsSync(fredokaPath)) registerFont(fredokaPath, { family: "Fredoka" });
} catch {}

const CONFIG = { hargaPull: 15 };
const KARTU_URL = "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/ba.json";
let KARTU = [];
let KARTU_TIME = 0;

async function loadKARTU() {
  if (KARTU.length && Date.now() - KARTU_TIME < 10 * 60 * 1000) return KARTU;
  try {
    const res = await axios.get(KARTU_URL, { timeout: 10000 });
    const data = res.data;
    const arr = Array.isArray(data) ? data : (data.cards || data.data || []);
    if (arr.length) {
      KARTU = arr;
      KARTU_TIME = Date.now();
    }
    return KARTU;
  } catch (e) {
    return KARTU;
  }
}

function tierColor(bint) {
  if (bint >= 3) return "#FF3B30";
  if (bint === 2) return "#FFC93C";
  return "#2AA5E0";
}

function weightedRandom(arr) {
  let totalWeight = 0;
  for (const item of arr) totalWeight += item.dropRate;
  const randomValue = Math.random() * totalWeight;
  let currentWeight = 0;
  for (const item of arr) {
    currentWeight += item.dropRate;
    if (randomValue < currentWeight) return item;
  }
  return arr[arr.length - 1];
}

const httpAgent = new http.Agent({ keepAlive: false });
const httpsAgent = new https.Agent({ keepAlive: false });

async function fetchCardBuffer(url) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        httpAgent,
        httpsAgent,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*",
          "Referer": "https://pomf2.lain.la/",
        },
        proxy: false,
        maxRedirects: 5,
      });
      if (!res.data || res.data.length < 100) throw new Error("Gambar kosong");
      return Buffer.from(res.data);
    } catch (e) {
      lastErr = e;
      if (attempt < 3) await new Promise(r => setTimeout(r, 800 * attempt));
    }
  }
  throw lastErr || new Error("Gagal download gambar");
}

const LOGO_URL = "https://pomf2.lain.la/f/9vbolila.png";
let logoCache = null;

async function getLogoImage() {
  if (logoCache) return logoCache;
  try {
    const buf = await fetchCardBuffer(LOGO_URL);
    const img = await loadImage(buf);
    const scale = Math.min(1, 400 / img.width);
    const lw = Math.round(img.width * scale);
    const lh = Math.round(img.height * scale);
    const c = createCanvas(lw, lh);
    const x = c.getContext("2d");
    x.drawImage(img, 0, 0, lw, lh);
    const data = x.getImageData(0, 0, lw, lh);
    for (let i = 0; i < data.data.length; i += 4) {
      const r = data.data[i], g = data.data[i + 1], b = data.data[i + 2];
      if (r < 25 && g < 25 && b < 25) { data.data[i + 3] = 0; continue; }
      if (Math.abs(r - g) < 20 && Math.abs(g - b) < 20 && r < 140) {
        data.data[i] = 255; data.data[i + 1] = 255; data.data[i + 2] = 255;
      }
    }
    x.putImageData(data, 0, 0);
    logoCache = c;
    return c;
  } catch (e) {
    return null;
  }
}

module.exports = {
  hady: {
    nama: "ba",
    penulis: "Hady Zen",
    kuldown: 5,
    peran: 0,
    tutor: "<pull/bulk/inv/sell/wipe/lock/unlock/show>",
    kategori: "gacha",
    harga: 15
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const userID = event.senderID;
    await loadKARTU();
    if (!KARTU.length) return api.sendMessage("Data kartu gagal dimuat, coba lagi bentar.", event.threadID, event.messageID);

    const getYen = () => {
      const d = typeof getData === "function" ? getData(userID) : null;
      return Number(d?.yen ?? d?.money ?? 0) || 0;
    };
    const setYen = (nilai) => {
      if (typeof setUser === "function") return setUser(userID, "yen", nilai);
    };
    const getName = () => {
      const d = typeof getData === "function" ? getData(userID) : null;
      return d?.name || d?.nama || "User";
    };
    const userName = getName();
    const nblDataPath = DATA_PATH;
    let nblData = {};
    try {
      const fileData = fs.readFileSync(nblDataPath, "utf8");
      if (fileData.trim().length > 0) nblData = JSON.parse(fileData);
    } catch {}
    if (!nblData[userID]) nblData[userID] = [];
    const save = () => { try { fs.mkdirSync(BASE_DIR, { recursive: true }); fs.writeFileSync(nblDataPath, JSON.stringify(nblData), "utf8"); } catch {} };
    const cmd = (args[0] || "").toLowerCase();
    const reply = (msg) => api.sendMessage(msg, event.threadID, event.messageID);

    const INFO_TEXT = `*BLUE ARCHIVE*

Harga pull: 15 yen
Bulk (maks 10): 15 yen x jumlah
Harga jual: *B1* 10 yen, *B2* 20 yen, *B3* 40 yen

Perintah:
,ba pull - Tarik 1 kartu
,ba bulk [1-5] - Tarik banyak kartu, cuma text
,ba inv [page] - Lihat inventaris
,ba show <id> - Pamer kartu
,ba sell <id>, <id> - Jual kartu
,ba wipe <tier> - Jual semua kartu di tier itu 
,ba lock <id>, <id> - Kunci kartu agar tidak ke jual
,ba unlock <id>, <id> - Buka kunci kartu biar bisa jual`;

    async function makeCardCanvas(cardData, ownerName, mode) {
      const img = await loadImage(await fetchCardBuffer(cardData.card));
      const profilImg = await loadImage(await fetchCardBuffer(cardData.profil || cardData.card));
      const TARGET_W = 1440;
      const ratio = TARGET_W / img.width;
      const W = TARGET_W;
      const H = Math.round(img.height * ratio);
      const isTier = mode === "tier";
      const TIER = isTier ? tierColor(cardData.bint) : "#00C8FF";
      const STAR_COLOR = isTier ? tierColor(cardData.bint) : "#FFC93C";
      const ID_COLOR = isTier ? tierColor(cardData.bint) : "#7ED6FF";
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, W, H);
      if (isTier) {
        ctx.strokeStyle = TIER;
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, W, H);
      }
      const logo = await getLogoImage();
      if (logo) {
        const logoW = W * 0.32;
        const logoH = logoW * (logo.height / logo.width);
        ctx.drawImage(logo, W * 0.03, H * 0.025, logoW, logoH);
      }
      const FONT = `"Nunito", "Arial Rounded MT Bold", "Baloo 2", "Quicksand", "Trebuchet MS", sans-serif`;
      const FONT_NAMA = `"Fredoka", "Baloo 2", "Nunito", "Arial Rounded MT Bold", "Quicksand", sans-serif`;
      ctx.textBaseline = "middle";
      let owner = ownerName || "Kiyopon";
      if (owner.length > 18) owner = owner.slice(0, 17) + "…";
      const stripH = H * 0.048;
      const stripY = H - stripH;
      const stripGrad = ctx.createLinearGradient(0, stripY, W, stripY);
      stripGrad.addColorStop(0, "#EAF7FF");
      stripGrad.addColorStop(1, "#CDEFFF");
      ctx.fillStyle = stripGrad;
      ctx.fillRect(0, stripY, W, stripH);
      ctx.fillStyle = isTier ? TIER : "#2AA5E0";
      ctx.fillRect(0, stripY, W, H * 0.004);
      ctx.fillStyle = "#1B3A5A";
      ctx.font = `900 ${Math.round(H * 0.018)}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(`PEMILIK ${owner.toUpperCase()}`, W * 0.03, stripY + stripH / 2);
      ctx.textAlign = "right";
      ctx.fillText(`HARGA ${cardData.harga} YEN`, W - (W * 0.03), stripY + stripH / 2);
      ctx.textAlign = "left";
      const boxW = W * 0.58;
      const boxH = H * 0.125;
      const boxX = W - boxW - (W * 0.03);
      const boxY = stripY - boxH - (H * 0.02);
      const boxGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY);
      boxGrad.addColorStop(0, "rgba(15, 30, 55, 0.82)");
      boxGrad.addColorStop(1, "rgba(15, 30, 55, 0.95)");
      ctx.fillStyle = boxGrad;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, H * 0.012);
      ctx.fill();
      if (isTier) {
        ctx.strokeStyle = TIER;
        ctx.lineWidth = Math.max(2, H * 0.002);
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, H * 0.012);
        ctx.stroke();
      }
      ctx.fillStyle = isTier ? TIER : "#00C8FF";
      ctx.fillRect(boxX, boxY + boxH - (H * 0.004), boxW, H * 0.004);
      const thumb = boxH * 0.82;
      const thumbX = boxX + boxW - thumb - (boxH * 0.09);
      const thumbY = boxY + (boxH - thumb) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(thumbX, thumbY, thumb, thumb, H * 0.008);
      ctx.clip();
      const ps = Math.max(thumb / profilImg.width, thumb / profilImg.height);
      ctx.drawImage(profilImg, thumbX - ((profilImg.width * ps - thumb) / 2), thumbY - ((profilImg.height * ps - thumb) / 2), profilImg.width * ps, profilImg.height * ps);
      ctx.restore();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(2, H * 0.002);
      ctx.beginPath();
      ctx.roundRect(thumbX, thumbY, thumb, thumb, H * 0.008);
      ctx.stroke();
      const textX = boxX + (W * 0.035);
      const textMaxW = thumbX - textX - (W * 0.02);
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${Math.round(H * 0.038)}px ${FONT_NAMA}`;
      ctx.textAlign = "left";
      let namaSize = H * 0.038;
      while (ctx.measureText(cardData.nama).width > textMaxW && namaSize > H * 0.024) {
        namaSize -= 1;
        ctx.font = `900 ${Math.round(namaSize)}px ${FONT_NAMA}`;
      }
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillText(cardData.nama, textX, boxY + boxH * 0.32);
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = ID_COLOR;
      ctx.font = `800 ${Math.round(H * 0.020)}px ${FONT}`;
      ctx.fillText(`ID ${cardData.id}`, textX, boxY + boxH * 0.60);
      const starSize = H * 0.026;
      for (let i = 0; i < cardData.bint; i++) {
        ctx.font = `${Math.round(starSize)}px sans-serif`;
        ctx.fillStyle = STAR_COLOR;
        ctx.fillText("★", textX + (i * starSize * 1.15), boxY + boxH * 0.83);
      }
      return { buffer: canvas.toBuffer("image/jpeg", { quality: 0.6 }), ext: "jpg" };
    }

    async function makeInvCanvas(cards, ownerName, page, totalPages) {
      const W = 1200;
      const HEADER_H = 120;
      const COLS = 4, ROWS = 2;
      const GAP = 15;
      const PAD_X = 21;
      const CELL_W = (W - PAD_X * 2 - GAP * (COLS - 1)) / COLS;
      const CELL_H = 300;
      const H = HEADER_H + (CELL_H + GAP) * ROWS + 21;
      const map = new Map();
      for (const c of cards) {
        if (!map.has(c.id)) map.set(c.id, { ...c, _count: 1, _locked: c.locked ? 1 : 0 });
        else { const g = map.get(c.id); g._count++; if (c.locked) g._locked++; }
      }
      const grouped = [...map.values()];
      const sorted = grouped.sort((a, b) =>
        (b.bint || 0) - (a.bint || 0) ||
        (b._locked > 0) - (a._locked > 0) ||
        String(a.id).localeCompare(String(b.id))
      );
      const pageCards = sorted.slice((page - 1) * 8, page * 8);
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0F1E37");
      bg.addColorStop(1, "#16294A");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const FONT = `"Nunito", "Arial Rounded MT Bold", "Baloo 2", "Quicksand", "Trebuchet MS", sans-serif`;
      ctx.textBaseline = "middle";
      const logo = await getLogoImage();
      if (logo) {
        const logoH = 64;
        const logoW = logoH * (logo.width / logo.height);
        ctx.drawImage(logo, PAD_X, 16, logoW, logoH);
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 41px ${FONT}`;
        ctx.textAlign = "left";
        ctx.fillText("BLUE ARCHIVE", PAD_X, 44);
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 21px ${FONT}`;
      ctx.textAlign = "right";
      ctx.fillText(`HALAMAN ${page}/${totalPages}`, W - PAD_X, 44);
      ctx.fillStyle = "#7ED6FF";
      ctx.font = `900 20px ${FONT}`;
      ctx.fillText(`PEMILIK ${String(ownerName || "User").toUpperCase()}`, W - PAD_X, 78);
      ctx.textAlign = "left";
      ctx.fillStyle = "#2AA5E0";
      ctx.fillRect(PAD_X, 105, W - PAD_X * 2, 3);
      if (!pageCards.length) {
        ctx.fillStyle = "#A0B4D2";
        ctx.font = `italic 700 26px "Fredoka", "Baloo 2", "Nunito", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("Belum ada kartu", W / 2, HEADER_H + 210);
        ctx.textAlign = "left";
        return canvas.toBuffer("image/jpeg", { quality: 0.6 });
      }
      for (let i = 0; i < pageCards.length; i++) {
        const card = pageCards[i];
        let pImg = null;
        try { pImg = await loadImage(await fetchCardBuffer(card.profil || card.card)); } catch {}
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const x = PAD_X + col * (CELL_W + GAP);
        const y = HEADER_H + row * (CELL_H + GAP);
        const color = tierColor(card.bint);
        ctx.fillStyle = "#1E3358";
        ctx.beginPath();
        ctx.roundRect(x, y, CELL_W, CELL_H, 16);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, CELL_W, CELL_H, 16);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, CELL_W, 8, [16, 16, 0, 0]);
        ctx.fill();
        const thumbW = CELL_W - 28;
        const thumbH = 168;
        const thumbX = x + 14;
        const thumbY = y + 18;
        if (pImg) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(thumbX, thumbY, thumbW, thumbH, 12);
          ctx.clip();
          const ps = Math.max(thumbW / pImg.width, thumbH / pImg.height);
          ctx.drawImage(pImg, thumbX - ((pImg.width * ps - thumbW) / 2), thumbY - ((pImg.height * ps - thumbH) / 2), pImg.width * ps, pImg.height * ps);
          ctx.restore();
        }
        pImg = null;
        if (card._locked > 0) {
          const cx = thumbX + 22, cy = thumbY + 22, r = 18;
          ctx.fillStyle = "#E84118";
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy - 2, 5, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(cx - 6, cy - 1, 12, 10, 2);
          ctx.fill();
        }
        if (card._count > 1) {
          const badge = `${card._count}×`;
          ctx.font = `900 22px ${FONT}`;
          const bw = ctx.measureText(badge).width + 24;
          const bh = 32;
          const bx = thumbX + thumbW - bw - 8;
          const by = thumbY + 8;
          ctx.fillStyle = "rgba(0,0,0,0.75)";
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, bh / 2);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.textAlign = "center";
          ctx.fillText(badge, bx + bw / 2, by + bh / 2 + 1);
          ctx.textAlign = "left";
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 28px ${FONT}`;
        ctx.textAlign = "left";
        let nama = card.nama || "???";
        let namaSize = 28;
        while (ctx.measureText(nama).width > thumbW && namaSize > 20) {
          namaSize -= 1;
          ctx.font = `900 ${namaSize}px ${FONT}`;
        }
        ctx.fillText(nama, thumbX, y + 214);
        ctx.fillStyle = "#8AA3C0";
        ctx.font = `800 20px ${FONT}`;
        ctx.fillText(`ID ${card.id}`, thumbX, y + 242);
        ctx.fillStyle = color;
        ctx.font = `24px sans-serif`;
        let stars = "";
        for (let s = 0; s < (card.bint || 0); s++) stars += "★";
        ctx.fillText(stars, thumbX, y + 268);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 20px ${FONT}`;
        ctx.textAlign = "right";
        ctx.fillText(`${card.harga} YEN`, x + CELL_W - 14, y + 268);
        ctx.textAlign = "left";
      }
      return canvas.toBuffer("image/jpeg", { quality: 0.6 });
    }

    async function sendImageBuffer(buf, caption = "", ext = "jpg") {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      const tmpPath = path.join(CACHE_DIR, `ba_${userID}_${Date.now()}.${ext}`);
      fs.writeFileSync(tmpPath, buf);
      try {
        if (!caption) return await api.sendMessage({ image: { url: tmpPath } }, event.threadID, event.messageID);
        return await api.sendMessage({ image: { url: tmpPath }, caption: caption }, event.threadID, event.messageID);
      } finally {
        setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000);
      }
    }

    async function sendCard(cardData, ownerName, caption = "", mode = "tier") {
      const out = await makeCardCanvas(cardData, ownerName, mode);
      return sendImageBuffer(out.buffer, caption, out.ext);
    }

    if (cmd === "pull") {
      const yen = getYen();
      if (yen < CONFIG.hargaPull) return reply("Kamu butuh *15 yen* buat gacha.");
      setYen(yen - CONFIG.hargaPull);
      setUser(userID, "gacha", getData(event.senderID).gacha + 1);
      const hasil = weightedRandom(KARTU);
      nblData[userID].push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, bint: hasil.bint, harga: hasil.harga, locked: false });
      save();
      return sendCard(hasil, userName, "", "tier");
    }

    if (cmd === "bulk") {
      let jumlah = parseInt(args[1], 10);
      if (isNaN(jumlah) || jumlah < 1) jumlah = 10;
      if (jumlah > 10) jumlah = 10;
      const totalBiaya = CONFIG.hargaPull * jumlah;
      const yen = getYen();
      if (yen < totalBiaya) return reply(`Kamu butuh *${totalBiaya} yen* buat bulk *${jumlah} kartu*.`);
      const sisaYen = yen - totalBiaya;
      setYen(sisaYen);
      setUser(userID, "gacha", getData(event.senderID).gacha + jumlah);
      const hasilList = [];
      for (let i = 0; i < jumlah; i++) {
        const hasil = weightedRandom(KARTU);
        nblData[userID].push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, bint: hasil.bint, harga: hasil.harga, locked: false });
        hasilList.push(hasil);
      }
      save();
      const grouped = [];
      const seen = new Map();
      for (const h of hasilList) {
        if (!seen.has(h.id)) {
          const g = { ...h, _count: 1 };
          seen.set(h.id, g);
          grouped.push(g);
        } else {
          seen.get(h.id)._count++;
        }
      }
      const listText = grouped.map(h => {
        let stars = "";
        for (let s = 0; s < h.bint; s++) stars += "★";
        const dupe = h._count > 1 ? ` ${h._count}×` : "";
        return `*${h.id}* ${h.nama}${dupe} (${stars})`;
      }).join("\n");
      const totalNilai = hasilList.reduce((sum, h) => sum + (Number(h.harga) || 0), 0);
      const selisih = totalNilai - totalBiaya;
      const statusText = selisih >= 0
        ? `Utung: *+${selisih.toLocaleString('id-ID')} yen*`
        : `Rugi: *${selisih.toLocaleString('id-ID')} yen*`;
      return reply(
        `*BULK (${jumlah})*\n\n` +
        `${listText}\n\n` +
        `Biaya: *${totalBiaya.toLocaleString('id-ID')} yen*\n` +
        `${statusText}\n` +
        `Yenmu: *${sisaYen.toLocaleString('id-ID')} yen*`
      );
    }

    if (cmd === "inv") {
      const cards = nblData[userID];
      const uniqueCount = new Set(cards.map(c => c.id)).size;
      const totalPages = Math.max(1, Math.ceil(uniqueCount / 8));
      let page = parseInt(args[1], 10) || 1;
      if (page < 1) page = 1;
      if (page > totalPages) page = totalPages;
      const buf = await makeInvCanvas(cards, userName, page, totalPages);
      return sendImageBuffer(buf, "", "jpg");
    }

    if (cmd === "show") {
      const cardID = args[1];
      if (!cardID) return reply("Masukkan *id kartu* yang mau di pamerkan.");
      const cardData = nblData[userID].find(item => String(item.id).toLowerCase() === String(cardID).toLowerCase());
      if (!cardData) return reply("Kamu gak punya kartu itu, *gacha* dulu sana.");
      return sendCard(cardData, userName, "", "tier");
    }

    if (cmd === "sell" || cmd === "sellc") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply("Masukkan id yang mau di jual, contoh ,*ba sell 01, 02*.");
      const ids = raw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      const soldItems = [], notFoundItems = [], lockedItems = [];
      let yen = getYen();
      for (const cardID of ids) {
        const idx = nblData[userID].findIndex(item => String(item.id).toLowerCase() === String(cardID).toLowerCase() && !item.locked);
        if (idx !== -1) {
          const sold = nblData[userID].splice(idx, 1)[0];
          yen += sold.harga;
          soldItems.push({ nama: sold.nama, harga: sold.harga });
        } else if (nblData[userID].some(item => String(item.id).toLowerCase() === String(cardID).toLowerCase() && item.locked)) {
          lockedItems.push(cardID);
        } else {
          notFoundItems.push(cardID);
        }
      }
      if (soldItems.length) setYen(yen);
      save();
      if (soldItems.length) {
        const totalYen = soldItems.reduce((sum, i) => sum + i.harga, 0);
        let msg = `kamu menjual *${soldItems.length}* item seharga *${totalYen}* yen.`;
        if (lockedItems.length) msg += `\nKartu ${lockedItems.join(", ")} terkunci, buka dulu pakai ,*ba unlock ${lockedItems.join(", ")}*.`;
        if (notFoundItems.length) msg += `\nKartu dengan id *${notFoundItems.join(", ")}* gak ada dalam *inventaris* kamu.`;
        return reply(msg);
      }
      if (lockedItems.length) return reply(`Kartu ${lockedItems.join(", ")} terkunci, buka dulu pakai ,*ba unlock ${lockedItems.join(", ")}*.`);
      return reply(`Kartu dengan id *${notFoundItems.join(", ")}* gak ada dalam *inventaris* kamu.`);
    }

    if (cmd === "wipe") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply("Masukkan *tier* kartu yg mau di jual *(1 - 3)*.");
      const tiers = raw.split(/[\s,]+/).map(s => parseInt(s, 10)).filter(n => !isNaN(n));
      const toSell = nblData[userID].filter(item => tiers.includes(item.bint) && !item.locked);
      if (!toSell.length) return reply(`Tidak ada kartu *B${tiers.join(", b")}* yang terjual *(terkunci/tidak ada)*.`);
      const totalYen = toSell.reduce((sum, i) => sum + i.harga, 0);
      const count = toSell.length;
      nblData[userID] = nblData[userID].filter(item => !(tiers.includes(item.bint) && !item.locked));
      setYen(getYen() + totalYen);
      save();
      return reply(`kamu menjual *${count} item* seharga *${totalYen} yen*.`);
    }

    if (cmd === "lock" || cmd === "unlock") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply(`Mau ${cmd} id berapa, contoh ,*ba ${cmd} 01, 02*.`);
      const ids = raw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      const isLock = cmd === "lock";
      const done = [], fail = [];
      for (const cardID of ids) {
        const idx = nblData[userID].findIndex(item => String(item.id).toLowerCase() === String(cardID).toLowerCase() && Boolean(item.locked) !== isLock);
        if (idx !== -1) {
          nblData[userID][idx].locked = isLock;
          done.push(cardID);
        } else {
          fail.push(cardID);
        }
      }
      save();
      let msg = "";
      if (done.length) msg += isLock ? `kamu mengunci *${done.length} item (${done.join(", ")})*.` : `kamu membuka kunci *${done.length} item (${done.join(", ")})*.`;
      if (fail.length) msg += `${msg ? "\n" : ""}Kartu *${fail.join(", ")}* ${isLock ? "sudah terkunci atau gak ada" : "tidak terkunci atau gak ada"}.`;
      return reply(msg);
    }

    return reply(INFO_TEXT);
  }
};
