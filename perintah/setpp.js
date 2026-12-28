const axios = require("axios")
const FormData = require("form-data")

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

module.exports = {
  hady: {
    nama: "setpp",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<reply gambar>",
    kategori: "alat",
    harga: 2
  },

  Ayanokoji: async function ({ api, event, getData, setUser }) {
    const { yen } = getData(event.senderID);

    if (yen < 2) {
      return api.sendMessage(
        "Kamu butuh *2 yen* untuk mengganti foto profil.",
        event.threadID,
        event.messageID
      );
    }

    try {
      const mentah = await ambilBufferFoto({ event });

      if (!mentah) {
        return api.sendMessage(
          "Reply sebuah gambar untuk dijadikan foto profil.",
          event.threadID,
          event.messageID
        );
      }

      const format = deteksiFormat(mentah) || { ext: "jpg", mime: "image/jpeg" };

      let data
      let lastErr

      for (let i = 0; i < 3; i++) {
        try {
          const form = new FormData();
          form.append("files[]", mentah, {
            filename: `hady.${format.ext}`,
            contentType: format.mime
          });

          const res = await axios.post("https://pomf.lain.la/upload.php", form, {
            headers: {
              ...form.getHeaders(),
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
              "Accept": "application/json, text/plain, */*",
              "Accept-Language": "id-ID,id;q=0.9,en;q=0.8",
              "Referer": "https://pomf.lain.la/",
              "Origin": "https://pomf.lain.la"
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            timeout: 60000
          });

          data = res.data
          break
        } catch (err) {
          lastErr = err
          const isi = typeof err.response?.data === "string"
            ? err.response.data.slice(0, 300)
            : JSON.stringify(err.response?.data || {}).slice(0, 300)
          console.log(`[pomf] percobaan ${i + 1} gagal:`, err.response?.status, isi)
          if (err.response?.status === 403) break
          await new Promise(r => setTimeout(r, 2000))
        }
      }

      const url = data?.files?.[0]?.url
      if (!url) {
        const isi = typeof lastErr?.response?.data === "string"
          ? lastErr.response.data.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200)
          : (lastErr?.message || JSON.stringify(data).slice(0, 300))
        return api.sendMessage(
          "Gagal upload foto: " + isi,
          event.threadID,
          event.messageID
        );
      }

      setUser(event.senderID, "pp", url);
      setUser(event.senderID, "yen", yen - 2);

      return api.sendMessage(
        "Berhasil mengganti foto profil.",
        event.threadID,
        event.messageID
      );

    } catch (err) {
      return api.sendMessage(
        'Gagal mengganti foto profil.',
        event.threadID,
        event.messageID
      );
    }
  }
};
