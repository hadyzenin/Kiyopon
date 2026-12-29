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
const DATA_PATH = path.join(BASE_DIR, "arkn.json");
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
const KARTU_URL = "https://raw.githubusercontent.com/MaskStarmoon/BOT-DATA-GACHA/refs/heads/main/gacha/arkn-all-data.json";
let KARTU = [];
let KARTU_TIME = 0;

function normalizeCard(c, i) {
  const b = Math.min(6, Math.max(1, parseInt(c.b, 10) || 1));
  const nama = String(c.nama || "???").replace(/\s+[a-zA-Z]\d+$/, "").trim() || "???";
  return {
    nama,
    id: String(c.id ?? i + 1),
    card: c.card,
    profil: c.profil || c.card,
    b,
    harga: Number(c.harga) || 0,
    dropRate: Number(c.dropRate) || 0,
  };
}

async function loadKARTU() {
  if (KARTU.length && Date.now() - KARTU_TIME < 10 * 60 * 1000) return KARTU;
  try {
    const res = await axios.get(KARTU_URL, { timeout: 10000 });
    const data = res.data;
    const arr = Array.isArray(data) ? data : (data.cards || data.data || []);
    if (arr.length) {
      KARTU = arr.map(normalizeCard).filter(c => c.card);
      const TIER_FACTOR = { 6: 0.05, 5: 0.1, 4: 0.15, 3: 0.7, 2: 3, 1: 1.5 };
      for (const c of KARTU) c._w = c.dropRate * TIER_FACTOR[c.b];
      KARTU_TIME = Date.now();
    }
    return KARTU;
  } catch (e) {
    return KARTU;
  }
}

function tierColor(b) {
  if (b >= 6) return "#A855F7";
  if (b === 5) return "#FF3B30";
  if (b === 4) return "#FFC93C";
  if (b === 3) return "#2AA5E0";
  return "#C0C0C0";
}

