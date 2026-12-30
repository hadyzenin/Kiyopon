const fs = require("node:fs");
const path = require("node:path");

module.exports = {
  hady: {
    nama: "restart",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 2,
    tutor: "",
    kategori: "admin"
  },
  Ayanokoji: async function ({ api, event }) {
    const file = path.join(__dirname, "..", "hady-zen", "restart.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ threadID: event.threadID, at: Date.now() }));
    await api.sendMessage("🔄 Kiyopon dimulai ulang...", event.threadID, event.messageID);
    setTimeout(() => process.exit(1), 1000);
  }
};