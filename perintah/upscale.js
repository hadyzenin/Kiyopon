const path = require("node:path")
const fs = require("node:fs")
const axios = require("axios")
const FormData = require("form-data")

const FREEAI_KEY = "sk-free-4c89b19d8e0d45cbe7a4d5195d2114f91e555356e723d3b5"
const CACHE_DIR = path.join(process.cwd(), "hady-zen", "assets", "cache")
fs.mkdirSync(CACHE_DIR, { recursive: true })

function deteksiFormat(buffer) {
  if (!buffer || buffer.length < 10) return null
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return { ext: "jpg", mime: "image/jpeg" }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) return { ext: "png", mime: "image/png" }
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return { ext: "gif", mime: "image/gif" }
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 && buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) return { ext: "webp", mime: "image/webp" }
  return null
}

function jadiBuffer(input) {
  if (!input) return null
  if (Buffer.isBuffer(input)) return input
  if (input.buffer && Buffer.isBuffer(input.buffer)) return input.buffer
  if (input.data && Buffer.isBuffer(input.data)) return input.data
  if (input.data && Array.isArray(input.data.data)) return Buffer.from(input.data.data)
  if (input.data && typeof input.data === "string") return Buffer.from(input.data, "base64")
  if (typeof input === "string" && input.length > 100) {
    try { return Buffer.from(input, "base64") } catch { return null }
  }
  return null
}

async function ambilBufferFoto({ event }) {
  const kandidat = [
    event.repliedMedia,
    event.media,
    event.attachments?.[0],
    event.attachment
  ]

  for (const item of kandidat) {
    const buffer = jadiBuffer(item)
    if (buffer && buffer.length > 100 && deteksiFormat(buffer)) return buffer
    if (item?.url) {
      const res = await axios.get(item.url, { responseType: "arraybuffer" })
      const buffer2 = Buffer.from(res.data)
      if (deteksiFormat(buffer2)) return buffer2
    }
  }

  return null
}

function cariHasil(data) {
  if (!data) return null
  if (typeof data === "string") {
    if (/^https?:\/\//.test(data)) return { url: data }
    if (data.startsWith("data:image")) return { base64: data.split(",")[1] }
    if (data.length > 1000) return { base64: data }
    return null
  }
  if (Array.isArray(data)) {
    for (const item of data) {
      const hasil = cariHasil(item)
      if (hasil) return hasil
    }
    return null
  }
  if (typeof data === "object") {
    for (const key of ["image_url", "output_url", "url", "output", "image", "result", "b64_json", "base64", "data", "images"]) {
      if (data[key] !== undefined) {
        const hasil = cariHasil(data[key])
        if (hasil) return hasil
      }
    }
  }
  return null
}

module.exports = {
  hady: {
    nama: "upscale",
    penulis: "Hady Zen",
    kuldown: 15,
    peran: 0,
    tutor: "<reply foto> [2/4]",
    kategori: "media",
    harga: "3 - 10"
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const outPath = path.join(CACHE_DIR, `upscale_${event.senderID}_${Date.now()}.png`)
    let biaya = 0
    let yenAwal = 0
    let sudahBayar = false
    try {
      const mentah = await ambilBufferFoto({ event })
      if (!mentah) {
        return api.sendMessage("Kamu harus membalas ke sebuah gambar.", event.threadID, event.messageID)
      }

      let scale = parseInt(args?.[0], 10)
      if (scale !== 2 && scale !== 4) scale = 2

      biaya = scale === 4 ? 10 : 3
      const data = getData(event.senderID) || {}
      yenAwal = data.yen || 0
      if (yenAwal < biaya) {
        return api.sendMessage(`Yen gak cukup, upscale ${scale}x butuh *${biaya} yen*, kamu punya *${yenAwal} yen*.`, event.threadID, event.messageID)
      }
      setUser(event.senderID, "yen", yenAwal - biaya)
      sudahBayar = true

      await api.setMessageReaction("⌛️", event.messageID);

      const format = deteksiFormat(mentah) || { ext: "jpg", mime: "image/jpeg" }
      const formData = new FormData()
      formData.append("image", mentah, {
        filename: `hady.${format.ext}`,
        contentType: format.mime
      })
      formData.append("model", "realesrgan")
      formData.append("scale", String(scale))

      const res = await axios.post("https://api.free.ai/v1/image/enhance/", formData, {
        headers: {
          ...formData.getHeaders(),
          Authorization: `Bearer ${FREEAI_KEY}`
        },
        responseType: "arraybuffer",
        timeout: 120000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      })

      const bufferRes = Buffer.from(res.data)
      let hasilBuffer = null

      if (deteksiFormat(bufferRes)) {
        hasilBuffer = bufferRes
      } else {
        const json = JSON.parse(bufferRes.toString("utf8"))
        const hasil = cariHasil(json)
        if (!hasil) {
          if (sudahBayar) setUser(event.senderID, "yen", yenAwal)
          return api.sendMessage("API gak ngembaliin gambar: " + JSON.stringify(json).slice(0, 500), event.threadID, event.messageID)
        }
        if (hasil.base64) {
          hasilBuffer = Buffer.from(hasil.base64, "base64")
        } else {
          const urlHasil = hasil.url.startsWith("http") ? hasil.url : "https://api.free.ai" + (hasil.url.startsWith("/") ? hasil.url : "/" + hasil.url)
          const unduh = await axios.get(urlHasil, {
            responseType: "arraybuffer",
            timeout: 120000,
            headers: { Authorization: `Bearer ${FREEAI_KEY}` }
          })
          hasilBuffer = Buffer.from(unduh.data)
        }
      }

      if (!deteksiFormat(hasilBuffer)) {
        if (sudahBayar) setUser(event.senderID, "yen", yenAwal)
        return api.sendMessage("Hasil dari API bukan gambar yang valid.", event.threadID, event.messageID)
      }

      fs.writeFileSync(outPath, hasilBuffer)
      await api.setMessageReaction("✅️", event.messageID);
      await api.sendMessage({ image: { url: outPath } }, event.threadID, event.messageID)
    } catch (e) {
      if (sudahBayar) setUser(event.senderID, "yen", yenAwal)
      let pesan = e.message
      if (e?.response?.data) {
        try { pesan = Buffer.from(e.response.data).toString("utf8").slice(0, 500) } catch {}
      }
      api.sendMessage("Error: " + pesan, event.threadID, event.messageID)
    } finally {
      setTimeout(() => { try { fs.unlinkSync(outPath) } catch {} }, 10000)
    }
  }
}
