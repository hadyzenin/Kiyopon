const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const DEFAULT_BG = "https://pomf2.lain.la/f/5kb9tt5d.png";

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = {
  durasiSoal: 60 * 1000,
  hadiah: { ez: 5, hard: 20 },
  exp: { ez: 5, hard: 10 },
  data: { ez: "mtkez", hard: "mtkhard" }
}
function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
function acak(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}
function genSoal(level) {
  if (level === "hard") return genHard()
  return genEz()
}

function genEz() {
  const tipe = acak(["tambah", "kurang", "kali", "bagi", "tambah3"])
  let a, b, c, soal, jawab
  if (tipe === "tambah") {
    a = rand(1, 10); b = rand(1, 10)
    soal = `${a} + ${b}`; jawab = a + b
  } else if (tipe === "kurang") {
    a = rand(5, 20); b = rand(1, a)
    soal = `${a} - ${b}`; jawab = a - b
  } else if (tipe === "kali") {
    a = rand(1, 5); b = rand(1, 5)
    soal = `${a} x ${b}`; jawab = a * b
  } else if (tipe === "bagi") {
    b = rand(1, 5); jawab = rand(1, 5); a = b * jawab
    soal = `${a} : ${b}`; jawab = jawab
  } else {
    a = rand(1, 9); b = rand(1, 9); c = rand(1, 9)
    soal = `${a} + ${b} + ${c}`; jawab = a + b + c
  }
  return { soal, jawab }
}

