const wiki = require("wikijs");

module.exports = {
    hady: {
        nama: "wiki",
        penulis: "Hady Zen",
        kuldown: 25,
        peran: 0,
        tutor: "<cari>",
        kategori: "media",
        harga: 2
    },
    Ayanokoji: async function ({ api, event, args, getData, setUser, setData }) {
        const input = args.join(" ").trim();

        if (!input) {
            return api.sendMessage("Masukkan yang ingin kamu cari, contoh: *.wiki prabowo*", event.threadID, event.messageID);
        }

        const userData = getData(event.senderID);
        if (!userData || (userData.yen || 0) < 2) {
            return api.sendMessage("Yen kamu tidak cukup, butuh *2 yen* buat cari di Wikipedia.", event.threadID, event.messageID);
        }

        try {
            const wikipedia = wiki.default({
                apiUrl: "https://id.wikipedia.org/w/api.php"
            });

            const page = await wikipedia.find(input);
            const summary = await page.summary();

            if (setUser) setUser(event.senderID, "yen", (userData.yen || 0) - 2);
            if (setData) setData(event.senderID, { yen: (userData.yen || 0) - 2 });

            return api.sendMessage("📖 *WIKIPEDIA* \n\n" + summary, event.threadID, event.messageID);
        } catch (e) {
            return api.sendMessage("Tidak ada hasil ditemukan.", event.threadID, event.messageID);
        }
    }
};
