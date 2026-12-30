const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const axios = require("axios");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const SAHAM_PATH = path.join(BASE_DIR, "saham.json");
const BA_PATH = path.join(BASE_DIR, "ba.json");
const ARKN_PATH = path.join(BASE_DIR, "arkn.json");
const FISH_PATH = path.join(BASE_DIR, "fish.json");

const DEFAULT_BG = "https://raw.githubusercontent.com/hadyzenin/hady-link/main/media/hady3.jpg";

function loadJson(file) {
  try {
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8") || "{}");
  } catch { return {}; }
}

function mapHargaItem(data) {
  const map = {};
  for (const id in data) {
    const items = Array.isArray(data[id]) ? data[id] : [];
    map[id] = Math.round(items.reduce((s, item) => s + (Number(item?.harga) || 0), 0));
  }
  return map;
}

function mapHargaFish(data) {
  const map = {};
  for (const id in data) {
    const inv = data[id]?.inv || {};
    map[id] = Math.round(Object.values(inv).reduce((s, ikan) => s + (Number(ikan?.totalHarga) || 0), 0));
  }
  return map;
}

function mapHargaSaham(data) {
  const map = {};
  for (const id in data) {
    const pf = data[id] || {};
    map[id] = Math.round(Object.values(pf).reduce((s, hold) => {
      if (!hold) return s;
      if (hold.modal !== undefined) return s + (Number(hold.modal) || 0);
      return s + (Number(hold.amount) || 0) * (Number(hold.avg) || 0);
    }, 0));
  }
  return map;
}

