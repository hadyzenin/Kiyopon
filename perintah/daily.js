const moment = require('moment-timezone');

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = { durasiSesi: 60 * 1000 }

module.exports = {
  hady: {
    nama: "daily",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<reply>",
    kategori: "game"
  },
  Ayanokoji: async function ({ api, event, getData, setUser }) {
    const hady = moment.tz("Asia/Jakarta").format("YYYY-MM-DD")
    const data = getData(event.senderID) || {}

    if (data.daily === hady) {
      api.sendMessage("Kamu sudah mengklaim hadiah harian.", event.threadID, event.messageID)
      return
    }

    const teks =
      `🎁 *DAILY*\n\n` +
      `*Yen* dapet 20 yen\n` +
      `*Exp* dapet 100 exp\n\n` +
      `Balas pesan ini dengan *yen* atau *exp*.`

    const info = await api.sendMessage(teks, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSesi)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const jawaban = (text || "").trim().toLowerCase().split(/\s+/)[0]
        const dataNow = getData(event.senderID) || {}

        if (dataNow.daily === hady) {
          api.sendMessage("Kamu sudah mengklaim hadiah harian.", event.threadID, event.messageID)
          return true
        }

        if (jawaban === "yen") {
          setUser(event.senderID, "yen", (dataNow.yen || 0) + 20)
          setUser(event.senderID, "daily", hady)
          api.sendMessage("Kamu berhasil mengklaim *20 yen*.", event.threadID, event.messageID)
          return true
        }

        if (jawaban === "exp") {
          setUser(event.senderID, "exp", (dataNow.exp || 0) + 100)
          setUser(event.senderID, "daily", hady)
          api.sendMessage("Kamu berhasil mengklaim *100 exp*.", event.threadID, event.messageID)
          return true
        }

        api.sendMessage("Pilihan gak ada, klaim di batalkan.", event.threadID, event.messageID)
        return false
      }
    })
  }
      }
