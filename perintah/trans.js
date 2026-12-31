/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const axios = require("axios");

function pecahTeks(teks, max = 400) {
  const potongan = [];
  for (const baris of teks.split("\n")) {
    if (!baris.trim()) { potongan.push(""); continue; }
    let sisa = baris;
    while (sisa.length > max) {
      let potong = sisa.lastIndexOf(". ", max);
      if (potong < max * 0.5) potong = sisa.lastIndexOf(" ", max);
      if (potong < max * 0.5) potong = max;
      else potong += 1;
      potongan.push(sisa.slice(0, potong).trim());
      sisa = sisa.slice(potong).trim();
    }
    if (sisa) potongan.push(sisa);
  }
  return potongan;
}

module.exports = {
  hady: {
    nama: "trans",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<kode bahasa> <teks/balas>",
    kategori: "media",
    harga: 1
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const replyText = event.repliedText || "";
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
      return api.sendMessage("Gunakan *,trans <kode bahasa> <teks/balas pesan>*.", event.threadID, event.messageID);
    }

    const userData = getData(event.senderID);
    if (!userData || (userData.yen || 0) < 1) {
      return api.sendMessage("Yen kamu tidak cukup, butuh *1 yen* buat translate.", event.threadID, event.messageID);
    }

    const target = basa.includes("-") ? basa.split("-").pop() : basa;

    const translateSatu = async (text) => {
      try {
        const gtx = await axios.post("https://translate.googleapis.com/translate_a/single",
          new URLSearchParams({ client: "gtx", sl: "auto", tl: target, dt: "t", q: text }),
          { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }, timeout: 15000 });
        const hasil = gtx.data?.[0]?.map(item => item[0]).join("");
        if (hasil) return hasil;
      } catch {}
      const respon = await axios.get("https://api.mymemory.translated.net/get", {
        params: { q: text, langpair: `autodetect|${target}` },
        timeout: 15000
      });
      const hasil = respon.data?.responseData?.translatedText;
      if (!hasil || respon.data?.responseStatus !== 200) throw new Error("gagal");
      return hasil;
    };

    try {
      const potongan = pecahTeks(teks);
      const hasilPotongan = [];
      for (const p of potongan) {
        if (!p) { hasilPotongan.push(""); continue; }
        hasilPotongan.push(await translateSatu(p));
      }
      const hasil = hasilPotongan.join("\n").trim();
      if (!hasil) throw new Error("kosong");
      setUser(event.senderID, "yen", (userData.yen || 0) - 1);
      return api.sendMessage("🈂️ *Terjemahan*: " + hasil, event.threadID, event.messageID);
    } catch (e) {
      return api.sendMessage("Gagal menerjemahkan teks.", event.threadID, event.messageID);
    }
  }
};