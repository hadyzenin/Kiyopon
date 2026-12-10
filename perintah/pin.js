const sharp = require("sharp")

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = {
  jumlahFoto: 12,
  durasiSesi: 60 * 1000,
  canvas: { width: 1080, height: 1080, pad: 12, header: 0, footer: 0, cols: 4, rows: 3 },
  warnaBg: { r: 12, g: 12, b: 18 }
}

function bersihkanQuery(args) {
  return args.join(" ").replace(/^\.?\s*pin\s+/i, "").trim()
}

async function cariPinterest(query) {
  const sourceUrl = `/search/pins/?q=${encodeURIComponent(query)}&rs=typed`
  const data = { options: { query, scope: "pins", bookmarks: [""], page_size: 30 }, context: {} }
  const url = "https://www.pinterest.com/resource/BaseSearchResource/get/" +
    `?source_url=${encodeURIComponent(sourceUrl)}` +
    `&data=${encodeURIComponent(JSON.stringify(data))}&_=${Date.now()}`
  const res = await fetch(url, {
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
  const links = []
  for (const item of results) {
    const img = item?.images?.orig?.url || item?.images?.["736x"]?.url || item?.images?.["564x"]?.url
    if (img && !links.includes(img)) links.push(img)
    if (links.length >= CONFIG.jumlahFoto) break
  }
  return links
}

async function downloadGambar(links) {
  const buffers = []
  for (const link of links) {
    try {
      const res = await fetch(link, { headers: { "User-Agent": "Mozilla/5.0", "Referer": "https://www.pinterest.com/" } })
      if (!res.ok) continue
      const buffer = Buffer.from(await res.arrayBuffer())
      if (buffer.length < 5000) continue
      buffers.push(buffer)
    } catch {}
    if (buffers.length >= CONFIG.jumlahFoto) break
  }
  return buffers
}

async function buatCanvas(buffers) {
  const { width: W, height: H, pad, header: headerH, footer: footerH, cols, rows } = CONFIG.canvas
  const cellW = Math.floor((W - pad * (cols + 1)) / cols)
  const cellH = Math.floor((H - headerH - footerH - pad * (rows + 1)) / rows)
  const bg = await sharp({ create: { width: W, height: H, channels: 3, background: CONFIG.warnaBg } }).png().toBuffer()
  const composites = []
  for (let i = 0; i < buffers.length; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = pad + col * (cellW + pad)
    const y = headerH + pad + row * (cellH + pad)
    const foto = await sharp(buffers[i]).resize(cellW, cellH, { fit: "cover" }).png().toBuffer()
    composites.push({ input: foto, left: x, top: y })
    const nomor = String(i + 1).padStart(2, "0")
    const badge = Buffer.from(`<svg width="62" height="28"><rect width="62" height="28" rx="8" fill="black" fill-opacity="0.85"/><text x="31" y="20" font-family="Arial" font-size="16" font-weight="bold" fill="white" text-anchor="middle">${nomor}</text></svg>`)
    composites.push({ input: badge, left: x + 8, top: y + 8 })
  }
  return sharp(bg).composite(composites).jpeg({ quality: 88 }).toBuffer()
}

async function cariBaru(api, event, query, getData, setUser) {
  const userData = getData(event.senderID)
  if (!userData || (userData.yen || 0) < 3) {
    api.sendMessage("Yen kamu tidak cukup, butuh *3 yen* buat pin.", event.threadID, event.messageID)
    return
  }
  try {
    const links = await cariPinterest(query)
    if (links.length === 0) return api.sendMessage(`Gak ketemu foto buat: ${query}`, event.threadID, event.messageID)
    const buffers = await downloadGambar(links)
    if (buffers.length === 0) return api.sendMessage("Gambarnya *ke-block* Pinterest, coba lagi dalam 1 menit.", event.threadID, event.messageID)
    const canvas = await buatCanvas(buffers)
    const caption = `Balas foto ini, ketik *1 - ${buffers.length}* buat ambil fotonya\nBerlaku *1 menit*, balas 1x langsung hangus.`
    const info = await api.sendImage(canvas, caption, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return
    setUser(event.senderID, "yen", (userData.yen || 0) - 3)
    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSesi)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const teks = (text || "").trim()
        if (/^\d+$/.test(teks)) {
          const idx = parseInt(teks) - 1
          if (idx < 0 || idx >= buffers.length) {
            api.sendMessage(`Nomor gak ada, pilih *1 sampai ${buffers.length}*.`, event.threadID, event.messageID)
            return true
          }
          api.sendImage(buffers[idx], `${query} (${idx + 1}/${buffers.length})`, event.threadID, event.messageID)
          return true
        }
        api.sendMessage(`Balas pakai angka *1 sampai ${buffers.length}*.`, event.threadID, event.messageID)
        return true
      }
    })
  } catch (e) {
    return api.sendMessage(`Tidak ada hasil dari pencarian kamu.`, event.threadID, event.messageID)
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
    const query = bersihkanQuery(args);
    if (!query) return api.sendMessage("Isi yang mau dicari, contoh *.pin kucing*", event.threadID, event.messageID)
    return await cariBaru(api, event, query, getData, setUser)
  }
                           }
