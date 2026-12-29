const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const axios = require("axios");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const DEFAULT_BG = "https://raw.githubusercontent.com/hadyzenin/hady-link/main/media/hady3.jpg";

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
    if (imgCache.size > 20) imgCache.delete(imgCache.keys().next().value);
    return img;
  } catch { return null; }
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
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
    kuldown: 30,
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

        const users = [];
        for (const id in allData) {
          const d = allData[id] || {};
          users.push({
            id,
            yen: d.yen || 0,
            chat: d.chat || d.messageCount || 0,
            level: d.level || 0,
            exp: d.exp || 0,
            gacha: d.gacha || 0,
            cmd: d.cmd || 0,
            streak: d.streak || 0,
            rein: d.rein || 0,
            nama: d.nama || d.name || id,
            bg: d.bg || null
          });
        }

        const kategori = [
          { key: "yen", title: "TOP YEN", icon: "¥", satuan: "Yen", warna: "#ffb020" },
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

        const W = 1600, margin = 40, gapKolom = 40, SCALE = 0.6;
        const colW = (W - margin * 2 - gapKolom) / 2;
        const rowH = 78, rowGap = 12, headerH = 56;
        const blockH = headerH + 5 * rowH + 4 * rowGap + 36;
        const H = margin + 84 + Math.ceil(kategori.length / 2) * blockH + margin;

        const canvas = Canvas.createCanvas(Math.round(W * SCALE), Math.round(H * SCALE));
        const ctx = canvas.getContext("2d");
        ctx.scale(SCALE, SCALE);
        ctx.fillStyle = "#10263f";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "rgba(255,255,255,0.025)";
        for (let y = 0; y < H; y += 180) ctx.fillRect(0, y, W, 90);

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
            const x = bx, y = by + headerH + i * (rowH + rowGap), cy = y + rowH / 2;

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
              : `${u[kat.key].toLocaleString("id-ID")} ${kat.satuan}`;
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
          });
        });

        const buf = await new Promise((res, rej) =>
          canvas.toBuffer((e, b) => e ? rej(e) : res(b), "image/jpeg", { quality: 0.75 }));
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
