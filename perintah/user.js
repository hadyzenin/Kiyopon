/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */
const fs = require("node:fs");
const path = require("node:path");

const BAN_PATH = path.join(process.cwd(), "hady-zen", "ban.json");

function bacaBan() {
  try {
    const isi = JSON.parse(fs.readFileSync(BAN_PATH, "utf8"));
    return Array.isArray(isi) ? isi.map(String) : [];
  } catch {
    return [];
  }
}

function simpanBan(daftar) {
  fs.mkdirSync(path.dirname(BAN_PATH), { recursive: true });
  fs.writeFileSync(BAN_PATH, JSON.stringify(daftar, null, 2));
}

const normalId = (id) => String(id || "").replace(/[^0-9]/g, "");

function cariMentionedJid(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 5) return null;
  if (Array.isArray(obj.mentionedJid) && obj.mentionedJid.length > 0) return obj.mentionedJid[0];
  if (Array.isArray(obj.mentionedJids) && obj.mentionedJids.length > 0) return obj.mentionedJids[0];
  if (Array.isArray(obj.mentions) && obj.mentions.length > 0) {
    const m = obj.mentions[0];
    return typeof m === "string" ? m : (m.id || m.jid || m);
  }
  for (const k in obj) {
    const r = cariMentionedJid(obj[k], depth + 1);
    if (r) return r;
  }
  return null;
}

module.exports = {
  hady: {
    nama: "user",
    penulis: "Hady Zen",
    kuldown: 5,
    peran: 2,
    tutor: "ban <@tag/reply/id> | unban <@tag/reply/id>",
    kategori: "admin",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args }) {
    const { threadID, messageID } = event;
    const sub = (args[0] || "").toLowerCase();

    if (sub !== "ban" && sub !== "unban") {
      return api.sendMessage("Sub command-nya cuma *ban* atau *unban*.", threadID, messageID);
    }

    const sisa = args.slice(1);
    let targetID = event.isReply ? event.repliedSender : null;
    if (!targetID) targetID = cariMentionedJid(event);
    if (!targetID && sisa[0] && normalId(sisa[0])) {
      targetID = sisa[0].includes("@") ? sisa[0] : `${normalId(sisa[0])}@lid`;
    }

    if (!targetID) {
      return api.sendMessage(`Tag, balas pesan, atau tulis ID-nya.`, threadID, messageID);
    }

    if (normalId(targetID) === normalId(event.senderID)) {
      return api.sendMessage("Kamu tidak bisa ban diri sendiri.", threadID, messageID);
    }

    const daftar = bacaBan();
    const index = daftar.findIndex((id) => normalId(id) === normalId(targetID));

    if (sub === "unban") {
      if (index === -1) return api.sendMessage(`${targetID} memang tidak ada di daftar ban.`, threadID, messageID);
      daftar.splice(index, 1);
      simpanBan(daftar);
      return api.sendMessage(`Berhasil unban *${targetID}*`, threadID, messageID);
    }

    if (index !== -1) return api.sendMessage(`${targetID} sudah ada di daftar ban.`, threadID, messageID);
    daftar.push(String(targetID));
    simpanBan(daftar);
    return api.sendMessage(`Berhasil ban *${targetID}*, chat-nya tidak akan direspon.`, threadID, messageID);
  }
};