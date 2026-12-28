/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */

const axios = require("axios")
const { gittoken } = require('../dyzen');

const GITHUB_TOKEN = gittoken;
const GITHUB_OWNER = "hadyzenin"
const GITHUB_REPO = "hady-link"
const GITHUB_BRANCH = "main"
const UMUR_MAKS = 365 * 24 * 60 * 60 * 1000

const headers = {
  "Authorization": `Bearer ${GITHUB_TOKEN}`,
  "Accept": "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "hady-zen"
}

async function daftarFile(folder) {
  try {
    const res = await axios.get(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${folder}`,
      { headers, params: { ref: GITHUB_BRANCH }, timeout: 60000 }
    )
    return Array.isArray(res.data) ? res.data.filter(f => f.type === "file") : []
  } catch (e) {
    if (e.response?.status === 404) return []
    throw e
  }
}

function nomorDariNama(nama) {
  const cocok = nama.match(/^hady(\d+)\./)
  return cocok ? parseInt(cocok[1]) : null
}

async function uploadKeFolder(buffer, ext, folder) {
  const files = await daftarFile(folder)
  let nomor = 0
  for (const file of files) {
    const n = nomorDariNama(file.name)
    if (n && n > nomor) nomor = n
  }

  for (let coba = 0; coba < 5; coba++) {
    nomor++
    const namaFile = `hady${nomor}.${ext}`
    const pathFile = `${folder}/${namaFile}`

    try {
      const res = await axios.put(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${pathFile}`,
        {
          message: `upload ${namaFile}`,
          content: buffer.toString("base64"),
          branch: GITHUB_BRANCH
        },
        {
          headers,
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          timeout: 60000
        }
      )

      return res.data?.content?.download_url ||
        `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${pathFile}`
    } catch (e) {
      if (e.response?.status === 422) continue
      throw e
    }
  }

  throw new Error("Gagal cari nomor file kosong")
}

async function upgit(buffer, format) {
  const url = await uploadKeFolder(buffer, format.ext, "media")
  hapusgit().catch(() => {})
  return url
}

async function upkode(buffer) {
  if (typeof buffer === "string") buffer = Buffer.from(buffer, "utf8")
  return uploadKeFolder(buffer, "js", "kode")
}

async function hapusgit() {
  const sekarang = Date.now()
  if (global.terakhirBersih && sekarang - global.terakhirBersih < 24 * 60 * 60 * 1000) return
  global.terakhirBersih = sekarang

  const files = (await daftarFile("media"))
    .filter(f => nomorDariNama(f.name) !== null)
    .sort((a, b) => nomorDariNama(a.name) - nomorDariNama(b.name))

  for (const file of files) {
    try {
      const res = await axios.get(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/commits`,
        {
          headers,
          params: { path: file.path, sha: GITHUB_BRANCH, per_page: 1 },
          timeout: 60000
        }
      )
      const tanggal = res.data?.[0]?.commit?.committer?.date
      if (!tanggal) continue
      if (sekarang - new Date(tanggal).getTime() < UMUR_MAKS) break

      await axios.delete(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${file.path}`,
        {
          headers,
          data: {
            message: `hapus foto lama ${file.name}`,
            sha: file.sha,
            branch: GITHUB_BRANCH
          },
          timeout: 60000
        }
      )
      console.log("[github] foto lama dihapus:", file.name)
    } catch (e) {
      console.log("[github] gagal cek/hapus", file.name, e.response?.data?.message || e.message)
    }
  }
}

module.exports = { upgit, upkode, hapusgit }