function softColor(hex, mix = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const c = (v) => Math.round(v + (255 - v) * mix);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

function weightedRandom(arr) {
  let totalWeight = 0;
  for (const item of arr) totalWeight += item._w ?? item.dropRate;
  const randomValue = Math.random() * totalWeight;
  let currentWeight = 0;
  for (const item of arr) {
    currentWeight += item._w ?? item.dropRate;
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

function fmtNum(n) {
  const v = Math.round((Number(n) || 0) * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

module.exports = {
  hady: {
    nama: "arkn",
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
    let nblData = {};
    try {
      const fileData = fs.readFileSync(DATA_PATH, "utf8");
      if (fileData.trim().length > 0) nblData = JSON.parse(fileData);
    } catch {}
    if (!nblData[userID]) nblData[userID] = [];
    nblData[userID] = nblData[userID].map(c => ({ ...c, b: c.b ?? c.bint ?? 1, nama: String(c.nama || "???").replace(/\s+[a-zA-Z]\d+$/, "").trim() || "???" }));
    const save = () => { try { fs.mkdirSync(BASE_DIR, { recursive: true }); fs.writeFileSync(DATA_PATH, JSON.stringify(nblData), "utf8"); } catch {} };
    const cmd = (args[0] || "").toLowerCase();
    const reply = (msg) => api.sendMessage(msg, event.threadID, event.messageID);

    const pullCard = () => weightedRandom(KARTU);

    const INFO_TEXT = `*ARKNIGHTS*

Harga pull: 15 yen
Bulk (maks 10): 15 yen x jumlah
Harga jual: sesuai harga tiap kartu

Perintah:
,arkn pull - Tarik 1 kartu
,arkn bulk [1-10] - Tarik banyak kartu, cuma text
,arkn inv [page] - Lihat inventaris
,arkn show <id> - Pamer kartu
,arkn sell <id>, <id> - Jual kartu
,arkn wipe <tier> - Jual semua kartu di tier itu 
,arkn lock <id>, <id> - Kunci kartu agar tidak ke jual
,arkn unlock <id>, <id> - Buka kunci kartu biar bisa jual`;

    function getFocus(img) {
      try {
        const S = 60;
        const c = createCanvas(S, S);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, S, S);
        const d = g.getImageData(0, 0, S, S).data;
        const px = (x, y) => { const i = (y * S + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
        const corners = [px(2, 2), px(S - 3, 2), px(2, S - 3), px(S - 3, S - 3)];
        const bg = [0, 1, 2].map(k => corners.reduce((s, p) => s + p[k], 0) / 4);
        let sx = 0, sy = 0, sw = 0, swy = 0, top = 0;
        for (let y = 0; y < S; y++) {
          let rowHit = 0;
          for (let x = 0; x < S; x++) {
            const p = px(x, y);
            const diff = Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]);
            if (diff > 90) {
              rowHit++;
              sx += x * diff; sw += diff;
              if (y < S * 0.65) { sy += y * diff; swy += diff; }
            }
          }
          if (!top && rowHit > S * 0.04) top = y / S;
        }
        if (!sw) return { fx: 0.5, fy: 0.35, top: 0.1 };
        const fy = swy ? sy / swy / S : 0.35;
        return { fx: sx / sw / S, fy: Math.min(0.45, Math.max(0.18, fy)), top: top || 0.1 };
      } catch { return { fx: 0.5, fy: 0.35, top: 0.1 }; }
    }

    async function makeCardCanvas(cardData, ownerName, mode) {
      const img = await loadImage(await fetchCardBuffer(cardData.card));
      let logoImg = null;
      try { logoImg = await loadImage(await fetchCardBuffer("https://pomf2.lain.la/f/b5dsjj68.png")); } catch {}

      const W = 1080, H = 1350;
      const raw = tierColor(cardData.b);
      const n = parseInt(raw.slice(1), 16);
      const mixDark = (v, d) => Math.round(v * 0.42 + d * 0.58);
      const color = `rgb(${mixDark((n >> 16) & 255, 22)},${mixDark((n >> 8) & 255, 25)},${mixDark(n & 255, 34)})`;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      const FONT = `"Nunito", "Arial Rounded MT Bold", sans-serif`;
      const TITLE = `Georgia, "Times New Roman", serif`;
      ctx.textBaseline = "middle";

      ctx.fillStyle = "#0D0F14";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(W * 0.42, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * 0.62, H);
      ctx.closePath(); ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 26;
      for (let i = -6; i < 22; i++) {
        ctx.beginPath();
        ctx.moveTo(W * 0.35 + i * 90, H + 40);
        ctx.lineTo(W * 0.35 + i * 90 + 420, -40);
        ctx.stroke();
      }
      const glow = ctx.createRadialGradient(W * 0.72, H * 0.34, 60, W * 0.72, H * 0.34, 560);
      glow.addColorStop(0, "rgba(255,255,255,0.14)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      const ps = (H * 1.02) / img.height;
      const dw = img.width * ps, dh = img.height * ps;
      const { fx } = getFocus(img);
      let dx = W / 2 - dw * fx;
      dx = Math.min(W - dw * 0.35, Math.max(-dw * 0.35, dx));
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 34;
      ctx.shadowOffsetX = -14;
      ctx.drawImage(img, dx, H - dh, dw, dh);
      ctx.restore();

      const shade = ctx.createLinearGradient(0, H * 0.62, 0, H);
      shade.addColorStop(0, "rgba(6,7,10,0)");
      shade.addColorStop(0.55, "rgba(6,7,10,0.55)");
      shade.addColorStop(1, "rgba(6,7,10,0.96)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, H * 0.62, W, H * 0.38);

      ctx.textAlign = "left";
      if (logoImg) {
        const scale = Math.min(360 / logoImg.width, 100 / logoImg.height);
        ctx.drawImage(logoImg, 48, 42, logoImg.width * scale, logoImg.height * scale);
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `400 56px Georgia, serif`;
        ctx.fillText("ARKNIGHTS", 48, 88);
      }

      const nama = String(cardData.nama || "???").trim().split(/\s+/)[0];

      let ns = 64;
      ctx.font = `400 ${ns}px ${TITLE}`;
      while (ctx.measureText(nama).width > W - 110 && ns > 32) {
        ns -= 4;
        ctx.font = `400 ${ns}px ${TITLE}`;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(nama, 48, H - 282);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `38px sans-serif`;
      let starX = 50;
      for (let i = 0; i < cardData.b; i++) {
        ctx.fillText("★", starX, H - 232);
        starX += 46;
      }

      ctx.fillStyle = raw;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(50, H - 192, W - 100, 3);
      ctx.globalAlpha = 1;

      let owner = String(ownerName || "User");
      if (owner.length > 14) owner = owner.slice(0, 13) + "…";

      const cols = [
        ["IDENTIFIER", String(cardData.id)],
        ["YEN WORTH", `¥${Number(cardData.harga || 0).toFixed(2)}`],
        ["AUTHORIZED BY", owner],
      ];
      cols.forEach(([label, value], i) => {
        const cx = 50 + i * 330;
        ctx.fillStyle = "#8A93A8";
        ctx.font = `800 19px ${FONT}`;
        ctx.fillText(label, cx, H - 138);
        ctx.fillStyle = "#FFFFFF";
        let vs = 36;
        ctx.font = `400 ${vs}px ${TITLE}`;
        while (ctx.measureText(value).width > 310 && vs > 18) {
          vs -= 2;
          ctx.font = `400 ${vs}px ${TITLE}`;
        }
        ctx.fillText(value, cx, H - 94);
      });

      ctx.fillStyle = "#9AA3B8";
      ctx.font = `800 19px ${FONT}`;
      ctx.fillText("N E B U L A   D Y N A M I C S", 50, H - 42);

      return { buffer: canvas.toBuffer("image/jpeg", { quality: 0.85 }), ext: "jpg" };
    }

    async function makeInvCanvas(cards, ownerName, page, totalPages) {
      const W = 1200;
      const HEADER_H = 105;
      const COLS = 4, ROWS = 2;
      const GAP = 16;
      const PAD_X = 21;
      const CELL_W = (W - PAD_X * 2 - GAP * (COLS - 1)) / COLS;
      const CELL_H = Math.round(CELL_W * 1.62);
      const H = HEADER_H + 16 + (CELL_H + GAP) * ROWS + 16;

      const map = new Map();
      for (const c of cards) {
        if (!map.has(c.id)) map.set(c.id, { ...c, _count: 1, _locked: c.locked ? 1 : 0 });
        else { const g = map.get(c.id); g._count++; if (c.locked) g._locked++; }
      }
      const grouped = [...map.values()];
      const sorted = grouped.sort((a, b) =>
        (b.b || 0) - (a.b || 0) ||
        (b._locked > 0) - (a._locked > 0) ||
        String(a.id).localeCompare(String(b.id))
      );
      const pageCards = sorted.slice((page - 1) * 8, page * 8);
      const totalWorth = cards.reduce((s, c) => s + (Number(c.harga) || 0), 0);

      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      const FONT = `"Nunito", "Arial Rounded MT Bold", sans-serif`;
      const TITLE = `Georgia, "Times New Roman", serif`;
      ctx.textBaseline = "middle";

      const muted = (hex) => {
        const n = parseInt(hex.slice(1), 16);
        const m = (v, d) => Math.round(v * 0.42 + d * 0.58);
        return `rgb(${m((n >> 16) & 255, 22)},${m((n >> 8) & 255, 25)},${m(n & 255, 34)})`;
      };
      const fitFont = (text, weight, size, maxW, family) => {
        let s = size;
        ctx.font = `${weight} ${s}px ${family}`;
        while (ctx.measureText(text).width > maxW && s > 8) {
          s -= 1;
          ctx.font = `${weight} ${s}px ${family}`;
        }
        return s;
      };

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#2A2F3D");
      bgGrad.addColorStop(1, "#1C202B");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, HEADER_H); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = HEADER_H; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      ctx.textAlign = "left";
      let logoImg = null;
      try { logoImg = await loadImage(await fetchCardBuffer("https://pomf2.lain.la/f/b5dsjj68.png")); } catch {}
      if (logoImg) {
        const scale = Math.min(255 / logoImg.width, 79 / logoImg.height);
        ctx.drawImage(logoImg, PAD_X, (HEADER_H - logoImg.height * scale) / 2, logoImg.width * scale, logoImg.height * scale);
        logoImg = null;
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `400 39px ${TITLE}`;
        ctx.fillText("ARKNIGHTS", PAD_X, HEADER_H / 2);
      }

      let owner = String(ownerName || "User");
      if (owner.length > 16) owner = owner.slice(0, 15) + "…";
      ctx.fillStyle = "#9AA3B8";
      ctx.font = `800 11px ${FONT}`;
      ctx.fillText("A U T H O R I Z E D   B Y", 322, 39);
      ctx.fillStyle = "#FFFFFF";
      fitFont(owner, 400, 24, 315, TITLE);
      ctx.fillText(owner, 322, 68);

      ctx.textAlign = "right";
      ctx.fillStyle = "#9AA3B8";
      ctx.font = `800 11px ${FONT}`;
      ctx.fillText("T O T A L   W O R T H", 998, 39);
      ctx.fillStyle = "#FFFFFF";
      fitFont("¥ " + fmtNum(totalWorth), 400, 24, 225, TITLE);
      ctx.fillText("¥ " + fmtNum(totalWorth), 998, 68);

      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(1028, 24); ctx.lineTo(1028, HEADER_H - 24); ctx.stroke();

      ctx.fillStyle = "#9AA3B8";
      ctx.font = `800 11px ${FONT}`;
      ctx.fillText("P A G E", W - PAD_X, 39);
      ctx.font = `400 24px ${TITLE}`;
      const pageText = String(page).padStart(2, "0");
      const totalText = String(totalPages).padStart(2, "0");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(totalText, W - PAD_X, 68);
      const totalW = ctx.measureText(totalText).width;
      ctx.fillStyle = "#6B7288";
      ctx.fillText(pageText + " /", W - PAD_X - totalW - 8, 68);
      ctx.textAlign = "left";

      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(0, HEADER_H, W, 8);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(0, HEADER_H - 2, W, 2);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(0, HEADER_H + 3, W, 1);

      if (!pageCards.length) {
        ctx.fillStyle = "#9AA3B8";
        ctx.font = `italic 400 26px ${TITLE}`;
        ctx.textAlign = "center";
        ctx.fillText("Belum ada kartu", W / 2, HEADER_H + 225);
        ctx.textAlign = "left";
        return canvas.toBuffer("image/jpeg", { quality: 0.75 });
      }

      for (let i = 0; i < pageCards.length; i++) {
        const card = pageCards[i];
        let pImg = null;
        try { pImg = await loadImage(await fetchCardBuffer(card.card || card.profil)); } catch {}

        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const x = PAD_X + col * (CELL_W + GAP);
        const y = HEADER_H + 16 + row * (CELL_H + GAP);
        const raw = tierColor(card.b);

        ctx.fillStyle = "#14161D";
        ctx.fillRect(x, y, CELL_W, CELL_H);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, CELL_W, CELL_H);
        ctx.clip();

        ctx.fillStyle = "#14161D";
        ctx.fillRect(x, y, CELL_W, CELL_H);
        ctx.fillStyle = muted(raw);
        ctx.beginPath();
        ctx.moveTo(x + CELL_W * 0.38, y);
        ctx.lineTo(x + CELL_W, y);
        ctx.lineTo(x + CELL_W, y + CELL_H);
        ctx.lineTo(x + CELL_W * 0.62, y + CELL_H);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.18)";
        ctx.lineWidth = 10;
        for (let s = -3; s < 10; s++) {
          ctx.beginPath();
          ctx.moveTo(x + s * 39, y + CELL_H + 15);
          ctx.lineTo(x + s * 39 + 165, y - 15);
          ctx.stroke();
        }

        if (pImg) {
          const ps = (CELL_H * 1.02) / pImg.height;
          const dw = pImg.width * ps, dh = pImg.height * ps;
          const { fx } = getFocus(pImg);
          let dx = x + CELL_W / 2 - dw * fx;
          dx = Math.min(x + CELL_W - dw * 0.35, Math.max(x - dw * 0.35, dx));
          ctx.drawImage(pImg, dx, y + CELL_H - dh, dw, dh);
        }
        pImg = null;

        const fade = ctx.createLinearGradient(x, y + CELL_H * 0.58, x, y + CELL_H);
        fade.addColorStop(0, "rgba(6,7,10,0)");
        fade.addColorStop(0.55, "rgba(6,7,10,0.6)");
        fade.addColorStop(1, "rgba(6,7,10,0.97)");
        ctx.fillStyle = fade;
        ctx.fillRect(x, y + CELL_H * 0.58, CELL_W, CELL_H * 0.42);
        ctx.restore();

        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, CELL_W, CELL_H);

        const badge = `${card._count} ×`;
        ctx.font = `800 13px ${FONT}`;
        const bw = ctx.measureText(badge).width + 16 + (card._locked > 0 ? 22 : 0);
        ctx.fillStyle = "rgba(6,7,10,0.78)";
        ctx.fillRect(x, y, bw, 24);
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.fillText(badge, x + 8, y + 13);
        if (card._locked > 0) {
          const lx = x + bw - 13, ly = y + 13;
          ctx.strokeStyle = "#FFC93C";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx, ly - 3, 4, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = "#FFC93C";
          ctx.fillRect(lx - 5, ly - 3, 10, 8);
        }

        const nama = String(card.nama || "???").trim().split(/\s+/)[0];
        ctx.fillStyle = "#FFFFFF";
        fitFont(nama, 400, 26, CELL_W - 24, TITLE);
        ctx.fillText(nama, x + 12, y + CELL_H - 78);

        ctx.font = `17px sans-serif`;
        let starX = x + 12;
        for (let s = 0; s < (card.b || 0); s++) {
          ctx.fillText("★", starX, y + CELL_H - 54);
          starX += 20;
        }

        ctx.fillStyle = raw;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(x + 12, y + CELL_H - 38, CELL_W - 24, 2);
        ctx.globalAlpha = 1;

        ctx.fillStyle = "#FFFFFF";
        fitFont(String(card.id), 400, 19, CELL_W * 0.5, TITLE);
        ctx.fillText(String(card.id), x + 12, y + CELL_H - 18);

        ctx.textAlign = "right";
        fitFont(`¥ ${fmtNum(card.harga)}`, 400, 19, CELL_W * 0.45, TITLE);
        ctx.fillText(`¥ ${fmtNum(card.harga)}`, x + CELL_W - 12, y + CELL_H - 18);
        ctx.textAlign = "left";
      }

      return canvas.toBuffer("image/jpeg", { quality: 0.75 });
    }

    async function sendImageBuffer(buf, caption = "", ext = "jpg") {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      const tmpPath = path.join(CACHE_DIR, `arkn_${userID}_${Date.now()}.${ext}`);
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
      const hasil = pullCard();
      nblData[userID].push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, b: hasil.b, harga: hasil.harga, locked: false });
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
        const hasil = pullCard();
        nblData[userID].push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, b: hasil.b, harga: hasil.harga, locked: false });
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
        const nama = String(h.nama || "???").trim().split(/\s+/)[0];
        const dupe = h._count > 1 ? ` ${h._count}×` : "";
        return `*${h.id}* ${nama}${dupe} (★${h.b})`;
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
      if (!raw.trim()) return reply("Masukkan id yang mau di jual, contoh ,*arkn sell 01, 02*.");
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
        let msg = `kamu menjual *${soldItems.length}* item seharga *${fmtNum(totalYen)}* yen.`;
        if (lockedItems.length) msg += `\nKartu ${lockedItems.join(", ")} terkunci, buka dulu pakai ,*arkn unlock ${lockedItems.join(", ")}*.`;
        if (notFoundItems.length) msg += `\nKartu dengan id *${notFoundItems.join(", ")}* gak ada dalam *inventaris* kamu.`;
        return reply(msg);
      }
      if (lockedItems.length) return reply(`Kartu ${lockedItems.join(", ")} terkunci, buka dulu pakai ,*arkn unlock ${lockedItems.join(", ")}*.`);
      return reply(`Kartu dengan id *${notFoundItems.join(", ")}* gak ada dalam *inventaris* kamu.`);
    }

    if (cmd === "wipe") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply("Masukkan *tier* kartu yg mau di jual *(1 - 6)*.");
      const tiers = raw.split(/[\s,]+/).map(s => parseInt(s, 10)).filter(n => n >= 1 && n <= 6);
      const toSell = nblData[userID].filter(item => tiers.includes(item.b) && !item.locked);
      if (!toSell.length) return reply(`Tidak ada kartu *B${tiers.join(", b")}* yang terjual *(terkunci/tidak ada)*.`);
      const totalYen = toSell.reduce((sum, i) => sum + i.harga, 0);
      const count = toSell.length;
      nblData[userID] = nblData[userID].filter(item => !(tiers.includes(item.b) && !item.locked));
      setYen(getYen() + totalYen);
      save();
      return reply(`kamu menjual *${count} item* seharga *${fmtNum(totalYen)} yen*.`);
    }

    if (cmd === "lock" || cmd === "unlock") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply(`Mau ${cmd} id berapa, contoh ,*arkn ${cmd} 01, 02*.`);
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