const imgCache = new Map();
async function loadSafe(src) {
  if (!src) return null;
  if (imgCache.has(src)) return imgCache.get(src);
  try {
    const res = await axios.get(src, {
      responseType: "arraybuffer", timeout: 8000,
      maxContentLength: 6 * 1024 * 1024, maxRedirects: 3
    });
    const img = await Canvas.loadImage(Buffer.from(res.data));
    imgCache.set(src, img);
    if (imgCache.size > 4) imgCache.delete(imgCache.keys().next().value);
    return img;
  } catch { return null; }
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

function drawCrown(ctx, cx, cy, s, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.moveTo(-s, s * 0.6);
  ctx.lineTo(-s, -s * 0.5);
  ctx.lineTo(-s * 0.45, s * 0.05);
  ctx.lineTo(0, -s * 0.85);
  ctx.lineTo(s * 0.45, s * 0.05);
  ctx.lineTo(s, -s * 0.5);
  ctx.lineTo(s, s * 0.6);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -s, 0, s * 0.6);
  grad.addColorStop(0, "#ffe873");
  grad.addColorStop(0.55, "#ffd700");
  grad.addColorStop(1, "#f5a623");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#5c3a00";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s, s * 0.6);
  ctx.lineTo(s, s * 0.6);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#b97a00";
  ctx.stroke();
  const jewels = ["#ff3b5c", "#2ee6ff", "#ff3b5c"];
  [-s, 0, s].forEach((px, i) => {
    ctx.beginPath();
    ctx.arc(px, px === 0 ? -s * 0.95 : -s * 0.62, s * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = jewels[i];
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#5c3a00";
    ctx.stroke();
  });
  ctx.restore();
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

let cachedBuffer = null, cachedAt = 0;
const CACHE_MS = 5 * 60 * 1000;

function top5(users, key) {
  const top = [];
  for (const u of users) {
    const v = u[key];
    if (top.length === 5 && v < top[4][key]) continue;
    let i = top.length;
    while (i > 0 && (top[i-1][key] < v || (top[i-1][key] === v && top[i-1].exp < u.exp))) i--;
    top.splice(i, 0, u);
    if (top.length > 5) top.pop();
  }
  return top;
}

module.exports = {
  hady: {
    nama: "top",
    penulis: "Hady Zen",
    kuldown: 180,
    peran: 0,
    tutor: "",
    kategori: "game"
  },

  Ayanokoji: async function ({ api, event, getData }) {
    const { threadID, messageID } = event;

    async function sendBuffer(buffer) {
      const tmpPath = path.join(CACHE_DIR, `top_${Date.now()}.jpg`);
      await fsp.writeFile(tmpPath, buffer);
      try { return await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
      finally { setTimeout(() => fsp.unlink(tmpPath).catch(() => {}), 8000); }
    }

    if (cachedBuffer && Date.now() - cachedAt < CACHE_MS) {
      return sendBuffer(cachedBuffer);
    }

    let buffer;
    try {
      buffer = await enqueueRender(async () => {
        if (cachedBuffer && Date.now() - cachedAt < CACHE_MS) return cachedBuffer;

        let allData;
        try { allData = getData(); } catch { throw new Error("DB"); }

        const baMap = mapHargaItem(loadJson(BA_PATH));
        const arknMap = mapHargaItem(loadJson(ARKN_PATH));
        const fishMap = mapHargaFish(loadJson(FISH_PATH));
        const sahamMap = mapHargaSaham(loadJson(SAHAM_PATH));

        const users = [];
        for (const id in allData) {
          const d = allData[id] || {};
          users.push({
            id,
            yen: Math.round(d.yen || 0),
            aset: (baMap[id] || 0) + (arknMap[id] || 0) + (fishMap[id] || 0) + (sahamMap[id] || 0),
            chat: Math.round(d.chat || d.messageCount || 0),
            level: Math.round(d.level || 0),
            exp: Math.round(d.exp || 0),
            gacha: Math.round(d.gacha || 0),
            cmd: Math.round(d.cmd || 0),
            streak: Math.round(d.streak || 0),
            rein: Math.round(d.rein || 0),
            nama: d.nama || d.name || id,
            bg: d.bg || null
          });
        }

        const kategori = [
          { key: "yen", title: "TOP YEN", icon: "¥", satuan: "Yen", warna: "#ffb020" },
          { key: "aset", title: "TOP ASET", icon: "◈", satuan: "Yen", warna: "#ffd700" },
          { key: "chat", title: "TOP CHAT", icon: "✉", satuan: "chat", warna: "#4da3ff" },
          { key: "level", title: "TOP LEVEL", icon: "★", satuan: "", warna: "#b06bff" },
          { key: "gacha", title: "TOP GACHA", icon: "◆", satuan: "pull", warna: "#ff5c8a" },
          { key: "cmd", title: "TOP PERINTAH", icon: "⌘", satuan: "cmd", warna: "#2ee6a8" },
          { key: "streak", title: "TOP STREAK", icon: "ϟ", satuan: "hari", warna: "#ff7a00" },
          { key: "rein", title: "TOP REINKARNASI", icon: "↻", satuan: "x", warna: "#38d6e6" }
        ];
        for (const kat of kategori) kat.list = top5(users, kat.key);

        const unik = new Map();
        for (const kat of kategori) for (const u of kat.list) unik.set(u.id, u);
        const defaultBgImg = await loadSafe(DEFAULT_BG);
        const daftar = [...unik.values()];
        for (let i = 0; i < daftar.length; i += 3) {
          await Promise.all(daftar.slice(i, i + 3).map(async u => {
            u.bgImg = await loadSafe(u.bg) || defaultBgImg;
          }));
        }

        const W = 1600, margin = 40, gapKolom = 40, SCALE = 1;
        const colW = (W - margin * 2 - gapKolom) / 2;
        const rowH = 78, rowGap = 12, headerH = 56;
        const blockH = headerH + 16 + 5 * rowH + 4 * rowGap + 36;
        const H = margin + 84 + Math.ceil(kategori.length / 2) * blockH + margin;

        const canvas = Canvas.createCanvas(Math.round(W * SCALE), Math.round(H * SCALE));
        const ctx = canvas.getContext("2d");
        ctx.scale(SCALE, SCALE);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "#10263f";
        ctx.fillRect(0, 0, W, H);

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "900 48px Sans";
        ctx.fillStyle = "#ffd75e";
        ctx.fillText("♛", W / 2 - 252, margin + 34);
        ctx.fillStyle = "#ffffff";
        ctx.fillText("LEADERBOARD", W / 2 + 24, margin + 34);
        ctx.fillStyle = "#1e9be0";
        ctx.fillRect(margin, margin + 72, W - margin * 2, 3);

        const medali = ["#ffd700", "#d7d7d7", "#e08a4c"];

        kategori.forEach((kat, ki) => {
          const col = ki % 2, row = Math.floor(ki / 2);
          const sendiri = ki === kategori.length - 1 && kategori.length % 2 === 1;
          const bx = sendiri ? (W - colW) / 2 : margin + col * (colW + gapKolom);
          const by = margin + 84 + row * blockH;

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.font = "900 30px Sans";
          ctx.fillStyle = kat.warna;
          ctx.fillText(`${kat.icon}  ${kat.title}`, bx + 6, by + headerH / 2);
          ctx.globalAlpha = 0.6;
          ctx.fillRect(bx + 6, by + headerH - 6, colW - 12, 3);
          ctx.globalAlpha = 1;

          kat.list.forEach((u, i) => {
            const x = bx, y = by + headerH + 16 + i * (rowH + rowGap), cy = y + rowH / 2;

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x, y, colW, rowH, 16);
            ctx.clip();
            if (u.bgImg) drawCover(ctx, u.bgImg, x, y, colW, rowH);
            ctx.fillStyle = "rgba(4,8,24,0.55)";
            ctx.fillRect(x, y, colW, rowH);
            ctx.restore();

            ctx.beginPath();
            ctx.roundRect(x, y, colW, rowH, 16);
            ctx.lineWidth = i < 3 ? 3 : 2;
            ctx.strokeStyle = i < 3 ? medali[i] : "rgba(255,255,255,0.25)";
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(x + 42, cy, 24, 0, Math.PI * 2);
            ctx.fillStyle = i < 3 ? medali[i] : "rgba(10,16,40,0.85)";
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = "rgba(255,255,255,0.65)";
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.font = "900 26px Sans";
            ctx.fillStyle = i < 3 ? "#1a1200" : "#ffffff";
            ctx.fillText(String(i + 1), x + 42, cy + 1);

            const val = kat.key === "level"
              ? `Lv.${u.level.toLocaleString("id-ID")}`
              : `${Math.round(u[kat.key]).toLocaleString("id-ID")} ${kat.satuan}`;
            ctx.font = "900 25px Sans";
            const pillW = ctx.measureText(val).width + 36, pillH = 44;
            const pillX = x + colW - pillW - 14, pillY = cy - pillH / 2;
            ctx.beginPath();
            ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
            ctx.fillStyle = "rgba(4,8,24,0.78)";
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = kat.warna;
            ctx.stroke();
            ctx.fillStyle = "#ffffff";
            ctx.fillText(val, pillX + pillW / 2, cy + 1);

            let nama = String(u.nama);
            ctx.textAlign = "left";
            ctx.font = "900 27px Sans";
            const maxNamaW = pillX - (x + 84) - 18;
            while (nama.length > 1 && ctx.measureText(nama).width > maxNamaW) nama = nama.slice(0, -1);
            if (nama !== String(u.nama)) nama += "…";
            ctx.fillStyle = "#ffffff";
            ctx.fillText(nama, x + 84, cy);

            if (i === 0) drawCrown(ctx, x + 42, y + 9, 18, -0.12);
          });
        });

        const buf = await new Promise((res, rej) =>
          canvas.toBuffer((e, b) => e ? rej(e) : res(b), "image/jpeg", { quality: 0.88 }));
        cachedBuffer = buf;
        cachedAt = Date.now();
        return buf;
      });
    } catch (e) {
      if (e.message === "BUSY") return api.sendMessage("Lagi rame, tunggu bentar terus coba lagi ya.", threadID, messageID);
      if (e.message === "DB") return api.sendMessage("Gagal ambil database!", threadID, messageID);
      console.error("[top]", e.message);
      return api.sendMessage("Gagal bikin leaderboard, coba lagi bentar.", threadID, messageID);
    }

    return sendBuffer(buffer);
  }
};