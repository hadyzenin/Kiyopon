const path = require("node:path");
const fs = require("node:fs");

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const BIAYA_TRADE = 10;
const DURASI_KONFIR = 60 * 1000;

const JENIS = {
  ba:   { file: "ba.json",   label: "BA",   unlock: ",ba unlock" },
  arkn: { file: "arkn.json", label: "Arkn", unlock: ",arkn unlock" },
  fish: { file: "fish.json", label: "Fish", unlock: null }
};

module.exports = {
  hady: {
    nama: "trade",
    penulis: "Hady Zen",
    kuldown: 15,
    peran: 0,
    tutor: "<ba/arkn/fish> <id> <tag/reply> | reply yes/no",
    kategori: "alat",
    harga: 10
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const senderID = String(event.senderID);
    const reply = (msg) => api.sendMessage(msg, event.threadID, event.messageID);

    function cariMentionedJid(obj, depth = 0) {
      if (!obj || typeof obj !== "object" || depth > 5) return null;
      if (Array.isArray(obj.mentionedJid) && obj.mentionedJid.length > 0) return obj.mentionedJid[0];
      if (Array.isArray(obj.mentionedJids) && obj.mentionedJids.length > 0) return obj.mentionedJids[0];
      if (Array.isArray(obj.mentions) && obj.mentions.length > 0) {
        const m = obj.mentions[0];
        return typeof m === "string" ? m : (m.id || m.jid || m);
      }
      for (const k in obj) {
        const r = cariMentionedJid(obj[k], depth + 1);
        if (r) return r;
      }
      return null;
    }

    const getYen = (uid = senderID) => {
      const d = typeof getData === "function" ? getData(uid) : null;
      return Number(d?.yen ?? d?.money ?? 0) || 0;
    };
    const setYen = (nilai, uid = senderID) => {
      if (typeof setUser === "function") return setUser(uid, "yen", nilai);
    };

    const loadData = (jenis) => {
      try {
        const isi = fs.readFileSync(path.join(BASE_DIR, JENIS[jenis].file), "utf8");
        if (isi.trim().length > 0) return JSON.parse(isi);
      } catch {}
      return {};
    };
    const saveData = (jenis, data) => {
      try {
        fs.mkdirSync(BASE_DIR, { recursive: true });
        fs.writeFileSync(path.join(BASE_DIR, JENIS[jenis].file), JSON.stringify(data), "utf8");
      } catch {}
    };

    let jenis = (args[0] || "").toLowerCase();
    let sisaArgs = args.slice(1);
    if (!JENIS[jenis]) {
      jenis = "ba";
      sisaArgs = args;
    }
    const itemID = (sisaArgs[0] || "").toLowerCase();
    if (!itemID) {
      return reply(
        "Caranya:\n" +
        "*,trade ba 01 @hady*\n" +
        "*,trade arkn 01 @hady*\n" +
        "*,trade fish 39 @hady*\n" +
        "atau *balas chat* orangnya sambil nulis perintahnya."
      );
    }

    let targetID = event.isReply ? event.repliedSender : null;
    if (!targetID) targetID = cariMentionedJid(event);
    if (!targetID) {
      return reply("*Tag* atau *balas chat* orangnya, contoh *,trade ba 01 @hady* atau *balas chat* sambil *,trade ba 01*.");
    }

    const targetData = getData(targetID) || {};
    const realTargetID = String(targetID);

    const normalize = (id) => String(id).replace(/[^0-9]/g, "");
    if (normalize(realTargetID) === normalize(senderID)) {
      return reply("Gak bisa trade ke diri sendiri.");
    }

    const targetName = targetData.nama || targetData.name || "User";

    function cariItem(data) {
      if (jenis === "fish") {
        const inv = data[senderID]?.inv || {};
        for (const [kunci, ikan] of Object.entries(inv)) {
          if (String(ikan.id) !== itemID) continue;
          return { kunci, item: ikan, nama: `${ikan.nama} ${"★".repeat(ikan.bintang || 1)}`, locked: false };
        }
        return null;
      }
      const list = Array.isArray(data[senderID]) ? data[senderID] : [];
      const item = list.find(i => String(i.id).toLowerCase() === itemID);
      if (!item) return null;
      return { item, nama: item.nama, locked: !!item.locked };
    }

    const awal = cariItem(loadData(jenis));
    if (!awal) {
      return reply(jenis === "fish"
        ? "Kamu gak punya ikan itu, *mancing* dulu sana."
        : "Kamu gak punya kartu itu, *gacha* dulu sana.");
    }
    if (awal.locked) return reply(`Kartunya terkunci, buka dulu pakai *${JENIS[jenis].unlock}*.`);
    if (getYen() < BIAYA_TRADE) return reply(`Kamu butuh *${BIAYA_TRADE} yen* buat trade.`);

    const teks =
      `*TRADE ${JENIS[jenis].label.toUpperCase()}*\n\n` +
      `${jenis === "fish" ? "Ikan" : "Kartu"}: *${awal.nama}* (ID ${itemID})\n` +
      `Ke: *${targetName}*\n` +
      `Biaya: *${BIAYA_TRADE} yen*\n\n` +
      `*Balas* pesan ini dengan *yes* buat konfirmasi dan *no* buat batal, waktu tunggu *1 menit*.\n`;

    const info = await api.sendMessage(teks, event.threadID, event.messageID);
    const msgID = info?.key?.id;
    if (!msgID) return;

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), DURASI_KONFIR);
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + DURASI_KONFIR,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const jawaban = (text || "").trim().toLowerCase();
        if (jawaban !== "yes" && jawaban !== "no") {
          api.sendMessage("Pilihan gak ada, trade dibatalkan. ", event.threadID, event.messageID);
          return false;
        }
        clearTimeout(timeoutId);
        if (jawaban === "no") {
          api.sendMessage(`Trade *${awal.nama}* dibatalkan.`, event.threadID, event.messageID);
          return true;
        }

        const yenNow = getYen();
        if (yenNow < BIAYA_TRADE) {
          api.sendMessage(`Yen lu gak cukup, butuh *${BIAYA_TRADE} yen* buat trade. Trade dibatalkan.`, event.threadID, event.messageID);
          return true;
        }

        const dataNow = loadData(jenis);
        const ketemu = cariItem(dataNow);
        if (!ketemu) {
          api.sendMessage("Itemnya udah gak ada di *inventaris* mu, trade *dibatalkan*.", event.threadID, event.messageID);
          return true;
        }
        if (ketemu.locked) {
          api.sendMessage(`Kartunya *terkunci*, buka dulu pakai *${JENIS[jenis].unlock}*, trade *dibatalkan*.`, event.threadID, event.messageID);
          return true;
        }

        if (jenis === "fish") {
          const ikan = ketemu.item;
          const jumlah = Number(ikan.jumlah) || 1;
          const beratSatu = Math.round((Number(ikan.totalBerat) || 0) / jumlah * 10) / 10;
          const hargaSatu = Math.round((Number(ikan.totalHarga) || 0) / jumlah);

          if (jumlah <= 1) {
            delete dataNow[senderID].inv[ketemu.kunci];
          } else {
            ikan.jumlah = jumlah - 1;
            ikan.totalBerat = Math.round(((Number(ikan.totalBerat) || 0) - beratSatu) * 10) / 10;
            ikan.totalHarga = Math.max(0, (Number(ikan.totalHarga) || 0) - hargaSatu);
          }

          if (!dataNow[realTargetID]) dataNow[realTargetID] = { inv: {} };
          if (!dataNow[realTargetID].inv) dataNow[realTargetID].inv = {};
          const punyaTarget = dataNow[realTargetID].inv[ketemu.kunci];
          if (punyaTarget) {
            punyaTarget.jumlah = (Number(punyaTarget.jumlah) || 0) + 1;
            punyaTarget.totalBerat = Math.round(((Number(punyaTarget.totalBerat) || 0) + beratSatu) * 10) / 10;
            punyaTarget.totalHarga = (Number(punyaTarget.totalHarga) || 0) + hargaSatu;
          } else {
            dataNow[realTargetID].inv[ketemu.kunci] = {
              id: ikan.id,
              nama: ikan.nama,
              bintang: ikan.bintang,
              jumlah: 1,
              totalBerat: beratSatu,
              totalHarga: hargaSatu
            };
          }
        } else {
          const idx = dataNow[senderID].findIndex(i => String(i.id).toLowerCase() === itemID);
          const kartuPindah = dataNow[senderID].splice(idx, 1)[0];
          kartuPindah.locked = false;
          if (!dataNow[realTargetID]) dataNow[realTargetID] = [];
          dataNow[realTargetID].push(kartuPindah);
        }

        setYen(yenNow - BIAYA_TRADE);
        saveData(jenis, dataNow);
        api.sendMessage(`Berhasil mengirim *${ketemu.nama} (ID ${itemID})* ke *${targetName}* dengan biaya *${BIAYA_TRADE} yen*.`, event.threadID, event.messageID);
        return true;
      }
    });
  }
};
