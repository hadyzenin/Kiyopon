const axios = require("axios");

module.exports = {
    hady: {
        nama: "trans",
        penulis: "Hady Zen",
        kuldown: 15,
        peran: 0,
        tutor: "<bahasa> <teks/balas pesan>",
        kategori: "media",
        harga: 1
    },
    Ayanokoji: async function ({ api, event, args, getData, setUser, setData }) {
        const replyText = event.messageReply?.body
            || event.messageReply?.text
            || event.repliedMessage?.body
            || event.repliedMessage?.text
            || event.repliedText
            || event.quote?.body
            || "";

        let basa = args[0];
        let teks = args.slice(1).join(" ");

        if (event.isReply && replyText && args.length === 1) {
            basa = args[0];
            teks = replyText;
        }

        if (event.isReply && replyText && args.length === 0) {
            basa = "id";
            teks = replyText;
        }

        if (!basa || !teks) {
            return api.sendMessage("Gunakan .*tr <kode bahasa> <teks/balas pesan>*.", event.threadID, event.messageID);
        }

        const userData = getData(event.senderID);
        if (!userData || (userData.yen || 0) < 1) {
            return api.sendMessage("Yen kamu tidak cukup, butuh *1 yen* buat translate.", event.threadID, event.messageID);
        }

        const target = basa.includes("-") ? basa.split("-").pop() : basa;

        const deteksiBahasa = async (text) => {
            try {
                const r = await axios.post("https://translate.argosopentech.com/detect", { q: text }, { timeout: 8000 });
                if (r.data?.[0]?.language) return r.data[0].language;
            } catch {}
            try {
                const r = await axios.post("https://libretranslate.de/detect", { q: text }, { timeout: 8000 });
                if (r.data?.[0]?.language) return r.data[0].language;
            } catch {}
            if (/^(aku|kamu|dia|kita|mereka|yang|dan|ini|itu|tidak|bisa|mau|lagi|udah|sudah)\b/i.test(text)) return "id";
            return "en";
        };

        const potongYen = () => {
            if (setUser) setUser(event.senderID, "yen", (userData.yen || 0) - 1);
            if (setData) setData(event.senderID, { yen: (userData.yen || 0) - 1 });
        };

        try {
            const source = await deteksiBahasa(teks);
            const respon = await axios.get("https://api.mymemory.translated.net/get", {
                params: { q: teks, langpair: `${source}|${target}` },
                timeout: 10000
            });
            const hasil = respon.data?.responseData?.translatedText;
            if (!hasil || respon.data?.responseStatus !== 200) throw new Error("MyMemory gagal");
            potongYen();
            return api.sendMessage("🌐 *TRANSLATE*\n\n" + hasil, event.threadID, event.messageID);
        } catch (e) {
            try {
                const gtx = await axios.get("https://translate.googleapis.com/translate_a/single", {
                    params: { client: "gtx", sl: "auto", tl: target, dt: "t", q: teks },
                    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
                    timeout: 10000
                });
                const hasil2 = gtx.data?.[0]?.map(item => item[0]).join("");
                if (hasil2) {
                    potongYen();
                    return api.sendMessage("🌐 *TRANSLATE*\n\n" + hasil2, event.threadID, event.messageID);
                }
            } catch {}
            return api.sendMessage("Gagal menerjemahkan teks.", event.threadID, event.messageID);
        }
    }
};
