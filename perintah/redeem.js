const path = require("node:path");
const fs = require("node:fs");
const moment = require("moment-timezone");

const TZ = "Asia/Jakarta";
const nowTZ = () => moment.tz(TZ).valueOf();

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const DATA_PATH = path.join(BASE_DIR, "redeem.json");
fs.mkdirSync(BASE_DIR, { recursive: true });

function load() {
  try {
    const raw = fs.readFileSync(DATA_PATH, "utf8");
    if (raw.trim()) return JSON.parse(raw);
  } catch {}
  return {};
}
function save(data) {
  fs.mkdirSync(BASE_DIR, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}
function parseExpired(str) {
  if (!str || str === "-") return null;
  const m = moment.tz(str, ["DD-MM-YYYY HH:mm", "DD-MM-YYYY", "DD/MM/YYYY HH:mm", "DD/MM/YYYY"], true, TZ);
  if (!m.isValid()) return NaN;
  if (!str.includes(":")) m.endOf("day");
  return m.valueOf();
}
function fmtDate(ts) {
  if (!ts) return "Tidak ada";
  return moment.tz(ts, TZ).locale("id").format("DD MMM YYYY, HH.mm");
}

module.exports = {
  hady: {
    nama: "redeem",
    penulis: "Hady Zen",
    kuldown: 5,
    peran: 0,
    tutor: "<kode> <add/del/list>",
    kategori: "GAME",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const userID = String(event.senderID);
    const reply = (msg) => api.sendMessage(msg, event.threadID, event.messageID);
    const isAdmin = () => (global.Ayanokoji?.admin || []).map(String).includes(userID);
    const data = load();
    let changed = false;
    for (const [kode, r] of Object.entries(data)) {
      if (r.expired && r.expired <= nowTZ()) {
        delete data[kode];
        changed = true;
      }
    }
    if (changed) save(data);
    const cmd = (args[0] || "").toLowerCase();

    const INFO_ADMIN = `*REDEEM ADMIN*

,redeem add *<kode> y= e= t= q= ex=*
,redeem list - Lihat semua kode
,redeem del *<kode>* - Hapus kode

Isi bebas, wajib ada *salah satu* (yen, exp, title).
y = yen, e = exp, t = title (pakai _ buat spasi)
q = quote (kosong = 1), ex = expired *DD-MM-YYYY* (kosong = selamanya)`;

    if (!cmd) return reply(isAdmin() ? INFO_ADMIN : "Masukkan *kode redeem* yang mau ditukar.");

    if (cmd === "add") {
      if (!isAdmin()) return reply("Cuma *admin* yang bisa add redeem.");
      const kode = (args[1] || "").toUpperCase();
      const raw = args.slice(2).join(" ");
      const opt = {};
      for (const m of raw.matchAll(/(\w+)=([^\s]+)/g)) opt[m[1].toLowerCase()] = m[2];
      const yen = parseInt(opt.y ?? opt.yen, 10) || 0;
      const exp = parseInt(opt.e ?? opt.exp, 10) || 0;
      const quota = parseInt(opt.q ?? opt.quota, 10) || 1;
      const expired = parseExpired(opt.ex ?? opt.expired);
      const titleRaw = opt.t ?? opt.title;
      const title = titleRaw ? titleRaw.replace(/_/g, " ") : null;
      if (!kode || (!yen && !exp && !title)) return reply(INFO_ADMIN);
      if (data[kode]) return reply(`Kode *${kode}* masih aktif, hapus dulu pakai ,*redeem del ${kode}* kalau mau bikin ulang.`);
      if (quota < 1) return reply("Quota minimal *1* orang.");
      if (isNaN(expired)) return reply("Format expired salah, pakai *ex=DD-MM-YYYY*.");
      if (expired && expired <= nowTZ()) return reply("Tanggal expired sudah lewat.");
      data[kode] = { yen, exp, title, quota, expired, usedBy: [], createdBy: userID, createdAt: nowTZ() };
      save(data);
      const hadiah = [];
      if (yen) hadiah.push(`Yen: *${yen}*`);
      if (exp) hadiah.push(`Exp: *${exp}*`);
      if (title) hadiah.push(`Title: *${title}*`);
      return reply(`*REDEEM DIBUAT*\nKode: *${kode}*\n${hadiah.join("\n")}\nQuota: *${quota} orang*\nExpired: *${fmtDate(expired)}*`);
    }

    if (cmd === "list") {
      if (!isAdmin()) return reply("Cuma *admin* yang bisa lihat list redeem.");
      const codes = Object.entries(data);
      if (!codes.length) return reply("Belum ada kode redeem.");
      const text = codes.map(([kode, r]) => {
        const status = r.usedBy.length >= r.quota ? "HABIS" : "AKTIF";
        const hadiah = [];
        if (r.yen) hadiah.push(`Yen ${r.yen}`);
        if (r.exp) hadiah.push(`Exp ${r.exp}`);
        if (r.title) hadiah.push(`Title ${r.title}`);
        return `*${kode}* [${status}] ${hadiah.join(" | ")} | Quota ${r.usedBy.length}/${r.quota} | Expired ${fmtDate(r.expired)}`;
      }).join("\n");
      return reply(`*LIST REDEEM*\n${text}`);
    }

    if (cmd === "del") {
      if (!isAdmin()) return reply("Cuma *admin* yang bisa hapus redeem.");
      const kode = (args[1] || "").toUpperCase();
      if (!kode) return reply(INFO_ADMIN);
      if (!data[kode]) return reply("Kode itu gak ada.");
      delete data[kode];
      save(data);
      return reply(`Kode *${kode}* berhasil dihapus.`);
    }

    const kode = cmd.toUpperCase();
    const r = data[kode];
    if (!r) return reply("Kode redeem *tidak ditemukan*.");
    if (r.usedBy.map(String).includes(userID)) return reply("Kamu sudah pernah redeem kode ini.");
    if (r.usedBy.length >= r.quota) return reply("Quota kode redeem sudah *habis*.");

    const user = typeof getData === "function" ? getData(userID) : null;
    if (r.yen) setUser(userID, "yen", (Number(user?.yen) || 0) + r.yen);
    if (r.exp) setUser(userID, "exp", (Number(user?.exp) || 0) + r.exp);
    if (r.title) setUser(userID, "title", r.title);

    r.usedBy.push(userID);
    save(data);

    const hadiah = [];
    if (r.yen) hadiah.push(`*${r.yen} yen*`);
    if (r.exp) hadiah.push(`*${r.exp} exp*`);
    if (r.title) hadiah.push(`title *${r.title}*`);
    return reply(`Kamu dapat ${hadiah.join(", ") || "tidak ada hadiah"}.`);
  }
};
