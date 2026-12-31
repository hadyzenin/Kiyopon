if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const DURASI = 60 * 1000
const BIAYA = 10

module.exports = {
  hady: {
    nama: "lovers",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<reply/kosong>",
    kategori: "alat",
    harga: 10
  },
  Ayanokoji: async function ({ api, event, getData, setUser }) {
    const senderID = event.senderID
    const targetID = event.repliedSender || null
    const data = getData(senderID) || {}
    const nama = data.nama || "Kiyopon"

    if (!targetID) {
      if (!data.lovers) {
        return api.sendMessage("Kamu lagi gak punya lovers, balas pesan buat nembak lovers.", event.threadID, event.messageID)
      }
      if ((data.yen || 0) < BIAYA) {
        return api.sendMessage(`Butuh *${BIAYA} yen* buat putus sama pasanganmu.`, event.threadID, event.messageID)
      }

      const loversID = data.lovers
      const namaLovers = getData(loversID)?.nama || String(loversID).split("@")[0]

      const teks =
        `💔 *PUTUS LOVERS*\n` +
        `─────────────────\n` +
        `*${nama}*, yakin mau putus dari *${namaLovers}*?\n` +
        `─────────────────\n` +
        `Balas pesan ini pakai *yes* buat konfirmasi *no* buat batal.`;
      const info = await api.sendMessage(teks, event.threadID, event.messageID)
      const msgID = info?.key?.id
      if (!msgID) return

      const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), DURASI)
      global.KiyotakaHandlers.set(msgID, {
        owner: senderID,
        expires: Date.now() + DURASI,
        timeoutId: timeoutId,
        fn: async ({ api, event, text }) => {
          const jawaban = (text || "").trim().toLowerCase()
          if (jawaban !== "yes" && jawaban !== "no") return false

          if (jawaban === "no") {
            api.sendMessage(`Oke batal, *${nama}* dan *${namaLovers}* tetap lovers.`, event.threadID, event.messageID)
            return true
          }

          const dataTerbaru = getData(senderID) || {}
          if ((dataTerbaru.yen || 0) < BIAYA) {
            api.sendMessage(`Gagal putus, yen *${nama}* gak cukup buat bayar biaya putus.`, event.threadID, event.messageID)
            return true
          }

          setUser(senderID, "yen", (dataTerbaru.yen || 0) - BIAYA)
          setUser(senderID, "lovers", null)
          if (getData(loversID)?.lovers === senderID) setUser(loversID, "lovers", null)
          api.sendMessage(`💔 *${nama}* dan *${namaLovers}* resmi putus, sed banget gweh.`, event.threadID, event.messageID)
          return true
        }
      })
      return
    }

    if (targetID === senderID) return api.sendMessage("Gak bisa lovers sama diri sendiri.", event.threadID, event.messageID)

    const dataTarget = getData(targetID) || {}
    const namaTarget = dataTarget.nama || String(targetID).split("@")[0]

    if (data.lovers) {
      const namaLovers = getData(data.lovers)?.nama || String(data.lovers).split("@")[0]
      return api.sendMessage(`Kamu sudah punya lovers: *${namaLovers}*, putus dulu sana jangan sasimo.`, event.threadID, event.messageID)
    }
    if (dataTarget.lovers) {
      return api.sendMessage(`*${namaTarget}* sudah punya orang, gak bisa diganggu.`, event.threadID, event.messageID)
    }
    if ((data.yen || 0) < BIAYA) {
      return api.sendMessage(`Kamu butuh *${BIAYA} yen* buat nembak seseorang.`, event.threadID, event.messageID)
    }

    const teks =
      `💌 *TEMBAK LOVERS*\n` +
      `─────────────────\n` +
      `*${nama}* mau menjadikan *${namaTarget}* sebagai lovers.\n` +
      `─────────────────\n` +
      `*${namaTarget}*, balas pesan ini pakai *yes* untuk konfirmasi *no* buat batal.`;
    const info = await api.sendMessage(teks, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), DURASI)
    global.KiyotakaHandlers.set(msgID, {
      owner: targetID,
      expires: Date.now() + DURASI,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const jawaban = (text || "").trim().toLowerCase()
        if (jawaban !== "yes" && jawaban !== "no") return false

        if (jawaban === "no") {
          api.sendMessage(`Yah, *${namaTarget}* menolak jadi lovers *${nama}*, sabar yah bro..`, event.threadID, event.messageID)
          return true
        }

        const dataTerbaru = getData(senderID) || {}
        if (dataTerbaru.lovers || getData(targetID)?.lovers) {
          api.sendMessage("Gagal, salah satu dari kalian sudah punya lovers.", event.threadID, event.messageID)
          return true
        }
        if ((dataTerbaru.yen || 0) < BIAYA) {
          api.sendMessage(`Gagal, yen *${nama}* gak cukup buat bayar biaya nembak.`, event.threadID, event.messageID)
          return true
        }

        setUser(senderID, "yen", (dataTerbaru.yen || 0) - BIAYA)
        setUser(senderID, "lovers", targetID)
        setUser(targetID, "lovers", senderID)
        api.sendMessage(`💖 *${nama}* dan *${namaTarget}* sekarang resmi jadi lovers!, selamat ya moga langgeng.`, event.threadID, event.messageID)
        return true
      }
    })
  }
}
