const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const DEFAULT_BG = "https://pomf2.lain.la/f/5kb9tt5d.png";

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

const CONFIG = { durasiSesi: 60 * 1000 };
const PILIHAN = { batu: "✊", gunting: "✌️", kertas: "✋" };
const EMOT = {
  "✊": "batu", "👊": "batu", "🪨": "batu",
  "✌": "gunting", "✂": "gunting",
  "✋": "kertas", "🖐": "kertas"
};

function parsePilihan(text) {
  const t = (text || "").trim().toLowerCase().replace(/\uFE0F/g, "");
  if (PILIHAN[t]) return t;
  return EMOT[t] || null;
}

async function loadSafe(url) {
  try {
    if (!url) return null;
    if (Buffer.isBuffer(url)) return await Canvas.loadImage(url);
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    return await Canvas.loadImage(Buffer.from(await res.arrayBuffer()));
  } catch { return null; }
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

async function kirimTopSuit(api, event, getData) {
  const { threadID, messageID } = event;
  let allData;
  try {
    allData = getData();
  } catch {
    return api.sendMessage("Gagal ambil database!", threadID, messageID);
  }

  const list = Object.entries(allData)
    .map(([id, data]) => ({
      id,
      suit: data.suit || 0,
      nama: data.nama || data.name || id,
      bg: data.bg || null
    }))
    .filter((u) => u.suit > 0)
    .sort((a, b) => b.suit - a.suit)
    .slice(0, 10);

  if (!list.length) return api.sendMessage("Belum ada yang menang suit.", threadID, messageID);

  const defaultBgImg = await loadSafe(DEFAULT_BG);
  await Promise.all(list.map(async (u) => {
    u.bgImg = await loadSafe(u.bg) || defaultBgImg;
  }));

  const W = 1100, margin = 40;
  const colW = W - margin * 2;
  const rowH = 84, rowGap = 12, headerH = 110;
  const H = margin + headerH + list.length * rowH + (list.length - 1) * rowGap + margin;

  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, "#0b1c33");
  bgGrad.addColorStop(0.35, "#122a47");
  bgGrad.addColorStop(0.7, "#10263f");
  bgGrad.addColorStop(1, "#0d2138");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  for (let y = 0; y < H; y += 180) {
    ctx.fillStyle = "rgba(255,255,255,0.025)";
    ctx.fillRect(0, y, W, 90);
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 48px Sans";
  ctx.shadowColor = "rgba(255,200,60,0.95)";
  ctx.shadowBlur = 26;
  ctx.fillStyle = "#ffd75e";
  ctx.fillText("♛", W / 2 - 190, margin + 34);
  ctx.shadowColor = "rgba(120,170,255,0.9)";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("TOP SUIT", W / 2 + 24, margin + 34);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#1e9be0";
  ctx.shadowColor = "rgba(30,155,224,0.9)";
  ctx.shadowBlur = 10;
  ctx.fillRect(margin, margin + 72, W - margin * 2, 3);
  ctx.restore();

  const medali = ["#ffd700", "#d7d7d7", "#e08a4c"];
  const warna = "#2ee6a8";

  list.forEach((u, i) => {
    const x = margin;
    const y = margin + headerH + i * (rowH + rowGap);
    const cy = y + rowH / 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, colW, rowH, 16);
    ctx.clip();
    if (u.bgImg) drawCover(ctx, u.bgImg, x, y, colW, rowH);
    const gelap = ctx.createLinearGradient(x, y, x + colW, y);
    gelap.addColorStop(0, "rgba(4,8,24,0.72)");
    gelap.addColorStop(0.45, "rgba(4,8,24,0.28)");
    gelap.addColorStop(1, "rgba(4,8,24,0.72)");
    ctx.fillStyle = gelap;
    ctx.fillRect(x, y, colW, rowH);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, colW, rowH, 16);
    ctx.lineWidth = i < 3 ? 3 : 2;
    ctx.strokeStyle = i < 3 ? medali[i] : "rgba(255,255,255,0.25)";
    if (i < 3) { ctx.shadowColor = medali[i]; ctx.shadowBlur = 16; }
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x + 46, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = i < 3 ? medali[i] : "rgba(10,16,40,0.85)";
    if (i < 3) { ctx.shadowColor = medali[i]; ctx.shadowBlur = 16; }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 26px Sans";
    ctx.fillStyle = i < 3 ? "#1a1200" : "#ffffff";
    ctx.fillText(String(i + 1), x + 46, cy + 1);
    ctx.restore();

    const val = `${u.suit.toLocaleString("id-ID")} menang`;
    ctx.save();
    ctx.font = "900 26px Sans";
    const valW = ctx.measureText(val).width;
    const pillW = valW + 40, pillH = 48;
    const pillX = x + colW - pillW - 16, pillY = cy - pillH / 2;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = "rgba(4,8,24,0.78)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = warna;
    ctx.shadowColor = warna;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(val, pillX + pillW / 2, cy + 1);
    ctx.restore();

    let nama = String(u.nama);
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.font = "900 29px Sans";
    const maxNamaW = pillX - (x + 92) - 18;
    while (ctx.measureText(nama).width > maxNamaW && nama.length > 1) {
      nama = nama.slice(0, -1);
    }
    if (nama !== String(u.nama)) nama += "…";
    ctx.shadowColor = "rgba(0,0,0,0.95)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(nama, x + 92, cy);
    ctx.shadowBlur = 0;
    ctx.fillText(nama, x + 92, cy);
    ctx.restore();
  });

  const buffer = canvas.toBuffer("image/png");
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const tmpPath = path.join(CACHE_DIR, `topsuit_${Date.now()}.png`);
  fs.writeFileSync(tmpPath, buffer);
  try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
  finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
}

