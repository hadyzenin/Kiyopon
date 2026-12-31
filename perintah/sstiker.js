/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

try {
  const ffmpegPath = require("ffmpeg-static");
  if (ffmpegPath) process.env.PATH = path.dirname(ffmpegPath) + path.delimiter + process.env.PATH;
} catch {}
try {
  const ffprobePath = require("ffprobe-static").path;
  if (ffprobePath) process.env.PATH = path.dirname(ffprobePath) + path.delimiter + process.env.PATH;
} catch {}

module.exports = {
  hady: {
    nama: "sstiker",
    kuldown: 20,
    peran: 0,
    penulis: "Hady Zen",
    tutor: "<balas video bersuara> (max 5 detik)",
    kategori: "fun",
    harga: 4
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const media = event.repliedMedia || event.media;
    if (!media) {
      return api.sendMessage("Balas *video bersuara* yang mau dijadikan stiker sound.", threadID, messageID);
    }

    const isVideo = media.type?.includes("video") || media.mimetype?.includes("video") || media.mimetype?.includes("mp4");
    if (!isVideo) {
      return api.sendMessage("Harus video ya, soalnya suaranya diambil dari video itu.", threadID, messageID);
    }

    const userData = getData(event.senderID);
    if (!userData || (userData.yen || 0) < 4) {
      return api.sendMessage("Yen kamu tidak cukup, butuh *4 yen* buat bikin stiker sound.", threadID, messageID);
    }

    if (!api.sock) {
      return api.sendMessage("api.sock kosong, tambahin sock, di const api file utama terus restart bot.", threadID, messageID);
    }

    const filePath = path.join(os.tmpdir(), `sstiker-${Date.now()}.mp4`);
    try {
      const { sendSoundSticker } = await import("wa-sound-sticker");
      fs.writeFileSync(filePath, media.buffer);
      await sendSoundSticker(api.sock, threadID, {
        filePath,
        useVideoAudio: true,
        fit: "cover",
        packName: "sstiker",
        publisher: "Kiyopon",
        emojis: ["🔊"],
        quoted: { key: event.key, message: event.message }
      });
      setUser(event.senderID, "yen", (userData.yen || 0) - 4);
    } catch (e) {
      return api.sendMessage(`Gagal bikin stiker sound: ${e.message}`, threadID, messageID);
    } finally {
      try { fs.unlinkSync(filePath); } catch {}
    }
  }
};