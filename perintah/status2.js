const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

function roundRect(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const nw = img.width * scale;
  const nh = img.height * scale;
  const nx = x + (w - nw) / 2;
  const ny = y + (h - nh) / 2;
  ctx.drawImage(img, nx, ny, nw, nh);
}
function drawAvatar(ctx, img, x, y, size) {
  const scale = Math.max(size / img.width, size / img.height);
  const nw = img.width * scale;
  const nh = img.height * scale;
  const nx = x - (nw - size) / 2;
  const ny = y - (nh - size) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, nx, ny, nw, nh);
  ctx.restore();
}

async function loadSafe(url) {
  try {
    if (!url) return null;
    if (Buffer.isBuffer(url)) return await Canvas.loadImage(url);
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return await Canvas.loadImage(buf);
  } catch {
    return null;
  }
}

module.exports = {
  hady: {
    nama: "status2",
    penulis: "Hady Zen",
    kuldown: 40,
    peran: 0,
    tutor: "",
    kategori: "info"
  },

  Ayanokoji: async function ({ api, event, getData }) {
    const { threadID, messageID } = event;
    const data = getData(event.senderID) || {};
    const nama = data.nama || "Kiyopon";
    const level = data.level.toLocaleString('id-ID') || 1;
    const exp = data.exp || 0;
    const yen = data.yen.toLocaleString('id-ID') || 0;
    const chat = data.chat.toLocaleString('id-ID') || 0;
    const pp = data.pp || "https://pomf2.lain.la/f/3lkn210y.jpg";
    const bg = data.bg || "https://pomf2.lain.la/f/dd0ge6du.jpg";
    const title = data.title || "NEWBIE";
    const flag = (data.flag || "id").toLowerCase();
    const warna = `${global.Ayanokoji.warna || "#4682B4"}`;

    const SCALE = 3;
    const canvas = Canvas.createCanvas(900 * SCALE, 450 * SCALE);
    const ctx = canvas.getContext("2d");
    ctx.scale(SCALE, SCALE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const [background, avatar, bendera] = await Promise.all([
      loadSafe(bg),
      loadSafe(pp),
      loadSafe(`https://flagcdn.com/w80/${flag}.png`)
    ]);

    if (background) {
      drawCover(ctx, background, 0, 0, 900, 450);
    } else {
      const gradBg = ctx.createLinearGradient(0, 0, 900, 450);
      gradBg.addColorStop(0, "#1a1a2e");
      gradBg.addColorStop(0.5, "#16213e");
      gradBg.addColorStop(1, "#0f3460");
      ctx.fillStyle = gradBg;
      ctx.fillRect(0, 0, 900, 450);
    }

    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.fillRect(0, 0, 900, 450);
    roundRect(ctx, 25, 25, 850, 400, 24, "rgba(18,18,28,.75)");
    ctx.strokeStyle = "rgba(255,255,255,.07)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(25, 25, 850, 400);

    const avatarSize = 160, avatarX = 45, avatarY = 55;
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 2, 0, Math.PI * 2);
    ctx.fillStyle = warna;
    ctx.fill();

    if (avatar) {
      drawAvatar(ctx, avatar, avatarX, avatarY, avatarSize);
    } else {
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = warna;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 80px Sans";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(nama.charAt(0).toUpperCase(), avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 5);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }

    const badgeW = 140, badgeH = 34, badgeX = avatarX + (avatarSize - badgeW) / 2, badgeY = avatarY + avatarSize + 14;
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 18, "rgba(123,97,255,.18)");
    ctx.strokeStyle = warna;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 18);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17px Sans";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, badgeX + badgeW / 2, badgeY + badgeH / 2);
    ctx.textAlign = "start";
    ctx.textBaseline = "alphabetic";
    const infoX = 255;
    const nameY = 145;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px Sans";
    ctx.fillText(nama, infoX, nameY);
    const barW = 570, barH = 18, barX = infoX, barY = 250;
    const maxExp = 100;
    const persen = Math.min(exp, maxExp) / maxExp;
    ctx.fillStyle = "#d6d6e5";
    ctx.font = "700 19px Sans";
    ctx.fillText(`Level ${level}`, barX + 2, barY - 10);

    roundRect(ctx, barX, barY, barW, barH, 9, "#2c2f3a");
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, warna);
    grad.addColorStop(1, "#4cc9f0");
    roundRect(ctx, barX, barY, barW * persen, barH, 9, grad);

    if (bendera) {
      const flagW = 44, flagH = 30, flagX = canvas.width / SCALE - flagW - 54, flagY = 54;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(flagX, flagY, flagW, flagH, 7);
      ctx.clip();
      ctx.drawImage(bendera, flagX, flagY, flagW, flagH);
      ctx.restore();
    }

    const panelX = 25, panelW = 850, boxY = 305, boxH = 95, gap = 20;
    const boxW = (panelW - gap * 3) / 2;
    const box = (x, label, value) => {
      ctx.save();
      roundRect(ctx, x, boxY, boxW, boxH, 16, "rgba(255,255,255,.07)");
      ctx.shadowColor = warna;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = warna + "55";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, boxY, boxW, boxH, 16);
      ctx.stroke();
      ctx.shadowBlur = 0;
      roundRect(ctx, x, boxY, boxW, 3, 3, warna);
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.font = "600 13px Sans";
      ctx.fillText(label.toUpperCase(), x + 20, boxY + 28);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 28px Sans";
      ctx.fillText(value, x + 20, boxY + 64);
      ctx.fillStyle = warna + "22";
      ctx.beginPath();
      ctx.arc(x + boxW - 30, boxY + 32, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = warna;
      ctx.font = "bold 12px Sans";
      ctx.textAlign = "center";
      ctx.fillText(label[0], x + boxW - 30, boxY + 36);
      ctx.textAlign = "start";
      ctx.restore();
    };
    box(panelX + gap, "yen", `${yen} ¥`);
    box(panelX + gap + boxW + gap, "chat", `${chat}`);
    const buffer = canvas.toBuffer("image/png");

    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmpPath = path.join(CACHE_DIR, `status_${event.senderID}_${Date.now()}.png`);
    fs.writeFileSync(tmpPath, buffer);
    try {
      await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID);
    } finally {
      setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000);
    }
  }
};
