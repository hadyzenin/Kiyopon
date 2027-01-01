const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

async function ambilTiktok(url) {
  const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`, {
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!res.ok) throw new Error("API error " + res.status);
  const json = await res.json();
  if (json.code !== 0 || !json.data) throw new Error(json.msg || "Konten gak ketemu");
  return json.data;
}

async function downloadKe(url, namaFile) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error("Gagal download " + res.status);
  const tmpPath = path.join(CACHE_DIR, namaFile);
  fs.writeFileSync(tmpPath, Buffer.from(await res.arrayBuffer()));
  return tmpPath;
}

module.exports = {
  hady: {
    nama: "tiktok",
    penulis: "Hady Zen",
    kuldown: 20,
    peran: 0,
    tutor: "<link>",
    kategori: "media",
    harga: 5
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const BIAYA = 5;
    const url = args.find(a => /tiktok\.com/i.test(a));
    if (!url) return api.sendMessage("Masukin link TikTok-nya.", threadID, messageID);

    const yen = getData(event.senderID)?.yen || 0;
    if (yen < BIAYA) return api.sendMessage(`Yen kamu gak cukup, butuh *${BIAYA} yen* buat pakai tiktok.`, threadID, messageID);

    const tmpFiles = [];
    try {
      const data = await ambilTiktok(url);

      if (data.images?.length) {
        for (let i = 0; i < data.images.length; i++) {
          tmpFiles.push(await downloadKe(data.images[i], `tik_${event.senderID}_${Date.now()}_${i}.jpg`));
        }
        if (tmpFiles.length === 1) {
          await api.sendMessage({ image: { url: tmpFiles[0] }, caption: teks }, threadID, messageID);
        } else {
          const album = await api.sendMessage({ album: { expectedImageCount: tmpFiles.length, expectedVideoCount: 0 } }, threadID, messageID);
          for (let i = 0; i < tmpFiles.length; i++) {
            await api.sendMessage({
              image: { url: tmpFiles[i] },
              ...(i === 0 ? { caption: `${teks}` } : {}),
              ...(album?.key ? { albumParentKey: album.key } : {})
            }, threadID);
          }
        }
      } else {
        const videoUrl = data.hdplay || data.play;
        if (!videoUrl) throw new Error("Link video kosong");
        const tmpPath = await downloadKe(videoUrl, `tiktok_${event.senderID}_${Date.now()}.mp4`);
        tmpFiles.push(tmpPath);
        await api.sendMessage({ video: { url: tmpPath } }, threadID, messageID);
      }

      setUser(event.senderID, "yen", (getData(event.senderID)?.yen || 0) - BIAYA);
    } catch (e) {
      return api.sendMessage(`Error: ${e.message}`, threadID, messageID);
    } finally {
      if (tmpFiles.length) setTimeout(() => tmpFiles.forEach(f => { try { fs.unlinkSync(f); } catch {} }), 10000);
    }
  }
};