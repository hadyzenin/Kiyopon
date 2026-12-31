/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const { Sticker } = require("wa-sticker-formatter");

module.exports = {
  hady: {
    nama: "stiker",
    kuldown: 20,
    peran: 0,
    penulis: "Hady Zen",
    tutor: "<balas foto>",
    kategori: "fun",
    harga: 2
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const { threadID, messageID } = event;
    const media = event.repliedMedia || event.media;
    if (!media) {
      return api.sendMessage("Balas *foto* buat jadi stiker, pakai *,sstiker* buat stiker bersuara.", threadID, messageID);
    }

    const isVideo = media.type?.includes("video") || media.mimetype?.includes("video") || media.mimetype?.includes("mp4");
    if (isVideo) {
      return api.sendMessage("Ini khusus foto, video pakai *,vstiker* atau *,sstiker* kalau mau ada suaranya.", threadID, messageID);
    }

    const isFoto = media.type?.includes("image") || media.mimetype?.includes("image");
    if (!isFoto) {
      return api.sendMessage("Harus foto ya, bukan file lain.", threadID, messageID);
    }

    const userData = getData(event.senderID);
    if (!userData || (userData.yen || 0) < 2) {
      return api.sendMessage("Yen kamu tidak cukup, butuh *2 yen* buat bikin stiker.", threadID, messageID);
    }

    try {
      const sticker = new Sticker(media.buffer, {
        pack: "stiker",
        author: "Kiyopon",
        type: "full",
        quality: 100
      });
      const stickerBuffer = await sticker.toBuffer();
      await api.sendMessage({ sticker: stickerBuffer }, threadID, messageID);
      setUser(event.senderID, "yen", (userData.yen || 0) - 2);
    } catch (e) {
      return api.sendMessage(`Gagal bikin stiker: ${e.message}`, threadID, messageID);
    }
  }
};