module.exports = {
  hady: {
    nama: "cexp",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<jumlah yen>",
    kategori: "game",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const senderID = event.senderID;
    const data = getData(senderID);
    const yen = parseInt(args[0], 10);

    if (!data) {
      return api.sendMessage("Data kamu gak ketemu.", event.threadID, event.messageID);
    }

    if (isNaN(yen) || yen <= 0) {
      return api.sendMessage("*CONVERT YEN KE EXP*\n\nRate: *100 yen = 50 exp*\nContoh: *.convert 100*", event.threadID, event.messageID);
    }

    if (yen % 100 !== 0) {
      return api.sendMessage("Jumlah yen harus kelipatan *100*.\nContoh: *.convert 100*, *.convert 500*", event.threadID, event.messageID);
    }

    if ((data.yen || 0) < yen) {
      return api.sendMessage(`Yen kamu gak cukup, kamu cuma punya *${(data.yen || 0).toLocaleString("id-ID")} yen*.`, event.threadID, event.messageID);
    }

    const exp = yen / 2;

    setUser(senderID, "yen", data.yen - yen);
    setUser(senderID, "exp", (data.exp || 0) + exp);

    return api.sendMessage(
      `*CONVERT BERHASIL*\n\n` +
      `-${yen.toLocaleString("id-ID")} yen\n` +
      `+${exp.toLocaleString("id-ID")} exp\n\n` +
      `Sisa yen: *${(data.yen - yen).toLocaleString("id-ID")}*\n` +
      `Total exp: *${((data.exp || 0) + exp).toLocaleString("id-ID")}*`,
      event.threadID,
      event.messageID
    );
  }
};
