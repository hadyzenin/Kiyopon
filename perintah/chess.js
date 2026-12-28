const axios = require("axios")
const crypto = require("node:crypto")
const Canvas = require("canvas")
const path = require("node:path")
const fs = require("node:fs")

const FB = "https://hady-c34e8-default-rtdb.asia-southeast1.firebasedatabase.app"
const WEB = "https://hady-kiyopon.vercel.app/"

const BASE_DIR = path.join(process.cwd(), "hady-zen")
const CACHE_DIR = path.join(BASE_DIR, "assets", "cache")
fs.mkdirSync(CACHE_DIR, { recursive: true })

const DEFAULT_BG = "https://pomf2.lain.la/f/5kb9tt5d.png"

const KULDOWN = { main: 140, top: 80 } 
if (!global.KiyoponKuldown) global.KiyoponKuldown = new Map()

function cekKuldown(game, jenis, id) {
  const kunci = `${game}:${jenis}:${id}`
  const sisa = (global.KiyoponKuldown.get(kunci) || 0) - Date.now()
  if (sisa > 0) return Math.ceil(sisa / 1000)
  global.KiyoponKuldown.set(kunci, Date.now() + KULDOWN[jenis] * 1000)
  return 0
}

async function loadSafe(url) {
  try {
    if (!url) return null
    if (Buffer.isBuffer(url)) return await Canvas.loadImage(url)
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })
    if (!res.ok) return null
    return await Canvas.loadImage(Buffer.from(await res.arrayBuffer()))
  } catch { return null }
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height)
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s)
}

