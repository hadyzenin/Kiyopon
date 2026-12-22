module.exports = {
  hady: {
    nama: "pay",
    penulis: "Hady Zen",
    kuldown: 30,
    peran: 0,
    tutor: "<tag/reply> <jumlah>",
    kategori: "game",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const senderID = event.senderID;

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

    let targetID = event.isReply ? event.repliedSender : null;

    if (!targetID) {
      targetID = cariMentionedJid(event);
    }

    let targetData = targetID ? getData(targetID) : null;
    let realTargetID = targetID;

    if (!targetData && !targetID) {
      const tagNama = args.slice(0, -1).join(" ").replace(/^@/, "").trim();
      if (tagNama) {
        const all = getData();
        for (const id in all) {
          const dbNama = String(all[id].nama || "").toLowerCase();
          if (dbNama === tagNama.toLowerCase() || dbNama.includes(tagNama.toLowerCase()) || tagNama.toLowerCase().includes(dbNama)) {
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
      return api.sendMessage("*Tag* atau *balas pesan* orangnya, contoh: *,pay @hady 10* atau balas chat dia pakai *.pay 10*", event.threadID, event.messageID);
    }

    const normalize = (id) => String(id).replace(/[^0-9]/g, "");
    if (normalize(realTargetID) === normalize(senderID)) {
      return api.sendMessage("Kamu tidak bisa mengirim yen ke diri sendiri.", event.threadID, event.messageID);
    }

    const duit = parseInt(args[args.length - 1], 10);
    if (isNaN(duit) || duit <= 0) {
      return api.sendMessage("Jumlah yen harus angka valid, contoh *.pay @hady 10*.", event.threadID, event.messageID);
    }

    const senderData = getData(senderID);
    if (!senderData || senderData.yen < duit) {
      return api.sendMessage(`Saldo kamu gak cukup, kamu cuma punya *${senderData ? senderData.yen : 0} yen*.`, event.threadID, event.messageID);
    }

    setUser(senderID, "yen", senderData.yen - duit);
    setUser(realTargetID, "yen", targetData.yen + duit);

    return api.sendMessage(
      `Berhasil transfer *${duit} yen* ke *${targetData.nama}*`,
      event.threadID,
      event.messageID
    );
  }
};