module.exports = {
  hady: {
    nama: "suit",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<taruhan/top>",
    kategori: "GAME",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID, senderID } = event;
    const reply = (msg) => api.sendMessage(msg, threadID, messageID);

    if ((args[0] || "").toLowerCase() === "top") {
      return kirimTopSuit(api, event, getData);
    }

    const taruhan = parseInt(args[0], 10);
    if (!taruhan || taruhan < 1) return reply("Masukkan taruhan, contoh ,*suit 100*.");
    const yen = Number(getData(senderID)?.yen) || 0;
    if (yen < taruhan) return reply(`Yen kamu gak cukup, sisa *${yen} yen*.`);

    const info = await reply(
      `✂️ *SUIT*\n\nTaruhan *${taruhan} yen*.\nPilih: ✊ batu / ✌️ gunting / ✋ kertas\n\n*Balas* pesan ini, waktu *1 menit*.`
    );
    const msgID = info?.key?.id;
    if (!msgID) return;

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSesi);
    global.KiyotakaHandlers.set(msgID, {
      owner: senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId,
      fn: async ({ api, event, text }) => {
        const kamu = parsePilihan(text);
        if (!kamu) {
          api.sendMessage("Pilihan gak ada, game *dibatalkan*.", event.threadID, event.messageID);
          return true;
        }
        const userData = getData(event.senderID) || {};
        const yenNow = Number(userData.yen) || 0;
        if (yenNow < taruhan) {
          api.sendMessage(`Yen kamu gak cukup, sisa *${yenNow} yen*, game *dibatalkan*.`, event.threadID, event.messageID);
          return true;
        }

        const bot = Object.keys(PILIHAN)[Math.floor(Math.random() * 3)];
        const menang = { batu: "gunting", gunting: "kertas", kertas: "batu" };
        let hasil, saldo = yenNow;
        if (kamu === bot) hasil = "Seri, taruhan balik.";
        else if (menang[kamu] === bot) {
          hasil = `Kamu menang, dapat *${taruhan} yen* dan *10 exp*!`;
          saldo += taruhan;
          setUser(event.senderID, "exp", (Number(userData.exp) || 0) + 10);
          setUser(event.senderID, "suit", (Number(userData.suit) || 0) + 1);
        }
        else { hasil = `Kamu kalah *${taruhan} yen*, ez dek.`; saldo -= taruhan; }

        if (saldo !== yenNow) setUser(event.senderID, "yen", saldo);
        api.sendMessage(
          `✂️ *SUIT*\n\nKamu: ${PILIHAN[kamu]} ${kamu}\nBot: ${PILIHAN[bot]} ${bot}\n\n${hasil}\nYen kamu: *${saldo} yen*`,
          event.threadID, event.messageID
        );
        return true;
      }
    });
  }
};