async function kirimTopChess(api, event, getData) {
  const { threadID, messageID } = event
  let allData
  try {
    allData = getData()
  } catch {
    return api.sendMessage("Gagal ambil database!", threadID, messageID)
  }

  const list = Object.entries(allData)
    .map(([id, data]) => ({
      id,
      chess: data.chess || 0,
      nama: data.nama || data.name || id,
      bg: data.bg || null
    }))
    .filter(u => u.chess > 0)
    .sort((a, b) => b.chess - a.chess)
    .slice(0, 10)

  if (!list.length) {
    return api.sendMessage("Belum ada yang main Chess.", threadID, messageID)
  }

  const defaultBgImg = await loadSafe(DEFAULT_BG)
  await Promise.all(list.map(async (u) => {
    u.bgImg = await loadSafe(u.bg) || defaultBgImg
  }))

  const W = 900, margin = 40
  const colW = W - margin * 2
  const rowH = 78, rowGap = 12, headerH = 56
  const H = margin + 84 + headerH + list.length * rowH + (list.length - 1) * rowGap + margin

  const canvas = Canvas.createCanvas(W, H)
  const ctx = canvas.getContext("2d")
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
  bgGrad.addColorStop(0, "#0b1c33")
  bgGrad.addColorStop(0.35, "#122a47")
  bgGrad.addColorStop(0.7, "#10263f")
  bgGrad.addColorStop(1, "#0d2138")
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  ctx.save()
  for (let y = 0; y < H; y += 180) {
    ctx.fillStyle = "rgba(255,255,255,0.025)"
    ctx.fillRect(0, y, W, 90)
  }
  ctx.restore()

  ctx.save()
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = "900 48px Sans"
  ctx.shadowColor = "rgba(255,200,60,0.95)"
  ctx.shadowBlur = 26
  ctx.fillStyle = "#ffd75e"
  ctx.fillText("♛", W / 2 - 222, margin + 34)
  ctx.shadowColor = "rgba(120,170,255,0.9)"
  ctx.fillStyle = "#ffffff"
  ctx.fillText("TOP CHESS", W / 2 + 24, margin + 34)
  ctx.restore()

  ctx.save()
  ctx.fillStyle = "#1e9be0"
  ctx.shadowColor = "rgba(30,155,224,0.9)"
  ctx.shadowBlur = 10
  ctx.fillRect(margin, margin + 72, W - margin * 2, 3)
  ctx.restore()

  const warna = "#a78bfa"
  const bx = margin, by = margin + 84

  ctx.save()
  ctx.textBaseline = "middle"
  ctx.font = "900 30px Sans"
  ctx.shadowColor = warna
  ctx.shadowBlur = 16
  ctx.fillStyle = warna
  ctx.fillText("TOP SKOR", bx + 6, by + headerH / 2)
  ctx.shadowBlur = 0
  const line = ctx.createLinearGradient(bx, 0, bx + colW, 0)
  line.addColorStop(0, warna)
  line.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = line
  ctx.beginPath()
  ctx.roundRect(bx + 6, by + headerH - 6, colW - 12, 3, 2)
  ctx.fill()
  ctx.restore()

  const medali = ["#ffd700", "#d7d7d7", "#e08a4c"]

  list.forEach((u, i) => {
    const x = bx
    const y = by + headerH + i * (rowH + rowGap)
    const cy = y + rowH / 2

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, colW, rowH, 16)
    ctx.clip()
    if (u.bgImg) drawCover(ctx, u.bgImg, x, y, colW, rowH)
    const gelap = ctx.createLinearGradient(x, y, x + colW, y)
    gelap.addColorStop(0, "rgba(4,8,24,0.72)")
    gelap.addColorStop(0.45, "rgba(4,8,24,0.28)")
    gelap.addColorStop(1, "rgba(4,8,24,0.72)")
    ctx.fillStyle = gelap
    ctx.fillRect(x, y, colW, rowH)
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, colW, rowH, 16)
    ctx.lineWidth = i < 3 ? 3 : 2
    ctx.strokeStyle = i < 3 ? medali[i] : "rgba(255,255,255,0.25)"
    if (i < 3) { ctx.shadowColor = medali[i]; ctx.shadowBlur = 16 }
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.arc(x + 42, cy, 24, 0, Math.PI * 2)
    ctx.fillStyle = i < 3 ? medali[i] : "rgba(10,16,40,0.85)"
    if (i < 3) { ctx.shadowColor = medali[i]; ctx.shadowBlur = 16 }
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.lineWidth = 2
    ctx.strokeStyle = "rgba(255,255,255,0.65)"
    ctx.stroke()
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = "900 26px Sans"
    ctx.fillStyle = i < 3 ? "#1a1200" : "#ffffff"
    ctx.fillText(String(i + 1), x + 42, cy + 1)
    ctx.restore()

    const val = `${u.chess.toLocaleString("id-ID")}`
    ctx.save()
    ctx.font = "900 25px Sans"
    const valW = ctx.measureText(val).width
    const pillW = valW + 36, pillH = 44
    const pillX = x + colW - pillW - 14, pillY = cy - pillH / 2
    ctx.beginPath()
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2)
    ctx.fillStyle = "rgba(4,8,24,0.78)"
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = warna
    ctx.shadowColor = warna
    ctx.shadowBlur = 12
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#ffffff"
    ctx.fillText(val, pillX + pillW / 2, cy + 1)
    ctx.restore()

    let nama = String(u.nama)
    ctx.save()
    ctx.textBaseline = "middle"
    ctx.font = "900 27px Sans"
    const maxNamaW = pillX - (x + 84) - 18
    while (ctx.measureText(nama).width > maxNamaW && nama.length > 1) {
      nama = nama.slice(0, -1)
    }
    if (nama !== String(u.nama)) nama += "…"
    ctx.shadowColor = "rgba(0,0,0,0.95)"
    ctx.shadowBlur = 10
    ctx.fillStyle = "#ffffff"
    ctx.fillText(nama, x + 84, cy)
    ctx.shadowBlur = 0
    ctx.fillText(nama, x + 84, cy)
    ctx.restore()
  })

  const buffer = canvas.toBuffer("image/png")
  fs.mkdirSync(CACHE_DIR, { recursive: true })
  const tmpPath = path.join(CACHE_DIR, `topchess_${Date.now()}.png`)
  fs.writeFileSync(tmpPath, buffer)
  try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID) }
  finally { setTimeout(() => { try { fs.unlinkSync(tmpPath) } catch {} }, 10000) }
}

module.exports = {
  hady: {
    nama: "chess",
    penulis: "Hady Zen",
    kuldown: 0,
    peran: 0,
    tutor: "<top>",
    kategori: "game",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData }) {
    try {
      const isTop = (args[0] || "").toLowerCase() === "top"
      const sisa = cekKuldown("chess", isTop ? "top" : "main", event.senderID)
      if (sisa) {
        return api.sendMessage("Sabar dong :v", event.threadID, event.messageID)
      }

      if (isTop) {
        return kirimTopChess(api, event, getData)
      }

      const token = crypto.randomBytes(16).toString("hex")
      await axios.put(`${FB}/chess/tokens/${token}.json`, {
        id: event.senderID,
        exp: Date.now() + 20 * 60 * 1000
      })
      api.sendMessage(`*Kiyopon Chess*\n\n*100* Skor *2* yen\nLink berlaku 20 menit.\nBuka untuk main:\n${WEB}chess?token=${token}`, event.threadID, event.messageID)
    } catch (e) {
      api.sendMessage("Error: " + e.message, event.threadID, event.messageID)
    }
  }
}