function genHard() {
  const tipe = acak(["kali2", "bagi2", "kurung", "kuadrat", "akar", "campurHard", "kurangMinus", "kali3"])
  let a, b, c, soal, jawab
  if (tipe === "kali2") {
    a = rand(12, 99); b = rand(3, 19)
    soal = `${a} x ${b}`; jawab = a * b
  } else if (tipe === "bagi2") {
    b = rand(6, 25); jawab = rand(6, 40); a = b * jawab
    soal = `${a} : ${b}`; jawab = jawab
  } else if (tipe === "kurung") {
    a = rand(8, 40); b = rand(5, 35); c = rand(2, 9)
    soal = `(${a} + ${b}) x ${c}`; jawab = (a + b) * c
  } else if (tipe === "kuadrat") {
    a = rand(11, 30)
    soal = `${a}²`; jawab = a * a
  } else if (tipe === "akar") {
    jawab = rand(11, 30); a = jawab * jawab
    soal = `√${a}`; jawab = jawab
  } else if (tipe === "campurHard") {
    a = rand(20, 80); b = rand(3, 12); c = rand(5, 30)
    soal = `${a} - ${b} x ${c}`; jawab = a - b * c
  } else if (tipe === "kurangMinus") {
    a = rand(5, 40); b = rand(50, 99)
    soal = `${a} - ${b}`; jawab = a - b
  } else {
    a = rand(3, 15); b = rand(3, 15); c = rand(3, 9)
    soal = `${a} x ${b} - ${c}`; jawab = a * b - c
  }
  return { soal, jawab }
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

async function kirimTopMtk(api, event, getData) {
  const { threadID, messageID } = event;
  let allData;
  try {
    allData = getData();
  } catch {
    return api.sendMessage("Gagal ambil database!", threadID, messageID);
  }

  const users = Object.entries(allData).map(([id, data]) => ({
    id,
    mtkez: data.mtkez || 0,
    mtkhard: data.mtkhard || 0,
    nama: data.nama || data.name || id,
    bg: data.bg || null
  }));

  const kategori = [
    { key: "mtkez", title: "TOP EZ", icon: "✎", warna: "#2ee6a8" },
    { key: "mtkhard", title: "TOP HARD", icon: "⚔", warna: "#ff5c5c" }
  ];
  for (const kat of kategori) {
    kat.list = users.slice().sort((a, b) => b[kat.key] - a[kat.key]).slice(0, 10);
  }

  const unik = new Map();
  for (const kat of kategori) for (const u of kat.list) unik.set(u.id, u);
  const defaultBgImg = await loadSafe(DEFAULT_BG);
  await Promise.all([...unik.values()].map(async (u) => {
    u.bgImg = await loadSafe(u.bg) || defaultBgImg;
  }));

  const W = 1600, margin = 40, gapKolom = 40;
  const colW = (W - margin * 2 - gapKolom) / 2;
  const rowH = 78, rowGap = 12, headerH = 56;
  const H = margin + 84 + headerH + 10 * rowH + 9 * rowGap + margin;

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
  ctx.fillText("♛", W / 2 - 242, margin + 34);
  ctx.shadowColor = "rgba(120,170,255,0.9)";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("TOP MATEMATIKA", W / 2 + 24, margin + 34);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#1e9be0";
  ctx.shadowColor = "rgba(30,155,224,0.9)";
  ctx.shadowBlur = 10;
  ctx.fillRect(margin, margin + 72, W - margin * 2, 3);
  ctx.restore();

  const medali = ["#ffd700", "#d7d7d7", "#e08a4c"];

  kategori.forEach((kat, ki) => {
    const bx = margin + ki * (colW + gapKolom);
    const by = margin + 84;

    ctx.save();
    ctx.textBaseline = "middle";
    ctx.font = "900 30px Sans";
    ctx.shadowColor = kat.warna;
    ctx.shadowBlur = 16;
    ctx.fillStyle = kat.warna;
    ctx.fillText(`${kat.icon}  ${kat.title}`, bx + 6, by + headerH / 2);
    ctx.shadowBlur = 0;
    const line = ctx.createLinearGradient(bx, 0, bx + colW, 0);
    line.addColorStop(0, kat.warna);
    line.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = line;
    ctx.beginPath();
    ctx.roundRect(bx + 6, by + headerH - 6, colW - 12, 3, 2);
    ctx.fill();
    ctx.restore();

    kat.list.forEach((u, i) => {
      const x = bx;
      const y = by + headerH + i * (rowH + rowGap);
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
      ctx.arc(x + 42, cy, 24, 0, Math.PI * 2);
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
      ctx.fillText(String(i + 1), x + 42, cy + 1);
      ctx.restore();

      const val = `${u[kat.key].toLocaleString('id-ID')} benar`;
      ctx.save();
      ctx.font = "900 25px Sans";
      const valW = ctx.measureText(val).width;
      const pillW = valW + 36, pillH = 44;
      const pillX = x + colW - pillW - 14, pillY = cy - pillH / 2;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = "rgba(4,8,24,0.78)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = kat.warna;
      ctx.shadowColor = kat.warna;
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
      ctx.font = "900 27px Sans";
      const maxNamaW = pillX - (x + 84) - 18;
      while (ctx.measureText(nama).width > maxNamaW && nama.length > 1) {
        nama = nama.slice(0, -1);
      }
      if (nama !== String(u.nama)) nama += "…";
      ctx.shadowColor = "rgba(0,0,0,0.95)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(nama, x + 84, cy);
      ctx.shadowBlur = 0;
      ctx.fillText(nama, x + 84, cy);
      ctx.restore();
    });
  });

  const buffer = canvas.toBuffer("image/png");
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const tmpPath = path.join(CACHE_DIR, `topmtk_${Date.now()}.png`);
  fs.writeFileSync(tmpPath, buffer);
  try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
  finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
}

module.exports = {
  hady: {
    nama: "mtk",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<ez/hard/top>",
    kategori: "game"
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const level = (args[0] || "").toLowerCase()

    if (level === "top") {
      return kirimTopMtk(api, event, getData)
    }

    if (level !== "ez" && level !== "hard") {
      return api.sendMessage("Pilih tingkat kesulitan, *ez (5 yen)* dan *hard (20 yen)*.", threadID, messageID)
    }

    const q = genSoal(level)
    const hadiah = CONFIG.hadiah[level]
    const exp = CONFIG.exp[level]
    const teks =
      `🧮 *MATEMATIKA - ${level.toUpperCase()}*\n` +
      `─────────────────\n` +
      `${q.soal} = ?\n` +
      `─────────────────\n` +
      `*Balas* pesan ini untuk menjawab.\n` +
      `Kesempatan *1 kali* • Waktu *1 menit*`

    const info = await api.sendMessage(teks, threadID, messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSoal)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSoal,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        clearTimeout(timeoutId)
        global.KiyotakaHandlers.delete(msgID)

        const jawaban = parseFloat((text || "").trim().replace(",", "."))
        const benar = !isNaN(jawaban) && Math.abs(jawaban - q.jawab) < 0.01

        if (benar) {
          const userData = getData(event.senderID) || {}
          const kunci = CONFIG.data[level]
          setUser(event.senderID, "yen", (userData.yen || 0) + hadiah)
          setUser(event.senderID, "exp", (userData.exp || 0) + exp)
          setUser(event.senderID, kunci, (userData[kunci] || 0) + 1)
          api.sendMessage(`Benar *${q.soal} = ${q.jawab}*, kamu mendapatkan *${hadiah} yen* dan *${exp} exp*.`, event.threadID, event.messageID)
        } else {
          api.sendMessage(`Salah *${q.soal} = ${q.jawab}*, kamu dongo banget deh.`, event.threadID, event.messageID)
        }
        return true
      }
    })
  }
}
