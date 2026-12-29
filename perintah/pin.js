const sharp = require("sharp")

sharp.concurrency(1)
sharp.cache(false)

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = {
  jumlahFoto: 12,
  durasiSesi: 60 * 1000,
  canvas: { width: 960, height: 960, pad: 10, cols: 4, rows: 3 },
  warnaBg: { r: 12, g: 12, b: 18 }
}

if (!global.__renderState) global.__renderState = { chain: Promise.resolve(), queue: 0 }

function enqueueRender(fn) {
  const st = global.__renderState
  if (st.queue >= 3) return Promise.reject(new Error("BUSY"))
  st.queue++
  const run = st.chain.then(fn, fn)
  st.chain = run.catch(() => {})
  return run.finally(() => st.queue--)
}

function bersihkanQuery(args) {
  return args.join(" ").replace(/^\.?\s*pin\s+/i, "").trim()
}

async function cariPinterest(query) {
  const sourceUrl = `/search/pins/?q=${encodeURIComponent(query)}&rs=typed`
  const data = {
    options: { query, scope: "pins", bookmarks: [""], page_size: 30 },
    context: {}
  }
  const url = "https://www.pinterest.com/resource/BaseSearchResource/get/" +
    `?source_url=${encodeURIComponent(sourceUrl)}` +
    `&data=${encodeURIComponent(JSON.stringify(data))}&_=${Date.now()}`

  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "application/json, text/javascript, */*; q=0.01",
      "X-Requested-With": "XMLHttpRequest",
      "X-Pinterest-Pws-Handler": "www/index.js",
      "Referer": `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`
    }
  })

  const json = await res.json()
  const results = json?.resource_response?.data?.results || []
  const items = []
  const seen = new Set()

  for (const item of results) {
    const orig = item?.images?.orig?.url || item?.images?.["736x"]?.url
    const thumb = item?.images?.["564x"]?.url || item?.images?.["474x"]?.url || item?.images?.["236x"]?.url || orig
    if (!orig || seen.has(orig)) continue
    seen.add(orig)
    items.push({ orig, thumb })
    if (items.length >= CONFIG.jumlahFoto) break
  }

  return items
}

async function downloadSatu(link) {
  const res = await fetch(link, {
    signal: AbortSignal.timeout(10000),
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Referer": "https://www.pinterest.com/"
    }
  })
  if (!res.ok) throw new Error("HTTP " + res.status)
  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.length < 3000) throw new Error("Terlalu kecil")
  return buffer
}

async function downloadThumbs(items) {
  const hasil = new Array(items.length).fill(null)
  let idx = 0

  async function worker() {
    while (idx < items.length) {
      const i = idx++
      try {
        hasil[i] = await downloadSatu(items[i].thumb)
      } catch {}
    }
  }

  await Promise.all([worker(), worker(), worker(), worker()])

  const sukses = []
  for (let i = 0; i < items.length; i++) {
    if (hasil[i]) sukses.push({ orig: items[i].orig, thumbBuffer: hasil[i] })
  }
  return sukses
}

async function buatCanvas(fotos) {
  const { width: W, height: H, pad, cols, rows } = CONFIG.canvas
  const cellW = Math.floor((W - pad * (cols + 1)) / cols)
  const cellH = Math.floor((H - pad * (rows + 1)) / rows)
  const composites = []

  for (let i = 0; i < fotos.length; i++) {
    const x = pad + (i % cols) * (cellW + pad)
    const y = pad + Math.floor(i / cols) * (cellH + pad)

    const foto = await sharp(fotos[i].thumbBuffer, { limitInputPixels: 4000000 })
      .resize(cellW, cellH, { fit: "cover", kernel: "cubic" })
      .jpeg({ quality: 78 })
      .toBuffer()

    composites.push({ input: foto, left: x, top: y })

    const nomor = String(i + 1).padStart(2, "0")
    const badge = Buffer.from(
      `<svg width="56" height="26"><rect width="56" height="26" rx="8" fill="black" fill-opacity="0.85"/><text x="28" y="18" font-family="Arial" font-size="15" font-weight="bold" fill="white" text-anchor="middle">${nomor}</text></svg>`
    )
    composites.push({ input: badge, left: x + 8, top: y + 8 })
  }

  return sharp({
    create: { width: W, height: H, channels: 3, background: CONFIG.warnaBg }
  })
    .composite(composites)
    .jpeg({ quality: 80 })
    .toBuffer()
}

async function cariBaru(api, event, query, getData, setUser) {
  const userData = getData(event.senderID)

  if (!userData || (userData.yen || 0) < 3) {
    api.sendMessage("Yen kamu tidak cukup, butuh *3 yen* buat pin.", event.threadID, event.messageID)
    return
  }

  try {
    const items = await cariPinterest(query)
    if (items.length === 0) {
      return api.sendMessage(`Gak ketemu foto buat: ${query}`, event.threadID, event.messageID)
    }

    const fotos = await downloadThumbs(items)
    if (fotos.length === 0) {
      return api.sendMessage("Gambarnya *ke-block* Pinterest, coba lagi dalam 1 menit.", event.threadID, event.messageID)
    }

    let canvas
    try {
      canvas = await enqueueRender(() => buatCanvas(fotos))
    } catch (e) {
      if (e.message === "BUSY") {
        return api.sendMessage("Lagi rame, tunggu bentar terus coba lagi ya.", event.threadID, event.messageID)
      }
      throw e
    }

    const caption = `Balas foto ini, ketik *1 - ${fotos.length}* buat ambil fotonya\nBerlaku *1 menit*, balas 1x langsung hangus.`
    api.setMessageReaction("✅️", event.messageID);
    const info = await api.sendImage(canvas, caption, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    setUser(event.senderID, "yen", (userData.yen || 0) - 3)

    const timeoutId = setTimeout(() => {
      global.KiyotakaHandlers.delete(msgID)
    }, CONFIG.durasiSesi)

    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const teks = (text || "").trim()

        if (/^\d+$/.test(teks)) {
          const idx = parseInt(teks) - 1

          if (idx < 0 || idx >= fotos.length) {
            api.sendMessage(`Nomor gak ada, pilih *1 sampai ${fotos.length}*.`, event.threadID, event.messageID)
            return true
          }

          try {
            const asli = await downloadSatu(fotos[idx].orig)
            await api.sendImage(asli, `${query} (${idx + 1}/${fotos.length})`, event.threadID, event.messageID)
          } catch {
            await api.sendImage(fotos[idx].thumbBuffer, `${query} (${idx + 1}/${fotos.length})`, event.threadID, event.messageID)
          }
          return true
        }

        api.sendMessage(`Balas pakai angka *1 sampai ${fotos.length}*.`, event.threadID, event.messageID)
        return true
      }
    })
  } catch (e) {
    return api.sendMessage("Tidak ada hasil dari pencarian kamu.", event.threadID, event.messageID)
  }
}

module.exports = {
  hady: {
    nama: "pin",
    penulis: "Hady Zen",
    kuldown: 30,
    peran: 0,
    tutor: "<cari> <reply>",
    kategori: "media",
    harga: 3
  },

  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const query = bersihkanQuery(args)
    if (!query) {
      return api.sendMessage("Isi yang mau dicari, contoh *.pin kucing*", event.threadID, event.messageID)
    }
    api.setMessageReaction("⌛️", event.messageID);
    return await cariBaru(api, event, query, getData, setUser)
  }
}
