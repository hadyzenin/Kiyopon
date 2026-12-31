/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const fs = require("node:fs");
const path = require("node:path");
const axios = require("axios");
const GITHUB_OWNER = "hadyzenin";
const GITHUB_REPO = "Kiyopon";
const GITHUB_BRANCH = "main";
const ROOT = path.join(__dirname, "..");
const FILES = ["hady-zen/kiyopon.json", "hady-zen/arkn.json", "hady-zen/ba.json", "hady-zen/fish.json"];
const LEWATI = new Set(["node_modules", ".git", "cache", "session", "auth"]);
const LEWATI_PATH = ["hady-zen/session", "hady-zen/assets"];
function dilewati(rel) {
  const r = rel.replace(/\\/g, "/").replace(/\/$/, "");
  return LEWATI_PATH.some(p => r === p || r.startsWith(p + "/"));
}
function headers() {
  return { Authorization: `Bearer ${global.Ayanokoji.gittoken}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "hady-zen" };
}
async function ambilSha(pathFile) {
  try {
    const res = await axios.get(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${pathFile}`, { headers: headers(), params: { ref: GITHUB_BRANCH }, timeout: 60000 });
    return res.data?.sha || null;
  } catch (e) {
    if (e.response?.status === 404) return null;
    throw e;
  }
}
async function bacaFile(lokal) {
  for (let coba = 0; coba < 10; coba++) {
    const buffer = fs.readFileSync(lokal);
    if (buffer.length) {
      if (!lokal.endsWith(".json")) return buffer;
      try { JSON.parse(buffer); return buffer; } catch {}
    }
    await new Promise(r => setTimeout(r, 300));
  }
  return null;
}
function isiFolder(rel) {
  if (dilewati(rel)) return [];
  const hasil = [];
  for (const f of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    const r = `${rel}/${f.name}`;
    if (dilewati(r)) continue;
    if (f.isDirectory()) { if (!LEWATI.has(f.name)) hasil.push(...isiFolder(r)); }
    else if (f.isFile()) hasil.push(r);
  }
  return hasil;
}
function cari(nama, dir = ROOT, rel = "") {
  const hasil = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${f.name}` : f.name;
    if (dilewati(r)) continue;
    if (f.name === nama) hasil.push(r);
    if (f.isDirectory() && !LEWATI.has(f.name)) hasil.push(...cari(nama, path.join(dir, f.name), r));
  }
  return hasil;
}
async function backupFile(rel) {
  if (dilewati(rel)) return { rel, status: "dilewati" };
  const lokal = path.join(ROOT, rel);
  if (!fs.existsSync(lokal)) return { rel, status: "tidak ada" };
  const buffer = await bacaFile(lokal);
  if (!buffer) return { rel, status: "kosong/rusak, dilewati" };
  const sha = await ambilSha(rel);
  await axios.put(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${rel}`, { message: `Hady Zen'in`, content: buffer.toString("base64"), branch: GITHUB_BRANCH, ...(sha ? { sha } : {}) }, { headers: headers(), maxContentLength: Infinity, maxBodyLength: Infinity, timeout: 120000 });
  return { rel, status: `${(buffer.length / 1024).toFixed(1)} KB` };
}
module.exports = {
  hady: { nama: "backup", penulis: "Hady Zen", kuldown: 10, peran: 2, tutor: "[file/folder]", kategori: "admin", harga: 0 },
  Ayanokoji: async function ({ api, event, args }) {
    if (!global.Ayanokoji?.gittoken) return api.sendMessage("gittoken belum diset di global.Ayanokoji.", event.threadID, event.messageID);
    const input = (args?.join(" ") || event.body?.split(/\s+/).slice(1).join(" ") || "").trim().replace(/\/$/, "");
    let daftar = FILES;
    if (input) {
      if (input.includes("..")) return api.sendMessage("Path tidak boleh keluar folder bot.", event.threadID, event.messageID);
      let target = input.replace(/^\.?\//, "");
      if (dilewati(target)) return api.sendMessage(`${target} masuk daftar lewati, tidak akan di-backup.`, event.threadID, event.messageID);
      if (!fs.existsSync(path.join(ROOT, target))) {
        const ketemu = cari(path.basename(target));
        if (!ketemu.length) return api.sendMessage(`${input} tidak ditemukan.`, event.threadID, event.messageID);
        if (ketemu.length > 1) return api.sendMessage(`Ada ${ketemu.length} yang bernama ${path.basename(target)}, sebutkan path-nya:\n\n${ketemu.map(k => `,backup ${k}`).join("\n")}`, event.threadID, event.messageID);
        target = ketemu[0];
      }
      if (dilewati(target)) return api.sendMessage(`${target} masuk daftar lewati, tidak akan di-backup.`, event.threadID, event.messageID);
      daftar = fs.statSync(path.join(ROOT, target)).isDirectory() ? isiFolder(target) : [target];
      if (!daftar.length) return api.sendMessage(`Folder ${target} kosong atau isinya dilewati semua.`, event.threadID, event.messageID);
    }
    daftar = daftar.filter(rel => !dilewati(rel));
    const hasil = [];
    for (const rel of daftar) {
      try {
        const r = await backupFile(rel);
        hasil.push(`- ${r.rel} (${r.status})`);
      } catch (e) {
        hasil.push(`- ${rel} (gagal: ${e.response?.data?.message || e.message})`);
      }
      await new Promise(r => setTimeout(r, 300));
    }
    return api.sendMessage(`Berhasil backup\n\n${hasil.join("\n")}`, event.threadID, event.messageID);
  },
};