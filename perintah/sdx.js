const axios = require("axios")
const crypto = require("node:crypto")

const FB = "https://hady-c34e8-default-rtdb.asia-southeast1.firebasedatabase.app"
const WEB = "https://hady-sdx.vercel.app"

module.exports = {
  hady: {
    nama: "sdx",
    penulis: "Hady Zen",
    kuldown: 100,
    peran: 0,
    tutor: "",
    kategori: "game",
    harga: 0
  },
  Ayanokoji: async function ({ api, event }) {
    try {
      const token = crypto.randomBytes(16).toString("hex")
      await axios.put(`${FB}/sdx/tokens/${token}.json`, {
        id: event.senderID,
        exp: Date.now() + 10 * 60 * 1000
      })
      api.sendMessage(`*Kiyopon Sdx*\n\n*100* skor *2* yen\nLink berlaku 10 menit\nBuka buat main:\n${WEB}/?token=${token}`, event.threadID, event.messageID)
    } catch (e) {
      api.sendMessage("Error: " + e.message, event.threadID, event.messageID)
    }
  }
}
