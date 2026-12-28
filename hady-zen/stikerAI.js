/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */

const fs = require("node:fs");
const path = require("node:path");
const { Sticker } = require("wa-sticker-formatter");

const STICKER_LINKS = [
  "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/stiker1.png",
    "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/stiker2.png",
    "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/stiker3.png",
    "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/stiker4.png",
    "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/stiker5.png",
    "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/stiker6.png",
];

async function stikerAI() {
  const link = STICKER_LINKS[Math.floor(Math.random() * STICKER_LINKS.length)];
  const res = await fetch(link, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error("Gagal ambil link stiker");
  const sticker = new Sticker(Buffer.from(await res.arrayBuffer()), {
    pack: "AI",
    author: "Kiyopon",
    type: "full",
    quality: 100
  });
  const dir = path.join(__dirname, "assets", "cache");
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(dir, `${Date.now()}.webp`);
  fs.writeFileSync(tmpPath, await sticker.toBuffer());
  return tmpPath;
}

module.exports = { stikerAI };
