const sharp = require("sharp")
sharp.concurrency(1)
sharp.cache(false)

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const DOMAIN_WWW = "www.pixiv.net"
const DOMAIN_IMG = "i.pximg.net"
const DOMAIN_PROXY = "i.pixiv.re"

const CONFIG = {
  jumlahFoto: 10,
  durasiSesi: 5 * 60 * 1000,
  hargaBiasa: 5,
  hargaR18: 100,
  canvas: { width: 800, height: 350, pad: 6, cols: 5, rows: 2 },
  warnaBg: { r: 12, g: 12, b: 18 },
  pixivCookie: `PHPSESSID=${global.Ayanokoji.pixiv}`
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
  return args.join(" ").replace(/^\.?\s*pixiv\s+/i, "").trim()
}

const API_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Referer": ["https:", "", DOMAIN_WWW, ""].join("/"),
  "Cookie": CONFIG.pixivCookie
}

const IMG_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Referer": ["https:", "", DOMAIN_WWW, ""].join("/"),
  "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*"
}

async function cariPixiv(query, isR18 = false) {
  const page = Math.floor(Math.random() * 2) + 1
  const mode = isR18 ? "r18" : "safe"
  const searchWord = isR18 ? `${query} R-18` : query
  const encoded = encodeURIComponent(searchWord)
  const baseUrl = ["https:", "", DOMAIN_WWW, "ajax", "search", "artworks", encoded].join("/")
  const url = `${baseUrl}?word=${encoded}&order=date_d&mode=${mode}&p=${page}&s_mode=s_tag&type=illust&lang=en`
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: API_HEADERS })
  const json = await res.json()
  if (json.error) return []
  const results = json?.body?.illustManga?.data || []
  const items = []
  const seen = new Set()
  for (const item of results) {
    if (!item.id || !item.url || seen.has(item.id)) continue
    if (!isR18 && item.xRestrict !== 0) continue
    if (isR18 && item.xRestrict === 0) continue
    seen.add(item.id)
    items.push({ thumb: item.url, title: item.title, userName: item.userName, id: item.id })
    if (items.length >= CONFIG.jumlahFoto) break
  }
  return items
}

async function ambilKandidatAsli(item) {
  const kandidat = []
  try {
    const url = ["https:", "", DOMAIN_WWW, "ajax", "illust", item.id, "pages?lang=en"].join("/")
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: API_HEADERS
    })
    const json = await res.json()
    const urls = json?.body?.[0]?.urls
    if (urls?.original) kandidat.push(urls.original)
    if (urls?.regular) kandidat.push(urls.regular)
  } catch (e) {}
  if (item.thumb) {
    const match = item.thumb.match(/\/img\/(\d+\/\d+\/\d+\/\d+\/\d+\/\d+\/\d+_p\d+)/)
    if (match) {
      const basePath = `https://${DOMAIN_IMG}/img-original/img/${match[1]}`
      kandidat.push(`${basePath}.png`, `${basePath}.jpg`)
    }
  }
  return [...new Set(kandidat)]
}

async function fetchBuffer(link) {
  const res = await fetch(link, {
    signal: AbortSignal.timeout(30000),
    headers: IMG_HEADERS
  })
  if (!res.ok) throw new Error("HTTP " + res.status)
  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.length < 1000) throw new Error("Terlalu kecil")
  return buffer
}

async function downloadSatu(link) {
  const path = link.replace(/^https?:\/\/i\.pximg\.net/, "")
  const directUrl = ["https:", "", DOMAIN_IMG].join("/") + path
  const proxyUrl = ["https:", "", DOMAIN_PROXY].join("/") + path
  const kandidat = [directUrl, proxyUrl]
  let errTerakhir
  for (const url of kandidat) {
    try {
      return await fetchBuffer(url)
    } catch (e) {
      errTerakhir = e
    }
  }
  throw errTerakhir
}

async function downloadThumbs(items) {
  const hasil = new Array(items.length).fill(null)
  let idx = 0
  async function worker() {
    while (idx < items.length) {
      const i = idx++
      try {
        hasil[i] = await downloadSatu(items[i].thumb)
      } catch (e) {}
    }
  }
  await Promise.all([worker(), worker(), worker()])
  const sukses = []
  for (let i = 0; i < items.length; i++) {
    if (hasil[i]) sukses.push({ ...items[i], thumbBuffer: hasil[i] })
  }
  return sukses
}

