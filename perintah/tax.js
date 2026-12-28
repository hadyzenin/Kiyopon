const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const SAHAM_PATH = path.join(BASE_DIR, "saham.json");
const BA_PATH = path.join(BASE_DIR, "ba.json");
const ARKN_PATH = path.join(BASE_DIR, "arkn.json");
const FISH_PATH = path.join(BASE_DIR, "fish.json");

function loadJson(file) {
  try {
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8") || "{}");
  } catch { return {}; }
}

function fmtYen(n) {
  return "¥" + Math.round(Number(n) || 0).toLocaleString("id-ID");
}

function tarifPajak(nilaiBersih) {
  if (nilaiBersih <= 0) return 0;
  return 30;
}

function totalHargaItem(data, userID) {
  const items = Array.isArray(data[userID]) ? data[userID] : [];
  return items.reduce((s, item) => s + (Number(item?.harga) || 0), 0);
}

function totalHargaFish(data, userID) {
  const inv = data[userID]?.inv || {};
  return Object.values(inv).reduce((s, ikan) => s + (Number(ikan?.totalHarga) || 0), 0);
}

module.exports = {
  hady: {
    nama: "tax",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "",
    kategori: "info"
  },
  Ayanokoji: async function ({ api, event, getData }) {
    const userID = event.senderID;

    const yen = Number(getData(userID)?.yen || 0) || 0;

    const itemBa = totalHargaItem(loadJson(BA_PATH), userID);
    const itemArkn = totalHargaItem(loadJson(ARKN_PATH), userID);
    const itemFish = totalHargaFish(loadJson(FISH_PATH), userID);
    const totalItem = itemBa + itemArkn + itemFish;

    const saham = loadJson(SAHAM_PATH);
    const pf = saham[userID] || {};
    const totalSaham = Object.values(pf).reduce((s, hold) => {
      if (!hold) return s;
      if (hold.modal !== undefined) return s + (Number(hold.modal) || 0);
      return s + (Number(hold.amount) || 0) * (Number(hold.avg) || 0);
    }, 0);

    const nilaiBersih = yen + totalItem + totalSaham;
    const tarif = tarifPajak(nilaiBersih);

    const teks =
      `*Total Aset*\n\n` +
      `• *Nilai bersih*: ${fmtYen(nilaiBersih)}\n` +
      `• *Yen*: ${fmtYen(yen)}\n` +
      `• *Ba*: ${fmtYen(itemBa)}\n` +
      `• *Arkn*: ${fmtYen(itemArkn)}\n` +
      `• *Fish*: ${fmtYen(itemFish)}\n` +
      `• *Saham*: ${fmtYen(totalSaham)}\n` +
      `• *Pajak*: ${tarif}% (Mingguan)`;

    return api.sendMessage(teks, event.threadID, event.messageID);
  }
};
