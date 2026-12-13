const { Sticker } = require("wa-sticker-formatter");

module.exports = {
    hady: {
        nama: "emix",
        kuldown: 25,
        peran: 0,
        penulis: "Hady Zen",
        tutor: "<emoji1> <emoji2>",
        kategori: "fun",
        harga: 2
    },
    Ayanokoji: async function ({ api, event, args, getData, setUser }) {
        const { threadID, messageID } = event;

        const text = event.body || "";
        const emojis = text.replace(/^\S+\s+/, "").trim().split(/\s+/);
        const [emoji1, emoji2] = emojis;

        if (!emoji1 || !emoji2) {
            return api.sendMessage("Cara pakenya gink *.emix 😂 🙄*.", threadID, messageID);
        }

        const userData = getData(event.senderID);
        if (!userData || (userData.yen || 0) < 2) {
            return api.sendMessage("Yen kamu tidak cukup, butuh *2 yen* buat pakai emojimix.", threadID, messageID);
        }

        try {
            const mod = await import("emoji-mixer");
            const getEmojiMixUrl = mod.default || mod.getEmojiMixUrl;
            let imgUrl = getEmojiMixUrl(emoji1, emoji2) || getEmojiMixUrl(emoji2, emoji1);
            if (!imgUrl) return api.sendMessage("Kombinasi ini gak ada.", threadID, messageID);

            const imgRes = await fetch(imgUrl);
            const buffer = Buffer.from(await imgRes.arrayBuffer());

            const sticker = new Sticker(buffer, {
                pack: "emix",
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
            setUser(event.senderID, 'yen', (userData.yen || 0) - 2);
        } catch (e) {
            return api.sendMessage(`Error: ${e.message}`, threadID, messageID);
        }
    }
};
