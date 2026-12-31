/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");

let ffmpegBin = "ffmpeg";
try { ffmpegBin = require("ffmpeg-static") || ffmpegBin; } catch {}

function jalanin(args) {
  return new Promise((resolve, reject) => {
    execFile(ffmpegBin, args, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr?.slice(-300) || err.message));
      else resolve();
    });
  });
}

async function tambahPack(buffer, pack, author) {
  const { Image } = require("node-webpmux");
  const img = new Image();
  await img.load(buffer);
  const json = {
    "sticker-pack-id": "com.kiyopon.vstiker",
    "sticker-pack-name": pack,
    "sticker-pack-publisher": author,
    "emojis": ["🎬"]
  };
  const exifAttr = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  const jsonBuffer = Buffer.from(JSON.stringify(json), "utf8");
  const exif = Buffer.concat([exifAttr, jsonBuffer]);
  exif.writeUIntLE(jsonBuffer.length, 14, 4);
  img.exif = exif;
  return await img.save(null);
}

module.exports = {
  hady: {
    nama: "vstiker",
    kuldown: 20,
    peran: 0,
    penulis: "Hady Zen",
    tutor: "<balas video> (max 25 detik)",
    kategori: "fun",
    harga: 4
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const media = event.repliedMedia || event.media;
    if (!media) {
      return api.sendMessage("Balas *video* buat jadi stiker, pakai *,sstiker* buat stiker bersuara.", threadID, messageID);
    }

    const isVideo = media.type?.includes("video") || media.mimetype?.includes("video") || media.mimetype?.includes("mp4");
    if (!isVideo) {
      return api.sendMessage("Harus video ya, kalau foto pakai *,stiker* aja.", threadID, messageID);
    }

    const userData = getData(event.senderID);
    if (!userData || (userData.yen || 0) < 4) {
      return api.sendMessage("Yen kamu tidak cukup, butuh *4 yen* buat bikin stiker video.", threadID, messageID);
    }

    const inputPath = path.join(os.tmpdir(), `vstiker-${Date.now()}.mp4`);
    const outputPath = path.join(os.tmpdir(), `vstiker-${Date.now()}.webp`);
    const percobaan = [
      { fps: 10, quality: 45 },
      { fps: 8, quality: 32 },
      { fps: 6, quality: 22 },
      { fps: 5, quality: 15 }
    ];

    try {
      fs.writeFileSync(inputPath, media.buffer);
      let stickerBuffer = null;
      for (const p of percobaan) {
        await jalanin([
          "-y", "-i", inputPath,
          "-t", "25",
          "-vf", `scale=512:512:force_original_aspect_ratio=decrease,fps=${p.fps},pad=512:512:-1:-1:color=white@0.0`,
          "-vcodec", "libwebp",
          "-lossless", "0",
          "-q:v", String(p.quality),
          "-loop", "0",
          "-preset", "default",
          "-an",
          "-vsync", "0",
          outputPath
        ]);
        stickerBuffer = fs.readFileSync(outputPath);
        if (stickerBuffer.length <= 950 * 1024) break;
      }

      if (!stickerBuffer || stickerBuffer.length > 950 * 1024) {
        return api.sendMessage("Videonya terlalu berat buat stiker, coba video yang lebih pendek.", threadID, messageID);
      }

      try {
        stickerBuffer = await tambahPack(stickerBuffer, "vstiker", "Kiyopon");
      } catch (e) {
        console.error("[vstiker] gagal tambah pack:", e.message);
      }

      await api.sendMessage({ sticker: stickerBuffer }, threadID, messageID);
      setUser(event.senderID, "yen", (userData.yen || 0) - 4);
    } catch (e) {
      return api.sendMessage(`Gagal bikin stiker video: ${e.message}`, threadID, messageID);
    } finally {
      try { fs.unlinkSync(inputPath); } catch {}
      try { fs.unlinkSync(outputPath); } catch {}
    }
  }
};