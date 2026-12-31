const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const TEMPLATE_URL = "https://pomf2.lain.la/f/m54jp3ca.png";
const POS = {
  bg:  { x: 0.015, y: 0.028, w: 0.970, h: 0.380 },
  pp:  { cx: 0.168, cy: 0.475, size: 0.212 },
  nama: { x: 0.328, y: 0.490 },
  dev:  { x: 0.328, y: 0.530 },
  id:   { x: 0.945, y: 0.520 },
  lvBox: { x: 0.297, y: 0.615, w: 0.660 },
  lv:   { dy: 0.048 },
  bar:  { dy: 0.072, h: 0.018 },
  exp:  { dy: 0.122 },
};

const loadSafe = async (src) => {
  try { return src ? await Canvas.loadImage(src) : null }
  catch { return null }
}

let templateCache = null
async function ambilTemplate() {
  if (!templateCache) templateCache = await loadSafe(TEMPLATE_URL)
  return templateCache
}

function cariMentionedJid(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 5) return null;
  if (Array.isArray(obj.mentionedJid) && obj.mentionedJid.length > 0) return obj.mentionedJid[0];
  if (Array.isArray(obj.mentionedJids) && obj.mentionedJids.length > 0) return obj.mentionedJids[0];
  if (Array.isArray(obj.mentions) && obj.mentions.length > 0) {
    const m = obj.mentions[0];
    return typeof m === "string" ? m : (m.id || m.jid || m);
  }
  for (const k in obj) {
    const r = cariMentionedJid(obj[k], depth + 1);
    if (r) return r;
  }
  return null;
}

function ambilWarna(img) {
  const fallback = { r: 80, g: 140, b: 255 };
  if (!img) return fallback;
  try {
    const c = Canvas.createCanvas(60, 60);
    const x = c.getContext("2d");
    x.drawImage(img, 0, 0, 60, 60);
    const data = x.getImageData(0, 0, 60, 60).data;
    const bucket = {};
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 200) continue;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const terang = (r + g + b) / 3;
      const jenuh = max - min;
      if (terang < 35 || terang > 235 || jenuh < 35) continue;
      const key = `${Math.round(r / 32)}-${Math.round(g / 32)}-${Math.round(b / 32)}`;
      if (!bucket[key]) bucket[key] = { r: 0, g: 0, b: 0, n: 0, skor: 0 };
      bucket[key].r += r;
      bucket[key].g += g;
      bucket[key].b += b;
      bucket[key].n++;
      bucket[key].skor += jenuh;
    }
    let terbaik = null;
    for (const k in bucket) {
      if (!terbaik || bucket[k].skor > terbaik.skor) terbaik = bucket[k];
    }
    if (!terbaik) return fallback;
    let r = Math.round(terbaik.r / terbaik.n);
    let g = Math.round(terbaik.g / terbaik.n);
    let b = Math.round(terbaik.b / terbaik.n);
    const max = Math.max(r, g, b, 1);
    const boost = 255 / max;
    r = Math.min(255, Math.round(r * boost));
    g = Math.min(255, Math.round(g * boost));
    b = Math.min(255, Math.round(b * boost));
    return { r, g, b };
  } catch { return fallback; }
}

const rgba = (c, a) => `rgba(${c.r},${c.g},${c.b},${a})`;
const campurPutih = (c, p) => ({
  r: Math.round(c.r + (255 - c.r) * p),
  g: Math.round(c.g + (255 - c.g) * p),
  b: Math.round(c.b + (255 - c.b) * p)
});

function singkat(n) {
  n = Number(n) || 0;
  if (Math.abs(n) < 1000) return String(n);
  const satuan = ["k", "m", "b", "t"];
  let i = -1;
  while (Math.abs(n) >= 1000 && i < satuan.length - 1) {
    n /= 1000;
    i++;
  }
  return n.toFixed(1).replace(/\.0$/, "") + satuan[i];
}

