if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = { hadiahYen: 5, durasiSesi: 60 * 1000 }

const KATA = [
  "apa", "itu", "ini", "dia", "kamu", "saya", "kita", "kami", "mereka", "beliau",
  "aku", "kau", "anda", "ia", "nya", "yang", "dan", "atau", "tapi", "karena",
  "jika", "saat", "ketika", "sudah", "belum", "akan", "sedang", "pernah", "selalu",
  "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh",
  "pagi", "siang", "sore", "malam", "dini", "hari", "esok", "kemarin", "lusa", "nanti",
  "kucing", "anjing", "ayam", "bebek", "sapi", "kuda", "babi", "tikus",
  "ikan", "hiu", "paus", "katak", "ular", "buaya", "semut", "lebah",
  "apel", "mangga", "pisang", "jeruk", "melon", "nanas", "jambu", "salak",
  "padi", "jagung", "ubi", "wortel", "tomat", "timun", "bayam", "sawi",
  "nasi", "roti", "mie", "soto", "sate", "teh", "kopi", "susu",
  "buku", "meja", "kursi", "pintu", "rumah", "kamar", "dapur", "atap",
  "tas", "baju", "topi", "sepatu", "jam", "payung", "cermin", "lampu",
  "langit", "bulan", "bintang", "awan", "hujan", "angin", "petir", "salju",
  "laut", "pantai", "gunung", "sungai", "hutan", "danau", "pulau", "desa",
  "kota", "jalan", "taman", "pasar", "toko", "bank", "kantor", "sekolah",
  "mobil", "motor", "sepeda", "kereta", "kapal", "bus", "truk", "becak",
  "cinta", "sedih", "marah", "takut", "malu", "rindu", "senang", "lelah",
  "pintar", "rajin", "baik", "jujur", "sabar", "berani", "ramah", "sopan",
  "tinggi", "besar", "kecil", "panjang", "pendek", "lebar", "panas", "dingin",
  "basah", "kering", "terang", "gelap", "bersih", "kotor", "baru", "lama",
  "mahal", "murah", "mudah", "sulit", "cepat", "lambat", "kuat", "lemah",
  "musik", "lagu", "gitar", "tari", "film", "bola", "renang", "lari",
  "bunga", "mawar", "melati", "pohon", "daun", "akar", "buah", "biji",
  "ibu", "ayah", "kakak", "adik", "nenek", "kakek", "paman", "bibi",
  "teman", "guru", "dokter", "petani", "sopir", "pilot", "polisi", "tentara",
  "makan", "minum", "tidur", "bangun", "jalan", "lari", "duduk", "berdiri",
  "baca", "tulis", "dengar", "lihat", "bicara", "diam", "tertawa", "menangis",
  "datang", "pergi", "pulang", "masuk", "keluar", "naik", "turun", "jatuh",
  "buka", "tutup", "ambil", "beri", "beli", "jual", "bayar", "cari",
  "suka", "benci", "mau", "bisa", "coba", "ingat", "lupa", "tahu",
  "pikir", "rasa", "lihat", "dengar", "cium", "sentuh", "pegang", "lepas"
]

function acakHuruf(kata) {
  let huruf = kata.split(""), hasil = kata, coba = 0
  while (hasil === kata && coba < 10) {
    for (let i = huruf.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[huruf[i], huruf[j]] = [huruf[j], huruf[i]]
    }
    hasil = huruf.join(""); coba++
  }
  return hasil.toUpperCase()
}

module.exports = {
  hady: {
    nama: "skata",
    penulis: "Hady Zen",
    kuldown: 25,
    peran: 0,
    tutor: "<reply>",
    kategori: "game"
  },
  Ayanokoji: async function ({ api, event, getData, setUser }) {
    const kataAsli = KATA[Math.floor(Math.random() * KATA.length)]
    const kataAcak = acakHuruf(kataAsli)
    const teks =
      `🎲 *SUSUN KATA*\n` +
      `─────────────────\n` +
      `${kataAcak}\n` +
      `─────────────────\n` +
      `*Balas* pesan ini untuk menjawab.\n` +
      `Kesempatan  *1 kali* • Waktu  *1 menit*`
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
        if (jawaban === kataAsli.toLowerCase()) {
          const userData = getData(event.senderID)
          const yenBaru = (userData?.yen || 0) + CONFIG.hadiahYen
          setUser(event.senderID, "yen", yenBaru)
          api.sendMessage(`Benar, jawabannya *${kataAsli}*, kamu mendapatkan *${CONFIG.hadiahYen} yen*.`, event.threadID, event.messageID)
        } else {
          api.sendMessage(`Yah salah, jawaban yang benar *${kataAsli}*.`, event.threadID, event.messageID)
        }
        return true
      }
    })
  }
}
