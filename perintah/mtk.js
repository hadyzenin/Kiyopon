if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = {
  durasiSoal: 30 * 1000,
  hadiah: { ez: 5, hard: 20 }
}
function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
function acak(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}
function genSoal(level) {
  if (level === "hard") return genHard()
  return genEz()
}

function genEz() {
  const tipe = acak(["tambah", "kurang", "kali", "bagi", "tambah3"])
  let a, b, c, soal, jawab
  if (tipe === "tambah") {
    a = rand(1, 10); b = rand(1, 10)
    soal = `${a} + ${b}`; jawab = a + b
  } else if (tipe === "kurang") {
    a = rand(5, 20); b = rand(1, a) 
    soal = `${a} - ${b}`; jawab = a - b
  } else if (tipe === "kali") {
    a = rand(1, 5); b = rand(1, 5)
    soal = `${a} x ${b}`; jawab = a * b
  } else if (tipe === "bagi") {
    b = rand(1, 5); jawab = rand(1, 5); a = b * jawab
    soal = `${a} : ${b}`; jawab = jawab
  } else {
    a = rand(1, 9); b = rand(1, 9); c = rand(1, 9)
    soal = `${a} + ${b} + ${c}`; jawab = a + b + c
  }
  return { soal, jawab }
}

function genHard() {
  const tipe = acak(["kali2", "bagi2", "kurung", "kuadrat", "akar", "campurHard", "kurangMinus", "kali3"])
  let a, b, c, soal, jawab
  if (tipe === "kali2") {
    a = rand(12, 99); b = rand(3, 19)
    soal = `${a} x ${b}`; jawab = a * b
  } else if (tipe === "bagi2") {
    b = rand(6, 25); jawab = rand(6, 40); a = b * jawab
    soal = `${a} : ${b}`; jawab = jawab
  } else if (tipe === "kurung") {
    a = rand(8, 40); b = rand(5, 35); c = rand(2, 9)
    soal = `(${a} + ${b}) x ${c}`; jawab = (a + b) * c
  } else if (tipe === "kuadrat") {
    a = rand(11, 30)
    soal = `${a}²`; jawab = a * a
  } else if (tipe === "akar") {
    jawab = rand(11, 30); a = jawab * jawab
    soal = `√${a}`; jawab = jawab
  } else if (tipe === "campurHard") {
    a = rand(20, 80); b = rand(3, 12); c = rand(5, 30)
    soal = `${a} - ${b} x ${c}`; jawab = a - b * c
  } else if (tipe === "kurangMinus") {
    a = rand(5, 40); b = rand(50, 99)
    soal = `${a} - ${b}`; jawab = a - b
  } else {
    a = rand(3, 15); b = rand(3, 15); c = rand(3, 9)
    soal = `${a} x ${b} - ${c}`; jawab = a * b - c
  }
  return { soal, jawab }
}

module.exports = {
  hady: {
    nama: "mtk",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<ez/hard>",
    kategori: "game"
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const level = (args[0] || "").toLowerCase()
    if (level !== "ez" && level !== "hard") {
      return api.sendMessage("Pilih tingkat kesulitan, *ez (5 yen)* dan *hard (20 yen)*.", event.threadID, event.messageID)
    }

    const q = genSoal(level)
    const hadiah = CONFIG.hadiah[level]
    const teks =
      `🧮 *MATEMATIKA - ${level.toUpperCase()}*\n` +
      `─────────────────\n` +
      `${q.soal} = ?\n` +
      `─────────────────\n` +
      `*Balas* pesan ini untuk menjawab.\n` +
      `Kesempatan *1 kali* • Waktu *30 detik*`

    const info = await api.sendMessage(teks, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSoal)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSoal,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        clearTimeout(timeoutId)
        global.KiyotakaHandlers.delete(msgID)

        const jawaban = parseFloat((text || "").trim().replace(",", "."))
        const benar = !isNaN(jawaban) && Math.abs(jawaban - q.jawab) < 0.01

        if (benar) {
          const userData = getData(event.senderID)
          const yenBaru = (userData?.yen || 0) + hadiah
          setUser(event.senderID, "yen", yenBaru)
          api.sendMessage(`Benar *${q.soal} = ${q.jawab}*, kamu mendapatkan *${hadiah} yen*.`, event.threadID, event.messageID)
        } else {
          api.sendMessage(`Salah *${q.soal} = ${q.jawab}*, kamu dongo banget deh.`, event.threadID, event.messageID)
        }
        return true
      }
    })
  }
}
