const Canvas = require("canvas");
const { Sticker } = require("wa-sticker-formatter");

module.exports = {
    hady: {
        nama: "tstiker",
        kuldown: 25,
        peran: 0,
        penulis: "Hady Zen",
        tutor: "<teks>",
        kategori: "fun",
        harga: 2
    },
    Ayanokoji: async function ({ api, event, args, getData, setUser }) {
        const { threadID, messageID } = event;
        const teks = args.join(" ").trim();
        if (!teks) {
            return api.sendMessage("Masukkan teksnya, contoh .*tstiker y*", threadID, messageID);
        }
        if (teks.length > 50) {
            return api.sendMessage("Teks terlalu panjang, maksimal *50 huruf* aja.", threadID, messageID);
        }

        const userData = getData(event.senderID);
        if (!userData || (userData.yen || 0) < 2) {
            return api.sendMessage("Yen kamu tidak cukup, butuh *2 yen* buat bikin stiker.", threadID, messageID);
        }

        const size = 512;
        const canvas = Canvas.createCanvas(size, size);
        const ctx = canvas.getContext("2d");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = "#000000";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const maxW = size - 60;
        const maxBaris = 5;
        const fontMin = 55;
        let fontSize = 170;
        let baris = [teks];

        const bungkusBiasa = (s) => {
            ctx.font = `${s}px Sans`;
            let hasil = [];
            let temp = "";
            for (const kata of teks.split(" ")) {
                const coba = temp ? temp + " " + kata : kata;
                if (ctx.measureText(coba).width > maxW && temp) {
                    hasil.push(temp);
                    temp = kata;
                } else {
                    temp = coba;
                }
            }
            if (temp) hasil.push(temp);
            return hasil;
        };

        const bungkusPotongKata = (s) => {
            ctx.font = `${s}px Sans`;
            let hasil = [];
            let temp = "";
            for (const kata of teks.split(" ")) {
                let sisa = kata;
                while (ctx.measureText(sisa).width > maxW) {
                    let potong = "";
                    for (const ch of sisa) {
                        if (ctx.measureText(potong + ch).width > maxW) break;
                        potong += ch;
                    }
                    if (!potong) potong = sisa[0];
                    if (temp) hasil.push(temp);
                    hasil.push(potong);
                    sisa = sisa.slice(potong.length);
                    temp = "";
                }
                const coba = temp ? temp + " " + sisa : sisa;
                if (ctx.measureText(coba).width > maxW && temp) {
                    hasil.push(temp);
                    temp = sisa;
                } else {
                    temp = coba;
                }
            }
            if (temp) hasil.push(temp);
            return hasil;
        };

        while (fontSize > fontMin) {
            baris = bungkusBiasa(fontSize);
            ctx.font = `${fontSize}px Sans`;
            const palingLebar = Math.max(...baris.map(b => ctx.measureText(b).width));
            const tinggiTotal = baris.length * fontSize * 1.25;
            if (baris.length <= maxBaris && palingLebar <= maxW && tinggiTotal <= size - 60) break;
            fontSize -= 5;
        }

        if (fontSize <= fontMin) {
            ctx.font = `${fontMin}px Sans`;
            const masihLebar = baris.some(b => ctx.measureText(b).width > maxW);
            if (masihLebar) {
                baris = bungkusPotongKata(fontMin);
                fontSize = fontMin;
            }
        }
        baris = baris.slice(0, maxBaris);

        ctx.font = `${fontSize}px Sans`;
        const jarak = fontSize * 1.25;
        const startY = size / 2 - ((baris.length - 1) * jarak) / 2;
        baris.forEach((b, i) => {
            ctx.fillText(b, size / 2, startY + i * jarak);
        });

        const buffer = canvas.toBuffer("image/png");

        try {
            const sticker = new Sticker(buffer, {
                pack: "tstiker",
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
        } catch (e) {
            console.log("TSTIKER ERROR:", e);
            await api.sendSticker(buffer, threadID, messageID, false);
        }

        setUser(event.senderID, 'yen', (userData.yen || 0) - 2);
    }
};
