const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const DEFAULT_BG = "https://raw.githubusercontent.com/hadyzenin/hady-link/main/media/hady3.jpg";

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = { hadiahYen: 10, hadiahExp: 15, durasiSesi: 60 * 1000 }

const SOAL = [
  { soal: "Simbol kimia oksigen?", jawaban: ["o"] },
  { soal: "Simbol kimia hidrogen?", jawaban: ["h"] },
  { soal: "Simbol kimia emas?", jawaban: ["au"] },
  { soal: "Simbol kimia perak?", jawaban: ["ag"] },
  { soal: "Simbol kimia besi?", jawaban: ["fe"] },
  { soal: "Simbol kimia tembaga?", jawaban: ["cu"] },
  { soal: "Simbol kimia natrium?", jawaban: ["na"] },
  { soal: "Simbol kimia kalium?", jawaban: ["k"] },
  { soal: "Simbol kimia kalsium?", jawaban: ["ca"] },
  { soal: "Simbol kimia karbon?", jawaban: ["c"] },
  { soal: "Simbol kimia nitrogen?", jawaban: ["n"] },
  { soal: "Simbol kimia klorin?", jawaban: ["cl"] },
  { soal: "Simbol kimia helium?", jawaban: ["he"] },
  { soal: "Simbol kimia aluminium?", jawaban: ["al"] },
  { soal: "Simbol kimia seng?", jawaban: ["zn"] },
  { soal: "Simbol kimia timbal?", jawaban: ["pb"] },
  { soal: "Simbol kimia raksa?", jawaban: ["hg"] },
  { soal: "Simbol kimia magnesium?", jawaban: ["mg"] },
  { soal: "Simbol kimia fosfor?", jawaban: ["p"] },
  { soal: "Simbol kimia belerang?", jawaban: ["s"] },
  { soal: "Simbol kimia silikon?", jawaban: ["si"] },
  { soal: "Simbol kimia fluor?", jawaban: ["f"] },
  { soal: "Simbol kimia neon?", jawaban: ["ne"] },
  { soal: "Simbol kimia argon?", jawaban: ["ar"] },
  { soal: "Simbol kimia litium?", jawaban: ["li"] },
  { soal: "Simbol kimia boron?", jawaban: ["b"] },
  { soal: "Simbol kimia nikel?", jawaban: ["ni"] },
  { soal: "Simbol kimia kobalt?", jawaban: ["co"] },
  { soal: "Simbol kimia krom?", jawaban: ["cr"] },
  { soal: "Simbol kimia mangan?", jawaban: ["mn"] },
  { soal: "Simbol kimia timah?", jawaban: ["sn"] },
  { soal: "Simbol kimia iodin?", jawaban: ["i"] },
  { soal: "Simbol kimia bromin?", jawaban: ["br"] },
  { soal: "Simbol kimia barium?", jawaban: ["ba"] },
  { soal: "Simbol kimia platinum?", jawaban: ["pt"] },
  { soal: "Simbol kimia uranium?", jawaban: ["u"] },
  { soal: "Simbol kimia tungsten?", jawaban: ["w"] },
  { soal: "Unsur dengan simbol Au?", jawaban: ["emas"] },
  { soal: "Unsur dengan simbol Fe?", jawaban: ["besi"] },
  { soal: "Unsur dengan simbol Ag?", jawaban: ["perak"] },
  { soal: "Unsur dengan simbol Cu?", jawaban: ["tembaga"] },
  { soal: "Unsur dengan simbol Na?", jawaban: ["natrium"] },
  { soal: "Unsur dengan simbol K?", jawaban: ["kalium"] },
  { soal: "Unsur dengan simbol Pb?", jawaban: ["timbal"] },
  { soal: "Unsur dengan simbol Hg?", jawaban: ["raksa", "merkuri"] },
  { soal: "Unsur dengan simbol Sn?", jawaban: ["timah"] },
  { soal: "Unsur dengan simbol W?", jawaban: ["tungsten", "wolfram"] },
  { soal: "Simbol kimia air?", jawaban: ["h2o"] },
  { soal: "Rumus kimia garam dapur?", jawaban: ["nacl"] },
  { soal: "Rumus kimia karbon dioksida?", jawaban: ["co2"] },
  { soal: "Rumus kimia karbon monoksida?", jawaban: ["co"] },
  { soal: "Rumus kimia metana?", jawaban: ["ch4"] },
  { soal: "Rumus kimia amonia?", jawaban: ["nh3"] },
  { soal: "Rumus kimia asam sulfat?", jawaban: ["h2so4"] },
  { soal: "Rumus kimia asam klorida?", jawaban: ["hcl"] },
  { soal: "Rumus kimia asam nitrat?", jawaban: ["hno3"] },
  { soal: "Rumus kimia glukosa?", jawaban: ["c6h12o6"] },
  { soal: "Rumus kimia natrium hidroksida?", jawaban: ["naoh"] },
  { soal: "Rumus kimia kalsium karbonat?", jawaban: ["caco3"] },
  { soal: "Rumus kimia hidrogen peroksida?", jawaban: ["h2o2"] },
  { soal: "Rumus kimia etanol?", jawaban: ["c2h5oh", "c2h6o"] },
  { soal: "Asam cuka rumus kimianya?", jawaban: ["ch3cooh"] },
  { soal: "Senyawa NaCl namanya?", jawaban: ["garam", "natrium klorida", "garam dapur"] },
  { soal: "Senyawa CO2 namanya?", jawaban: ["karbon dioksida"] },
  { soal: "Senyawa NH3 namanya?", jawaban: ["amonia"] },
  { soal: "Senyawa CH4 namanya?", jawaban: ["metana"] },
  { soal: "H2O terdiri dari hidrogen dan apa?", jawaban: ["oksigen"] },
  { soal: "Berapa atom hidrogen di H2O?", jawaban: ["2", "dua"] },
  { soal: "Berapa atom oksigen di CO2?", jawaban: ["2", "dua"] },
  { soal: "Berapa total atom di H2SO4?", jawaban: ["7", "tujuh"] },
  { soal: "Nomor atom hidrogen?", jawaban: ["1"] },
  { soal: "Nomor atom helium?", jawaban: ["2"] },
  { soal: "Nomor atom karbon?", jawaban: ["6"] },
  { soal: "Nomor atom nitrogen?", jawaban: ["7"] },
  { soal: "Nomor atom oksigen?", jawaban: ["8"] },
  { soal: "Nomor atom natrium?", jawaban: ["11"] },
  { soal: "Nomor atom magnesium?", jawaban: ["12"] },
  { soal: "Nomor atom aluminium?", jawaban: ["13"] },
  { soal: "Nomor atom klorin?", jawaban: ["17"] },
  { soal: "Nomor atom kalium?", jawaban: ["19"] },
  { soal: "Nomor atom kalsium?", jawaban: ["20"] },
  { soal: "Nomor atom besi?", jawaban: ["26"] },
  { soal: "Nomor atom emas?", jawaban: ["79"] },
  { soal: "pH netral itu berapa?", jawaban: ["7"] },
  { soal: "pH di bawah 7 sifatnya?", jawaban: ["asam"] },
  { soal: "pH di atas 7 sifatnya?", jawaban: ["basa"] },
  { soal: "Gas yang kita hirup buat napas?", jawaban: ["oksigen", "o2"] },
  { soal: "Gas yang dikeluarkan saat bernapas?", jawaban: ["karbon dioksida", "co2"] },
  { soal: "Gas paling banyak di udara?", jawaban: ["nitrogen"] },
  { soal: "Unsur paling ringan?", jawaban: ["hidrogen"] },
  { soal: "Unsur paling banyak di alam semesta?", jawaban: ["hidrogen"] },
  { soal: "Partikel bermuatan negatif?", jawaban: ["elektron"] },
  { soal: "Partikel bermuatan positif?", jawaban: ["proton"] },
  { soal: "Partikel tidak bermuatan di inti atom?", jawaban: ["neutron"] },
  { soal: "Pusat atom namanya?", jawaban: ["inti atom", "nukleus"] },
  { soal: "Siapa bapak tabel periodik?", jawaban: ["mendeleev", "dmitri mendeleev"] },
  { soal: "Berapa unsur di tabel periodik?", jawaban: ["118"] },
  { soal: "Logam cair di suhu ruang?", jawaban: ["raksa", "merkuri"] },
  { soal: "Unsur buat balon biar terbang?", jawaban: ["helium"] },
  { soal: "Proses tumbuhan bikin makanan?", jawaban: ["fotosintesis"] },
  { soal: "Perubahan cair jadi gas namanya?", jawaban: ["menguap", "penguapan", "evaporasi"] },
  { soal: "Perubahan gas jadi cair namanya?", jawaban: ["mengembun", "pengembunan", "kondensasi"] },
  { soal: "Perubahan padat jadi cair namanya?", jawaban: ["mencair", "meleleh"] },
  { soal: "Perubahan cair jadi padat namanya?", jawaban: ["membeku"] },
  { soal: "Perubahan padat langsung jadi gas?", jawaban: ["menyublim", "sublimasi"] },
  { soal: "Titik didih air berapa derajat Celcius?", jawaban: ["100"] },
  { soal: "Titik beku air berapa derajat Celcius?", jawaban: ["0"] },
  { soal: "Zat yang mempercepat reaksi?", jawaban: ["katalis", "katalisator"] },
  { soal: "Ion bermuatan positif namanya?", jawaban: ["kation"] },
  { soal: "Ion bermuatan negatif namanya?", jawaban: ["anion"] },
  { soal: "Ikatan karena serah terima elektron?", jawaban: ["ionik", "ikatan ionik", "ion"] },
  { soal: "Ikatan karena pakai elektron bersama?", jawaban: ["kovalen", "ikatan kovalen"] },
]

