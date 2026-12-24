if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = { durasiSesi: 60 * 1000, minLv: 5 }
const races = [
  { name: "Dragonkin", rate: 0.01 },
  { name: "Vampire", rate: 0.8 },
  { name: "Demon", rate: 2.1 },
  { name: "Angel", rate: 4.5 },
  { name: "Giant", rate: 7.9 },
  { name: "Beastkin", rate: 11.6 },
  { name: "Werewolf", rate: 15.8 },
  { name: "Orc", rate: 20.4 },
  { name: "Dwarf", rate: 25.9 },
  { name: "Golem", rate: 31.5 },
  { name: "Elf", rate: 46.3 },
  { name: "Fairy", rate: 54.6 },
  { name: "Halfling", rate: 62.8 },
  { name: "Human", rate: 71.2 },
  { name: "Skeleton", rate: 79.5 },
  { name: "Goblin", rate: 86.9 },
  { name: "Slime", rate: 91.4 }
]

function rollRace() {
  const roll = Math.random() * 100
  for (const race of races) {
    if (roll < race.rate) return race
  }
  return races[races.length - 1]
}

module.exports = {
  hady: {
    nama: "rein",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "",
    kategori: "alat"
  },
  Ayanokoji: async function ({ api, event, getData, setUser }) {
    const userData = getData(event.senderID) || {}
    const lvSekarang = userData.level ?? 1
    const raceSekarang = userData.race || "Human"

    if (lvSekarang < CONFIG.minLv) {
      return api.sendMessage(
        `Kamu harus level *${CONFIG.minLv}* buat reinkarnasi. `,
        event.threadID,
        event.messageID
      )
    }

    const teks =
      `🔄 *Reinkarnasi*\n\n` +
      `Race: *${raceSekarang}* (Sekarang)\nLevel: *${lvSekarang}* (Sekarang)\n\n` +
      `Level akan direset saat reinkarnasi.\n` +
      `Balas *yes* untuk lanjut, *no* untuk batal.`

    const info = await api.sendMessage(teks, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSesi)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const jawaban = (text || "").trim().toLowerCase()

        if (jawaban === "no" || jawaban === "tidak" || jawaban === "batal") {
          api.sendMessage(`Reinkarnasi dibatalkan.`, event.threadID, event.messageID)
          return true
        }

        if (jawaban !== "yes" && jawaban !== "ya") {
          api.sendMessage(`Balas *yes* untuk lanjut, *no* untuk batal.`, event.threadID, event.messageID)
          return false
        }

        const race = rollRace()
        setUser(event.senderID, "race", race.name)
        setUser(event.senderID, "level", 1)
        setUser(event.senderID, "rein", (userData.rein || 0) + 1)
        setUser(event.senderID, "exp", 0)

        api.sendMessage(
          `Rein berhasil, kamu reinkarnasi jadi *${race.name}* (${race.rate}%).`,
          event.threadID,
          event.messageID
        )
        return true
      }
    })
  }
}
