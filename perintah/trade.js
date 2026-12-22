const path = require("node:path");
const fs = require("node:fs");

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const DATA_PATH = path.join(BASE_DIR, "ba.json");
const BIAYA_TRADE = 10;
const DURASI_KONFIR = 60 * 1000;

module.exports = {
  hady: {
    nama: "trade",
    penulis: "Hady Zen",
    kuldown: 15,
    peran: 0,
    tutor: "<id> <tag/reply> | reply y/g",
    kategori: "GAME",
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

    const loadData = () => {
      try {
        const fileData = fs.readFileSync(DATA_PATH, "utf8");
        if (fileData.trim().length > 0) return JSON.parse(fileData);
      } catch {}
      return {};
    };
    const saveData = (data) => {
      try { fs.mkdirSync(BASE_DIR, { recursive: true }); fs.writeFileSync(DATA_PATH, JSON.stringify(data), "utf8"); } catch {}
    };

    const cardID = (args[0] || "").toLowerCase();
    if (!cardID) return reply("Caranya *,trade 01 @hady* atau *balas chat* pakai *,trade 01*.");

    let targetID = event.isReply ? event.repliedSender : null;
    if (!targetID) targetID = cariMentionedJid(event);

    let targetData = targetID ? getData(targetID) : null;
    let realTargetID = targetID;

    if (!targetData && !targetID) {
      const tagNama = args.slice(1).join(" ").replace(/^@/, "").trim();
      if (tagNama) {
        const all = getData();
        for (const id in all) {
          const dbNama = String(all[id].nama || all[id].name || "").toLowerCase();
          if (dbNama && (dbNama === tagNama.toLowerCase() || dbNama.includes(tagNama.toLowerCase()) || tagNama.toLowerCase().includes(dbNama))) {
            if (dbNama.length >= 3) {
              targetData = all[id];
              realTargetID = id;
              break;
            }
          }
        }
      }
    }

    if (!targetData || !realTargetID) {
      return reply("*Tag* atau *balas chat* orangnya, contoh *,trade 01 @hady* atau *balas chat* sambil *,trade 01*.");
    }

    const normalize = (id) => String(id).replace(/[^0-9]/g, "");
    if (normalize(realTargetID) === normalize(senderID)) {
      return reply("Gak bisa trade ke diri sendiri.");
    }

    const targetName = targetData.nama || targetData.name || "User";
    realTargetID = String(realTargetID);

    const nblData = loadData();
    if (!nblData[senderID]) nblData[senderID] = [];
    const cardData = nblData[senderID].find(item => item.id === cardID);
    if (!cardData) return reply("Kamu gak punya kartu itu, *gacha* dulu sana.");
    if (cardData.locked) return reply("Kartunya terkunci, buka dulu pakai *,ba unlock*.");
    if (getYen() < BIAYA_TRADE) return reply(`Kamu butuh *${BIAYA_TRADE} yen* buat trade.`);

    const teks =
      `*TRADE*\n\n` +
      `Kartu: *${cardData.nama}* (ID ${cardData.id})\n` +
      `Ke: *${targetName}*\n` +
      `Biaya: *${BIAYA_TRADE} yen*\n\n` +
      `*Balas* pesan ini dengan *Y* buat konfirmasi dan *G* buat batal, waktu tunggu *1 menit*.\n`;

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
        if (jawaban !== "y" && jawaban !== "g") {
          api.sendMessage("Pilihan gak ada, trade dibatalkan. ", event.threadID, event.messageID);
          return false;
        }
        clearTimeout(timeoutId);
        if (jawaban === "g") {
          api.sendMessage(`Trade *${cardData.nama}* dibatalkan.`, event.threadID, event.messageID);
          return true;
        }
        const dataNow = loadData();
        if (!dataNow[senderID]) dataNow[senderID] = [];
        const yenNow = getYen();
        if (yenNow < BIAYA_TRADE) {
          api.sendMessage(`Yen lu gak cukup, butuh *${BIAYA_TRADE} yen* buat trade. Trade dibatalkan.`, event.threadID, event.messageID);
          return true;
        }
        const idx = dataNow[senderID].findIndex(item => item.id === cardID);
        if (idx === -1) {
          api.sendMessage("Kartunya udah gak ada di *inventaris* mu, trade *dibatalkan*.", event.threadID, event.messageID);
          return true;
        }
        if (dataNow[senderID][idx].locked) {
          api.sendMessage("Kartunya *terkunci*, buka dulu pakai *,ba unlock*, trade *dibatalkan*.", event.threadID, event.messageID);
          return true;
        }
        const kartuPindah = dataNow[senderID].splice(idx, 1)[0];
        kartuPindah.locked = false;
        if (!dataNow[realTargetID]) dataNow[realTargetID] = [];
        dataNow[realTargetID].push(kartuPindah);
        setYen(yenNow - BIAYA_TRADE);
        saveData(dataNow);
        api.sendMessage(`Berhasil mengirim *${kartuPindah.nama} (ID ${kartuPindah.id})* ke *${targetName}* dengan biaya *${BIAYA_TRADE} yen*.`, event.threadID, event.messageID);
        return true;
      }
    });
  }
};