async function buatCanvas(fotos) {
  const { width: W, height: H, pad, cols, rows } = CONFIG.canvas
  const cellW = Math.floor((W - pad * (cols + 1)) / cols)
  const cellH = Math.floor((H - pad * (rows + 1)) / rows)
  const composites = []
  for (const [i, item] of fotos.entries()) {
    const x = pad + (i % cols) * (cellW + pad)
    const y = pad + Math.floor(i / cols) * (cellH + pad)
    const foto = await sharp(item.thumbBuffer, { limitInputPixels: 1000000 })
      .resize(cellW, cellH, { fit: "cover", kernel: "nearest" })
      .jpeg({ quality: 35 })
      .toBuffer()
    composites.push({ input: foto, left: x, top: y })
    const nomor = String(i + 1)
    const badge = Buffer.from(
      `<svg width="30" height="22"><rect width="30" height="22" rx="6" fill="black" fill-opacity="0.85"/><text x="15" y="16" font-family="Arial" font-size="13" font-weight="bold" fill="white" text-anchor="middle">${nomor}</text></svg>`
    )
    composites.push({ input: badge, left: x + 5, top: y + 5 })
  }
  return sharp({
    create: { width: W, height: H, channels: 3, background: CONFIG.warnaBg }
  })
    .composite(composites)
    .jpeg({ quality: 40 })
    .toBuffer()
}

async function kirimFotoHD(api, buffer, urlAsli, id, caption, threadID, messageID) {
  const ext = (urlAsli && urlAsli.toLowerCase().endsWith(".png")) ? "png" : "jpg"
  const mime = ext === "png" ? "image/png" : "image/jpeg"
  const fileName = `pixiv_${id}_HD.${ext}`
  if (typeof api.sendDocument === "function") {
    return await api.sendDocument(buffer, fileName, mime, caption, threadID, messageID)
  }
  if (typeof api.sendMessage === "function") {
    try {
      return await api.sendMessage(
        { document: buffer, mimetype: mime, fileName: fileName, caption: caption },
        { quoted: messageID }
      )
    } catch (e) {}
  }
  return await api.sendImage(buffer, caption, threadID, messageID)
}

async function cariBaru(api, event, query, isR18, getData, setUser) {
  const userData = getData(event.senderID)
  const biaya = isR18 ? CONFIG.hargaR18 : CONFIG.hargaBiasa
  if (!userData || (userData.yen || 0) < biaya) {
    api.sendMessage(`Yen kamu tidak cukup, butuh *${biaya} yen* buat pixiv${isR18 ? " (R-18)" : ""}.`, event.threadID, event.messageID)
    return
  }
  try {
    const items = await cariPixiv(query, isR18)
    if (items.length === 0) {
      return api.sendMessage(`Gak ketemu ilustrasi ${isR18 ? "(R-18) " : ""}buat: ${query}`, event.threadID, event.messageID)
    }
    const fotos = await downloadThumbs(items)
    if (fotos.length === 0) {
      return api.sendMessage("Gambarnya *ke-block* Pixiv/Proxy, coba lagi dalam 1 menit.", event.threadID, event.messageID)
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
    const caption = `Balas foto ini, ketik *1 - ${fotos.length}* buat ambil fotonya\nBerlaku *5 menit*, balas 1x langsung hangus.`
    const info = await api.sendImage(canvas, caption, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return
    setUser(event.senderID, "yen", (userData.yen || 0) - biaya)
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
            api.sendMessage(`Pilihan gak ada, pencarian hangus.`, event.threadID, event.messageID)
            return true
          }
          const artLink = ["https:", "", DOMAIN_WWW, "artworks", fotos[idx].id].join("/")
          const cap = `*${fotos[idx].title}*\nby ${fotos[idx].userName}\n${artLink}`
          const kandidat = await ambilKandidatAsli(fotos[idx])
          let terkirim = false
          for (const urlAsli of kandidat) {
            try {
              const asli = await downloadSatu(urlAsli)
              await kirimFotoHD(api, asli, urlAsli, fotos[idx].id, cap, event.threadID, event.messageID)
              terkirim = true
              break
            } catch (e) {}
          }
          if (!terkirim) {
            await api.sendImage(fotos[idx].thumbBuffer, cap, event.threadID, event.messageID)
          }
          return true
        }
        api.sendMessage(`Pilihan gak ada, pencarian hangus.`, event.threadID, event.messageID)
        return true
      }
    })
  } catch (e) {
    return api.sendMessage("Tidak ada hasil dari pencarian kamu.", event.threadID, event.messageID)
  }
}

module.exports = {
  hady: {
    nama: "pixiv",
    penulis: "Hady Zen",
    kuldown: 300,
    peran: 0,
    tutor: "<cari> [-r18]",
    kategori: "media",
    harga: "5 (biasa) ¥100 (-r18)"
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    let rawQuery = bersihkanQuery(args)
    if (!rawQuery) {
      return api.sendMessage("Isi yang mau dicari, contoh *,pixiv hatsune miku* atau *,pixiv hatsune miku -r18*", event.threadID, event.messageID)
    }
    const isR18 = /(?:^|\s)-r18(?:\s|$)/i.test(rawQuery)
const query = rawQuery.replace(/(?:^|\s)-r18(?=\s|$)/gi, "").trim()
if (!query) {
return api.sendMessage("Isi kata kunci pencariannya sebelum atau sesudah -r18.", event.threadID, event.messageID)
}
api.setMessageReaction("⌛️", event.messageID)
return await cariBaru(api, event, query, isR18, getData, setUser)
}
}