function singkatX(n) {
  n = Number(n) || 0;
  return Math.abs(n) < 1000 ? `${n}x` : singkat(n);
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

function drawBlurCover(ctx, img, W, H) {
  const kecil = Canvas.createCanvas(80, Math.max(1, Math.round(80 * H / W)));
  const kx = kecil.getContext("2d");
  drawCover(kx, img, 0, 0, kecil.width, kecil.height);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(kecil, -20, -20, W + 40, H + 40);
  ctx.restore();
}

function drawAvatarCenter(ctx, img, cx, cy, size, warna, borderImg) {
  const s = Math.max(size / img.width, size / img.height);
  const x = cx - size / 2, y = cy - size / 2;
  if (!borderImg) {
    ctx.save();
    ctx.shadowColor = rgba(warna, 0.95);
    ctx.shadowBlur = 35;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2 + 6, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = rgba(warna, 1);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2 + 14, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(campurPutih(warna, 0.5), 0.65);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, x - (img.width * s - size) / 2, y - (img.height * s - size) / 2, img.width * s, img.height * s);
  ctx.restore();
  if (borderImg) {
    const bs = size * 1.32;
    ctx.drawImage(borderImg, cx - bs / 2, cy - bs / 2, bs, bs);
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(campurPutih(warna, 0.6), 0.35);
    ctx.stroke();
    ctx.restore();
  }
}

function glassBox(ctx, x, y, w, h, r, border, glow, glowColor) {
  ctx.save();
  if (glow) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glow;
  }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "rgba(25,35,70,0.95)");
  g.addColorStop(0.5, "rgba(10,16,38,0.95)");
  g.addColorStop(1, "rgba(5,8,22,0.98)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = border;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h * 0.42, [r, r, 0, 0]);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.restore();
}

function neonText(ctx, text, x, y, font, color, glowColor, align) {
  ctx.save();
  ctx.textAlign = align || "start";
  ctx.textBaseline = "alphabetic";
  ctx.font = font;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function textTengah(ctx, text, cx, cy, font, color, glowColor) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font;
  ctx.fillStyle = color;
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
  }
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

