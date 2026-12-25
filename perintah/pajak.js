const fs = require("node:fs");
const path = require("node:path");
const moment = require("moment-timezone");

const PAJAK_PATH = path.join(process.cwd(), "hady-zen", "pajak.json");
const INTERVAL = 7 * 24 * 60 * 60 * 1000;

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function format(waktu) {
  const m = moment(waktu).tz("Asia/Jakarta");
  return `${HARI[m.day()]}, ${m.date()} ${BULAN[m.month()]} ${m.year()} - ${m.format("HH.mm")}`;
}

module.exports = {
  hady: {
    nama: "pajak",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "",
    kategori: "info"
  },
  Ayanokoji: async function ({ api, event }) {
    const { threadID, messageID } = event;

    let info = null;
    try {
      if (fs.existsSync(PAJAK_PATH)) {
        info = JSON.parse(fs.readFileSync(PAJAK_PATH, "utf-8"));
      }
    } catch {}

    if (!info || !info.terakhir) {
      return api.sendMessage("Pajak belum pernah jalan.", threadID, messageID);
    }

    const terakhir = info.terakhir;
    const berikutnya = terakhir + INTERVAL;
    const sisa = berikutnya - Date.now();

    let sisaTeks;
    if (sisa <= 0) {
      sisaTeks = "sekarang";
    } else {
      const hari = Math.floor(sisa / (24 * 60 * 60 * 1000));
      const jam = Math.floor((sisa % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      const menit = Math.floor((sisa % (60 * 60 * 1000)) / (60 * 1000));
      sisaTeks = hari > 0 ? `${hari} hari ${jam} jam` : jam > 0 ? `${jam} jam ${menit} menit` : `${menit} menit`;
    }
const teks =
  `🧾 *PAJAK MINGGUAN*\n` +
  `─────────────────\n` +
  `Terakhir: *${format(terakhir)} WIB*\n` +
  `Berikutnya: *${format(berikutnya)} WIB*\n` +
  `Sisa waktu: *${sisaTeks} lagi*\n` +
  `─────────────────\n` +
  `Pajak *30%* buat yen di atas *10.000*.`;

    return api.sendMessage(teks, threadID, messageID);
  }
};