const normal = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "")

const loadSafe = async (src) => {
  try { return src ? await Canvas.loadImage(src) : null }
  catch { return null }
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

async function kirimTopKimia(api, event, getData) {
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
      kimia: data.kimia || 0,
      nama: data.nama || data.name || id,
      bg: data.bg || null
    }))
    .sort((a, b) => b.kimia - a.kimia)
    .slice(0, 10);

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
  ctx.fillText("♛", W / 2 - 218, margin + 34);
  ctx.shadowColor = "rgba(120,170,255,0.9)";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("TOP KIMIA", W / 2 + 24, margin + 34);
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

    const val = `${u.kimia.toLocaleString('id-ID')} benar`;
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
  const tmpPath = path.join(CACHE_DIR, `topkimia_${Date.now()}.png`);
  fs.writeFileSync(tmpPath, buffer);
  try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
  finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
}

module.exports = {
  hady: {
    nama: "kimia",
    penulis: "Hady Zen",
    kuldown: 15,
    peran: 0,
    tutor: "<reply>",
    kategori: "game"
  },
  Ayanokoji: async function ({ api, event, getData, setUser, args }) {
    const { threadID, messageID } = event;
    const argumen = (Array.isArray(args) ? args.join(" ") : String(args || event.body || ""))
      .trim().toLowerCase().split(/\s+/);

    if (argumen.includes("top")) {
      return kirimTopKimia(api, event, getData);
    }

    const item = SOAL[Math.floor(Math.random() * SOAL.length)]
    const teks =
      `⚗ *KIMIA*\n` +
      `─────────────────\n` +
      `${item.soal}\n` +
      `─────────────────\n` +
      `*Balas* pesan ini untuk menjawab.\n` +
      `Kesempatan  *1 kali* • Waktu  *1 menit*`
    const info = await api.sendMessage(teks, threadID, messageID)
    const msgID = info?.key?.id
    if (!msgID) return
    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSesi)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const jawaban = normal(text)
        if (item.jawaban.some(j => normal(j) === jawaban)) {
          const userData = getData(event.senderID) || {}
          setUser(event.senderID, "yen", (userData.yen || 0) + CONFIG.hadiahYen)
          setUser(event.senderID, "exp", (userData.exp || 0) + CONFIG.hadiahExp)
          setUser(event.senderID, "kimia", (userData.kimia || 0) + 1)
          api.sendMessage(`Benar, jawabannya *${item.jawaban[0].toUpperCase()}*, kamu mendapatkan *${CONFIG.hadiahYen} yen* dan *${CONFIG.hadiahExp} exp*.`, event.threadID, event.messageID)
        } else {
          api.sendMessage(`Bodo banget lu, jawaban yang benar *${item.jawaban[0].toUpperCase()}*.`, event.threadID, event.messageID)
        }
        return true
      }
    })
  }
}