module.exports = {
  hady: {
    nama: "whois",
    penulis: "Hady Zen",
    kuldown: 80,
    peran: 0,
    tutor: "<tag/reply>",
    kategori: "info",
    harga: 3
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    let targetID = event.isReply ? event.repliedSender : null;
    if (!targetID) targetID = cariMentionedJid(event);
    let data = targetID ? getData(targetID) : null;
    if (!data && !targetID) {
      const tagNama = args.join(" ").replace(/^@/, "").trim();
      if (tagNama) {
        const all = getData();
        for (const id in all) {
          const dbNama = String(all[id].nama || "").toLowerCase();
          if (dbNama.length >= 3 && (dbNama === tagNama.toLowerCase() || dbNama.includes(tagNama.toLowerCase()) || tagNama.toLowerCase().includes(dbNama))) {
            data = all[id];
            targetID = id;
            break;
          }
        }
      }
    }
    if (!targetID) return api.sendMessage("Tag atau reply orangnya dulu, contoh: *,whois @user*", threadID, messageID);
    if (!data) return api.sendMessage("Orang itu belum terdaftar di database.", threadID, messageID);

    const senderData = getData(event.senderID);
    if (!senderData || (senderData.yen || 0) < 3) {
      return api.sendMessage("Yen kamu tidak cukup, butuh *3 yen*.", threadID, messageID);
    }
    setUser(event.senderID, "yen", (senderData.yen || 0) - 3);

    const nama = data.nama || "Kiyopon";
    const level = data.level || 1;
    const exp = data.exp || 0;
    const yen = data.yen || 0;
    const chat = data.chat || 0;
    const pp = data.pp || "https://raw.githubusercontent.com/hadyzenin/hady-link/main/media/hady4.jpg";
    const bg = data.bg || "https://raw.githubusercontent.com/hadyzenin/hady-link/main/media/hady3.jpg";
    const title = data.title || "Newbie";
    const race = data.race || "Human";
    const maxExp = 100;
    const cmd = data.cmd || 0;
    const streak = data.streak ?? 0;
    const rein = data.rein || 0;
    const gacha = data.gacha ?? 0;
    const flag = (data.flag || "id").toLowerCase();
    const loversId = data.lovers || null;
    const loversData = loversId ? getData(loversId) : null;
    const loversNama = loversData?.nama || (loversId ? String(loversId).split("@")[0] : "Jomblo");

    const [template, background, avatar, bendera, borderImg] = await Promise.all([
      ambilTemplate(),
      loadSafe(bg),
      loadSafe(pp),
      loadSafe(`https://flagcdn.com/w160/${flag}.png`),
      loadSafe(data.border)
    ]);
    if (!template) return api.sendMessage("Template gagal ke-load.", threadID, messageID);
    const W = template.width, H = template.height;
    const X = (p) => p * W, Y = (p) => p * H, F = (p) => p * W;

    const canvas = Canvas.createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const warna = ambilWarna(background);
    const warnaTerang = campurPutih(warna, 0.45);

    ctx.drawImage(template, 0, 0, W, H);
    if (background) drawBlurCover(ctx, background, W, H);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "rgba(2,6,20,0.45)");
    bgGrad.addColorStop(0.45, "rgba(2,6,20,0.65)");
    bgGrad.addColorStop(1, "rgba(2,6,20,0.82)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (background) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(X(POS.bg.x), Y(POS.bg.y), X(POS.bg.w), Y(POS.bg.h), F(0.015));
      ctx.clip();
      drawCover(ctx, background, X(POS.bg.x), Y(POS.bg.y), X(POS.bg.w), Y(POS.bg.h));
      const tint = ctx.createLinearGradient(X(POS.bg.x), Y(POS.bg.y), X(POS.bg.x), Y(POS.bg.y) + Y(POS.bg.h));
      tint.addColorStop(0, "rgba(8,18,45,0.25)");
      tint.addColorStop(1, "rgba(5,10,30,0.55)");
      ctx.fillStyle = tint;
      ctx.fillRect(X(POS.bg.x), Y(POS.bg.y), X(POS.bg.w), Y(POS.bg.h));
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(X(POS.bg.x), Y(POS.bg.y), X(POS.bg.w), Y(POS.bg.h), F(0.015));
      ctx.lineWidth = 3;
      ctx.strokeStyle = rgba(warnaTerang, 0.85);
      ctx.shadowColor = rgba(warna, 0.9);
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.restore();
    }

    if (bendera) {
      const flagW = X(0.064), flagH = Y(0.043);
      const flagX = X(POS.bg.x + POS.bg.w) - flagW - X(0.014);
      const flagY = Y(POS.bg.y) + Y(0.014);
      const pad = 5;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(5,10,25,0.75)";
      ctx.beginPath();
      ctx.roundRect(flagX - pad, flagY - pad, flagW + pad * 2, flagH + pad * 2, 10);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(flagX, flagY, flagW, flagH, 6);
      ctx.clip();
      ctx.drawImage(bendera, flagX, flagY, flagW, flagH);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(flagX, flagY, flagW, flagH, 6);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.shadowColor = "rgba(0,0,0,0.7)";
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.restore();
    }

    if (avatar) drawAvatarCenter(ctx, avatar, X(POS.pp.cx), Y(POS.pp.cy), X(POS.pp.size), warna, borderImg);

    neonText(ctx, nama, X(POS.dev.x) - F(0.014), Y(POS.nama.y), `900 ${F(0.042)}px Sans`, "#ffffff", "rgba(255,255,255,0.6)");
    const raceLangka = ["Dragonkin", "Vampire", "Demon", "Angel"].includes(race);
    ctx.save();
    ctx.font = `bold ${F(0.016)}px Sans`;
    ctx.textBaseline = "alphabetic";
    if (raceLangka) {
      ctx.shadowColor = "rgba(255,30,60,0.9)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "rgba(255,45,85,1)";
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
    }
    ctx.fillText("|", X(POS.dev.x) - F(0.014), Y(POS.dev.y));
    ctx.fillText(race, X(POS.dev.x), Y(POS.dev.y));
    ctx.restore();

    const pill = (yP, text, icon, warnaTeks, border, glowColor) => {
      const px = X(0.045), py = Y(yP), pw = X(0.235), ph = Y(0.058);
      glassBox(ctx, px, py, pw, ph, 14, border || rgba(warnaTerang, 0.8), 14, glowColor || rgba(warna, 0.6));
      textTengah(ctx, `${icon}  ${text}`, px + pw / 2, py + ph / 2, `900 ${F(0.016)}px Sans`, warnaTeks || "#fff", glowColor || rgba(warna, 0.7));
    };
    pill(0.680, title, "✦", "#ffffff", "rgba(255,200,40,0.95)", "rgba(255,170,0,0.85)");

    {
      const bx = X(0.045), by = Y(0.755), bw = X(0.235), bh = Y(0.078);
      glassBox(ctx, bx, by, bw, bh, 16, "rgba(255,45,120,0.95)", 16, "rgba(255,0,90,0.75)");

      ctx.save();
      const lineGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      lineGrad.addColorStop(0, "rgba(255,45,120,0)");
      lineGrad.addColorStop(0.5, "rgba(255,110,180,1)");
      lineGrad.addColorStop(1, "rgba(255,45,120,0)");
      ctx.fillStyle = lineGrad;
      ctx.beginPath();
      ctx.roundRect(bx + bw * 0.15, by + 2, bw * 0.7, 3, 2);
      ctx.fill();
      ctx.restore();

      const iconR = bh * 0.32;
      const iconX = bx + X(0.032), iconY = by + bh / 2;
      ctx.save();
      ctx.shadowColor = "rgba(255,0,90,0.95)";
      ctx.shadowBlur = 18;
      const iconGrad = ctx.createLinearGradient(iconX - iconR, iconY - iconR, iconX + iconR, iconY + iconR);
      iconGrad.addColorStop(0, "#ff6eb4");
      iconGrad.addColorStop(1, "#e11d63");
      ctx.fillStyle = iconGrad;
      ctx.beginPath();
      ctx.arc(iconX, iconY, iconR, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.stroke();
      ctx.restore();
      textTengah(ctx, "♥", iconX, iconY + 1, `900 ${F(0.018)}px Sans`, "#fff", "rgba(255,255,255,0.8)");

      const textX = bx + X(0.068);
      ctx.save();
      ctx.textBaseline = "alphabetic";
      ctx.font = `700 ${F(0.010)}px Sans`;
      ctx.fillStyle = "rgba(255,140,190,1)";
      ctx.shadowColor = "rgba(255,0,90,0.8)";
      ctx.shadowBlur = 8;
      ctx.fillText("L O V E R S", textX, by + bh * 0.38);
      ctx.restore();

      let fontNama = F(0.017);
      ctx.save();
      ctx.font = `900 ${fontNama}px Sans`;
      while (ctx.measureText(loversNama).width > bw - X(0.080) && fontNama > F(0.010)) {
        fontNama -= 1;
        ctx.font = `900 ${fontNama}px Sans`;
      }
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(255,80,150,0.9)";
      ctx.shadowBlur = 12;
      ctx.fillText(loversNama, textX, by + bh * 0.74);
      ctx.restore();

      textTengah(ctx, "♡", bx + bw - X(0.020), by + bh * 0.30, `bold ${F(0.013)}px Sans`, "rgba(255,140,190,0.9)", "rgba(255,0,90,0.8)");
    }

    const lx = X(POS.lvBox.x), ly = Y(POS.lvBox.y), lw = X(POS.lvBox.w);
    const lvH = Y(0.160);
    glassBox(ctx, lx, ly, lw, lvH, 16, rgba(warnaTerang, 0.75), 14, rgba(warna, 0.7));
    neonText(ctx, `Level ${level}`, lx + F(0.026), ly + Y(POS.lv.dy), `900 ${F(0.019)}px Sans`, "#fff", "rgba(255,255,255,0.5)");
    const barX = lx + F(0.026), barY = ly + Y(POS.bar.dy), barW = lw - F(0.052), barH = Y(POS.bar.h);
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, barH / 2); ctx.fill();
    ctx.restore();
    const persen = Math.max(0, Math.min(exp / maxExp, 1));
    if (persen > 0) {
      const fillW = Math.max(barW * persen, barH);
      ctx.save();
      ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, barH / 2); ctx.clip();
      ctx.shadowColor = rgba(warna, 0.95);
      ctx.shadowBlur = 18;
      const grad = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
      grad.addColorStop(0, rgba(warnaTerang, 1));
      grad.addColorStop(1, rgba(warna, 1));
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.roundRect(barX, barY, fillW, barH, barH / 2); ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.font = `bold ${F(0.013)}px Sans`;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(`${exp} Experience Points`, lx + F(0.026), ly + Y(POS.exp.dy));
    ctx.restore();

    const midTop = Y(0.795), midH = Y(0.085);
    const mid = (xP, wP, text, border, glowColor, icon) => {
      const mx = X(xP), mw = X(wP);
      glassBox(ctx, mx, midTop, mw, midH, 14, border, 10, glowColor);
      textTengah(ctx, `${icon} ${text}`, mx + mw / 2, midTop + midH / 2, `900 ${F(0.018)}px Sans`, "#fff", glowColor);
    };
    mid(0.297, 0.210, singkat(yen), "rgba(255,150,50,0.95)", "rgba(255,120,0,0.9)", "¥");
    mid(0.522, 0.210, singkat(chat), "rgba(80,160,255,0.95)", "rgba(0,120,255,0.9)", "✉");
    mid(0.747, 0.210, singkat(cmd), "rgba(0,255,130,0.95)", "rgba(0,255,120,0.9)", "⌘");

    const botTop = Y(0.895), botH = Y(0.050);
    const bot = (xP, wP, text, border, glowColor, icon, iconBg) => {
      const bx = X(xP), bw = X(wP);
      glassBox(ctx, bx, botTop, bw, botH, 10, border, 8, glowColor);
      ctx.save();
      ctx.fillStyle = iconBg;
      ctx.beginPath(); ctx.roundRect(bx + 2, botTop + 2, X(0.048), botH - 4, 8); ctx.fill();
      ctx.restore();
      textTengah(ctx, icon, bx + X(0.024), botTop + botH / 2, `900 ${F(0.014)}px Sans`, "#fff", null);
      textTengah(ctx, String(text), bx + X(0.048) + (bw - X(0.048)) / 2, botTop + botH / 2, `bold ${F(0.013)}px Sans`, "#fff", null);
    };
    bot(0.297, 0.154, `${streak}d`, "rgba(255,150,0,0.9)", "rgba(255,150,0,0.6)", "ϟ", "#ff8c00");
    bot(0.466, 0.154, singkatX(rein), "rgba(80,160,255,0.9)", "rgba(0,120,255,0.6)", "↻", "#2563eb");
    bot(0.635, 0.154, singkatX(gacha), "rgba(80,160,255,0.9)", "rgba(0,120,255,0.6)", "◆", "#2563eb");
    bot(0.804, 0.153, `0x`, "rgba(255,30,60,0.9)", "rgba(255,0,50,0.6)", "⚠", "#e11d48");

    const buffer = canvas.toBuffer("image/png");
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmpPath = path.join(CACHE_DIR, `whois_${String(targetID).replace(/[^a-zA-Z0-9]/g, "")}_${Date.now()}.png`);
    fs.writeFileSync(tmpPath, buffer);
    try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
    finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
  }
};