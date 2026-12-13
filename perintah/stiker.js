const { Sticker } = require("wa-sticker-formatter");

module.exports = {
    hady: {
        nama: "stiker",
        kuldown: 20,
        peran: 0,
        penulis: "Hady Zen",
        tutor: "<balas foto/video>",
        kategori: "fun",
        harga: 2
    },
    Ayanokoji: async function ({ api, event, args, getData, setUser }) {
        const { threadID, messageID } = event;
        const media = event.repliedMedia || event.media;
        if (!media) {
            return api.sendMessage("Balas *foto/video* yang mau dijadikan stiker.", threadID, messageID);
        }

        const userData = getData(event.senderID);
        if (!userData || (userData.yen || 0) < 2) {
            return api.sendMessage("Yen kamu tidak cukup, butuh *2 yen* buat bikin stiker.", threadID, messageID);
        }

        const isVideo = media.type?.includes('video') || media.mimetype?.includes('video') || media.mimetype?.includes('mp4');

        try {
            if (isVideo) {
                await api.sendSticker(media.buffer, threadID, messageID, true);
            } else {
                const sticker = new Sticker(media.buffer, {
                    pack: "stiker",
                    author: "Kiyopon",
                    type: "full",
                    quality: 100
                });
                const stickerBuffer = await sticker.toBuffer();

                try {
                    await api.sendMessage({ sticker: stickerBuffer }, threadID, messageID);
                } catch {
                    await api.sendMessage({ attachment: stickerBuffer, type: "sticker" }, threadID, messageID);
                }
            }

            setUser(event.senderID, 'yen', (userData.yen || 0) - 2);

        } catch (e) {
            console.log("STIKER ERROR:", e);
            await api.sendSticker(media.buffer, threadID, messageID, isVideo);
            setUser(event.senderID, 'yen', (userData.yen || 0) - 2);
        }
    }
};
