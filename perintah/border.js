/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const axios = require("axios");
const { createCanvas, loadImage, registerFont } = require("canvas");

const borderList = [
  "https://dmxiaozi.uno/assets/frames/y/y1.png",
  "https://dmxiaozi.uno/assets/frames/y/y2.png",
  "https://dmxiaozi.uno/assets/frames/y/y3.png",
  "https://dmxiaozi.uno/assets/frames/y/y4.png",
  "https://dmxiaozi.uno/assets/frames/y/y5.png",
  "https://dmxiaozi.uno/assets/frames/y/y6.png",
  "https://dmxiaozi.uno/assets/frames/z/z1.png",
  "https://dmxiaozi.uno/assets/frames/z/z2.png",
  "https://dmxiaozi.uno/assets/frames/z/z3.png",
  "https://dmxiaozi.uno/assets/frames/z/z4.png",
  "https://dmxiaozi.uno/assets/frames/z/z5.png",
  "https://dmxiaozi.uno/assets/frames/z/z6.png",
  "https://dmxiaozi.uno/assets/frames/z/z7.png",
  "https://dmxiaozi.uno/assets/frames/z/z9.png"
];

let fontSiap = false;
async function siapinFont() {
  if (fontSiap) return;
  const fonts = [
    ["https://github.com/google/fonts/raw/main/apache/luckiestguy/LuckiestGuy-Regular.ttf", "LuckiestGuy"],
    ["https://github.com/google/fonts/raw/main/apache/chewy/Chewy-Regular.ttf", "Chewy"]
  ];
  for (const [url, family] of fonts) {
    const p = path.join(os.tmpdir(), family + ".ttf");
    try {
      if (!fs.existsSync(p)) {
        const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 });
        fs.writeFileSync(p, Buffer.from(r.data));
      }
      registerFont(p, { family });
    } catch {}
  }
  fontSiap = true;
}

function kotakBulat(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

module.exports = {
  hady: {
    nama: "border",
    kuldown: 5,
    peran: 0,
    penulis: "Hady Zen",
    tutor: "<list/pasang/lepas>",
    kategori: "alat",
    harga: 10
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const sub = (args[0] || "").toLowerCase();

    if (sub === "list") {
      try {
        await siapinFont();
        const kolom = 5, sel = 230, gap = 18, pad = 36, header = 140, label = 52;
        const baris = Math.ceil(borderList.length / kolom);
        const W = pad * 2 + kolom * sel + (kolom - 1) * gap;
        const H = header + baris * (sel + label) + (baris - 1) * gap + pad;
        const canvas = createCanvas(W, H);
        const ctx = canvas.getContext("2d");

        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#241038");
        bg.addColorStop(1, "#12081f");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.textAlign = "center";
        ctx.font = "84px LuckiestGuy, sans-serif";
        ctx.lineWidth = 10;
        ctx.strokeStyle = "#3b1470";
        ctx.strokeText("Kiyopon Border", W / 2, 98);
        const grad = ctx.createLinearGradient(W / 2 - 320, 0, W / 2 + 320, 0);
        grad.addColorStop(0, "#c084fc");
        grad.addColorStop(0.5, "#f0abfc");
        grad.addColorStop(1, "#818cf8");
        ctx.fillStyle = grad;
        ctx.fillText("Kiyopon Border", W / 2, 98);

        const gambar = await Promise.all(borderList.map(u => loadImage(u).catch(() => null)));
        gambar.forEach((img, i) => {
          const x = pad + (i % kolom) * (sel + gap);
          const y = header + Math.floor(i / kolom) * (sel + label + gap);
          ctx.fillStyle = "rgba(255,255,255,0.05)";
          kotakBulat(ctx, x, y, sel, sel + label - 8, 24);
          ctx.fill();
          ctx.strokeStyle = "rgba(192,132,252,0.35)";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#1d0f30";
          ctx.beginPath();
          ctx.arc(x + sel / 2, y + sel / 2, sel / 2 - 28, 0, Math.PI * 2);
          ctx.fill();
          if (img) ctx.drawImage(img, x + 12, y + 12, sel - 24, sel - 24);

          const teks = `border ${i + 1}`;
          ctx.font = "27px Chewy, sans-serif";
          const tw = ctx.measureText(teks).width + 38;
          ctx.fillStyle = "#7c3aed";
          kotakBulat(ctx, x + sel / 2 - tw / 2, y + sel + 2, tw, 38, 19);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillText(teks, x + sel / 2, y + sel + 30);
        });

        return api.sendMessage({
          image: canvas.toBuffer("image/png"),
          caption: "Pasang pakai *,border pasang <nomor>* (10 yen)"
        }, threadID, messageID);
      } catch (e) {
        return api.sendMessage(`Gagal bikin list border: ${e.message}`, threadID, messageID);
      }
    }

    if (sub === "pasang" || sub === "lepas") {
      const userData = getData(event.senderID);
      if (!userData || (userData.yen || 0) < 10) {
        return api.sendMessage("Yen kamu tidak cukup, butuh *10 yen*.", threadID, messageID);
      }
      if (sub === "pasang") {
        const id = parseInt(args[1]);
        if (!id || id < 1 || id > borderList.length) {
          return api.sendMessage(`Nomornya 1 sampai ${borderList.length}, lihat dulu pakai *,border list*.`, threadID, messageID);
        }
        setUser(event.senderID, "border", borderList[id - 1]);
        setUser(event.senderID, "yen", (userData.yen || 0) - 10);
        return api.sendMessage(`*Border ${id}* terpasang, biayanya *10 yen*.`, threadID, messageID);
      }
      setUser(event.senderID, "border", null);
      setUser(event.senderID, "yen", (userData.yen || 0) - 10);
      return api.sendMessage("Border dilepas, biayanya *10 yen*.", threadID, messageID);
    }

    return api.sendMessage("*BORDER* | ,border list | ,border pasang <nomor> | ,border lepas", threadID, messageID);
  }
};