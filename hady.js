/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */

const { logo, ayanokoji } = require('./hady-zen/log');

if (!process.env.BOT_CHILD) {
  const { spawn } = require("node:child_process");
  (function jalanin() {
    const anak = spawn(process.execPath, [__filename], {
      stdio: "inherit",
      env: { ...process.env, BOT_CHILD: "1" }
    });
    anak.on("exit", (code) => {
      console.log(ayanokoji("restart") + `Kiyopon mati (exit code ${code}), nyalain lagi...`);
      setTimeout(jalanin, 1000);
    });
  })();
  return;
}
try {
  require("node:v8").setFlagsFromString("--expose-gc");
  global.gc = require("node:vm").runInNewContext("gc");
} catch {}

const express = require('express');
const app = express();
const fs = require('fs');
const path = require('path');
const axios = require("axios");
const { upgit, hapusgit, upkode } = require("./hady-zen/github");
const { DyAI } = require('./hady-zen/kiyoponAI');
const { stikerAI } = require('./hady-zen/stikerAI');
const { version } = require('./package');
const { awalan, nama, admin, maintain, chatdm, setting, nomorBot, firebase, game, gittoken, upscale, arkn, ba } = require('./dyzen');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
ffmpeg.setFfmpegPath(ffmpegPath);
const { kuldown } = require('./hady-zen/kuldown');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, downloadContentFromMessage } = require("@whiskeysockets/baileys");

const kiyopon = logo.ayanokoji;
global.Ayanokoji = { awalan: awalan, nama: nama, admin: admin, logo: logo, game: game, firebase: firebase, gittoken: gittoken, upscale: upscale, arkn: arkn, ba: ba };
if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

//DATA AYANOKOJI
let data = {};
const DB_PATH = path.join('hady-zen', 'kiyopon.json');
const PAJAK_PATH = path.join('hady-zen', 'pajak.json');
const BAN_PATH = path.join("hady-zen", "ban.json");
let banCache = { mtime: 0, ids: new Set() };
const PAJAK = {
    persen: 0.30,
    minimalYen: 10000,
    interval: 7 * 24 * 60 * 60 * 1000
};
if (fs.existsSync(DB_PATH)) {
    data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}
const DEFAULT_USER = {
    "nama": "Kiyopon",
    "yen": 10,
    "exp": 0,
    "level": 1,
    "chat": 0,
    "pp": "",
    "bg": "",
    "title": "",
    "flag": "jp",
    "daily": null,
    "gacha": 0,
    "rein": 0,
    "race": "Human",
    "lovers": "",
    "cmd": 0,
    "streak": 0,
    "skata": 0,
    "mtkez": 0,
    "mtkhard": 0,
    "kimia": 0,
    "rps": 0,
    "sdx": 0,
    "chess": 0,
    "ttt": 0,
    "sos": 0,
    "border": null
};

const normalId = (id) => String(id || "").replace(/[^0-9]/g, "");

function bacaBan() {
  try {
    const stat = fs.statSync(BAN_PATH);
    if (stat.mtimeMs === banCache.mtime) return banCache.ids;
    const isi = JSON.parse(fs.readFileSync(BAN_PATH, "utf8"));
    const ids = new Set();
    const masukin = (v) => {
      const id = normalId(typeof v === "object" && v ? (v.id || v.jid || v.senderID) : v);
      if (id) ids.add(id);
    };
    if (Array.isArray(isi)) isi.forEach(masukin);
    else if (isi && typeof isi === "object") {
      for (const k in isi) if (isi[k]) masukin(k);
    }
    banCache = { mtime: stat.mtimeMs, ids };
    return ids;
  } catch {
    return banCache.ids;
  }
}

function isBanned(id) {
  const nid = normalId(id);
  return !!nid && bacaBan().has(nid);
}

function hapusBanned() {
  let berubah = false;
  for (const id in data) {
    if (isBanned(id)) {
      delete data[id];
      berubah = true;
      console.log(ayanokoji('ban') + `${id} telah di ban.`);
    }
  }
  if (berubah) simpan();
  return berubah;
}

function migrateData() {
    hapusBanned();
    let berubah = false;
    for (const id in data) {
        for (const key in DEFAULT_USER) {
            if (data[id][key] === undefined) {
                data[id][key] = DEFAULT_USER[key];
                berubah = true;
                console.log(ayanokoji('database') + `${id} ditambah field baru: ${key} = ${DEFAULT_USER[key]}`);
            }
        }
    }
    if (berubah) simpan();
}

function addData(id) {
    if (isBanned(id)) {
        if (data[id]) {
            delete data[id];
            simpan();
            console.log(ayanokoji('database') + `${id} ada di ban.json, datanya dihapus.`);
        }
        return false;
    }
    if (!data[id]) {
        data[id] = { ...DEFAULT_USER };
        console.log(ayanokoji('database') + `${id} pengguna baru.`);
        simpan();
    } else {
        let kurang = false;
        for (const key in DEFAULT_USER) {
            if (data[id][key] === undefined) {
                data[id][key] = DEFAULT_USER[key];
                kurang = true;
            }
        }
        if (kurang) simpan();
    }
    return true;
}

function setUser(id, item, value) {
    if (isBanned(id)) {
        if (data[id]) { delete data[id]; simpan(); }
        return;
    }
    if (!data[id]) return;
    const stringItem = ["nama", "pp", "bg", "title", "flag", "daily", "race", "lovers", "border"];
    const numberItem = ["yen", "exp", "level", "chat", "gacha", "rein", "cmd", "streak", "skata", "mtkez", "mtkhard", "kimia", "sdx", "rps", "chess", "ttt", "sos"];
    if (stringItem.includes(item)) {
        data[id][item] = value;
    } else if (numberItem.includes(item)) {
        if (typeof value !== "number" || !Number.isFinite(value)) return;
        data[id][item] = Math.round(value);
    } else {
        return;
    }
    simpan();
}

function getData(id) {
    if (!id) {
        hapusBanned();
        return data;
    }
    if (isBanned(id)) {
        if (data[id]) { delete data[id]; simpan(); }
        return null;
    }
    if (data[id]) {
        for (const key in DEFAULT_USER) {
            if (data[id][key] === undefined) data[id][key] = DEFAULT_USER[key];
        }
    }
    return data[id] || null;
}

function simpan() {
    fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), (err) => {
        if (err) {
            console.log(logo.error + "Terjadi kesalahan pada db: ", err);
        }
    });
}

// AYANOKOJI PAJAK
function bacaPajak() {
    try {
        if (fs.existsSync(PAJAK_PATH)) {
            return JSON.parse(fs.readFileSync(PAJAK_PATH, 'utf-8'));
        }
    } catch {}
    return null;
}

function simpanPajak(terakhir) {
    fs.writeFileSync(PAJAK_PATH, JSON.stringify({ terakhir }, null, 2));
}

function cekPajak() {
    const sekarang = Date.now();
    const info = bacaPajak();
    if (!info || !info.terakhir) {
        simpanPajak(sekarang);
        console.log(ayanokoji('pajak') + `Pajak berikutnya: ${new Date(sekarang + PAJAK.interval).toLocaleString('id-ID')}`);
        return;
    }
    if (sekarang - info.terakhir < PAJAK.interval) return;
    let kena = 0;
    let totalPajak = 0;
    for (const id in data) {
        const yen = Math.round(data[id].yen || 0);
        if (yen < PAJAK.minimalYen) continue;
        const pajak = Math.floor(yen * PAJAK.persen);
        data[id].yen = yen - pajak;
        kena++;
        totalPajak += pajak;
    }
    simpan();
    simpanPajak(sekarang);
    console.log(ayanokoji('pajak') + `Pajak selesai, ${kena} user kena, total ${totalPajak.toLocaleString('id-ID')} yen.`);
}

//LOG AYANOKOJI
console.log(kiyopon);
console.log(logo.info + `Versi ${version}`);
console.log(logo.info + `Awalan ${awalan}`);
console.log(logo.info + `Admin ${admin}`);
fs.readdir('./perintah', (err, files) => {
 if (err || !files) return;
 const shadow = files.map(file => path.parse(file).name);
 console.log(ayanokoji('perintah') + `${shadow}.`);
});
migrateData();
cekPajak();
setInterval(cekPajak, 60 * 60 * 1000);

let isReconnecting = false;
let pairingDone = false;
const silentLogger = { level: 'silent', info:()=>{}, error:()=>{}, warn:()=>{}, debug:()=>{}, trace:()=>{}, fatal:()=>{}, child:()=>silentLogger };

// LOGIN AYANOKOJI
async function hadyBot() {
    if (isReconnecting) return;
    isReconnecting = true;
    const { version } = await fetchLatestBaileysVersion();
    const { state, saveCreds } = await useMultiFileAuthState('./hady-zen/session');

    const sock = makeWASocket({
        version,
        printQRInTerminal: false,
        auth: state,
        logger: silentLogger,
        browser: ["Ubuntu", "Chrome", "20.0.04"],
        syncFullHistory: false,
        shouldSyncHistoryMessages: false,
        keepAliveIntervalMs: 30000,
        connectTimeoutMs: 60000,
    });
    sock.ev.on('creds.update', saveCreds);
    if (!sock.authState.creds.registered && !pairingDone) {
        pairingDone = true;
        await new Promise(r => setTimeout(r, 2000));
        try {
            let code = await sock.requestPairingCode(nomorBot.replace(/[^0-9]/g, ''));
            code = code?.match(/.{1,4}/g)?.join('-');
            console.log(logo.proses + `Kode Pairing: ${code}`);
            console.log(logo.info + `Host tidak akan mati, santai masukin kodenya...`);
        } catch (e) {
            console.log(logo.error + 'Gagal meminta kode: ', e.message);
            pairingDone = false;
        }
    }

// API AYANOKOJI
let event_global = null;
const eventMap = new Map();
function getQuoted(messageID) {
    const e = eventMap.get(messageID);
    return e ? { key: e.key, message: e.message } : undefined;
}
const api = {
    sock,
    sendMessage: async (teks, threadID, messageID) => {
        const options = {};
        const quoted = getQuoted(messageID);
        if (quoted) options.quoted = quoted;
        if (typeof teks === 'object') return await sock.sendMessage(threadID, teks, options);
        return await sock.sendMessage(threadID, { text: teks }, options);
    },
    sendImage: async (bufferOrPath, caption, threadID, messageID) => {
    if (typeof caption === 'string' && (caption.endsWith('@s.whatsapp.net') || caption.endsWith('@g.us') || caption.endsWith('@lid'))) {
        messageID = threadID;
        threadID = caption;
        caption = "";
    }
    if (typeof caption !== 'string') caption = "";
    const quoted = getQuoted(messageID);
    let data = bufferOrPath;
    if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
        const res = await fetch(bufferOrPath);
        data = Buffer.from(await res.arrayBuffer());
    }
    const content = { image: data };
    if (caption && caption.trim() !== "") content.caption = caption;
    return await sock.sendMessage(threadID, content, { quoted });
},
sendVideo: async (bufferOrPath, caption, threadID, messageID) => {
    if (typeof caption === 'string' && (caption.endsWith('@s.whatsapp.net') || caption.endsWith('@g.us') || caption.endsWith('@lid'))) {
        messageID = threadID;
        threadID = caption;
        caption = "";
    }
    if (typeof caption !== 'string') caption = "";
    const quoted = getQuoted(messageID);
    let data = bufferOrPath;
    if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
        const res = await fetch(bufferOrPath);
        data = Buffer.from(await res.arrayBuffer());
    }
    const content = { video: data };
    if (caption && caption.trim() !== "") content.caption = caption;
    return await sock.sendMessage(threadID, content, { quoted });
},
    sendAudio: async (bufferOrPath, threadID, messageID, ptt = false) => {
        const quoted = getQuoted(messageID);
        let data = bufferOrPath;
        if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
            const res = await fetch(bufferOrPath);
            data = Buffer.from(await res.arrayBuffer());
        }
        return await sock.sendMessage(threadID, { audio: data, mimetype: 'audio/mp4', ptt: ptt }, { quoted });
    },
    sendDocument: async (bufferOrPath, fileName, mimetype, threadID, messageID) => {
        const quoted = getQuoted(messageID);
        let data = bufferOrPath;
        if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
            const res = await fetch(bufferOrPath);
            data = Buffer.from(await res.arrayBuffer());
        }
        return await sock.sendMessage(threadID, { document: data, fileName: fileName || "file", mimetype: mimetype || "application/pdf" }, { quoted });
    },
sendSticker: async (bufferOrPath, threadID, messageID, isVideo = false) => {
    const quoted = getQuoted(messageID);
    let stickerBuffer = bufferOrPath;
    try {
        if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
            const res = await fetch(bufferOrPath);
            stickerBuffer = Buffer.from(await res.arrayBuffer());
        }
        if (isVideo) {
            fs.mkdirSync('./hady-zen/assets', { recursive: true });
            const inputPath = `./hady-zen/assets/${Date.now()}.mp4`;
            const outputPath = `./hady-zen/assets/${Date.now()}.webp`;
            fs.writeFileSync(inputPath, stickerBuffer);
            await new Promise((resolve, reject) => {
                ffmpeg(inputPath)
                    .outputOptions([
                        '-vcodec', 'libwebp',
                        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:-1:-1:color=white@0.0,split[a][b];[a]palettegen=reserve_transparent=on:transparency_color=ffffff[p];[b][p]paletteuse',
                        '-loop', '0',
                        '-preset', 'default',
                        '-an',
                        '-vsync', '0',
                        '-t', '6'
                    ])
                    .toFormat('webp')
                    .save(outputPath)
                    .on('end', resolve)
                    .on('error', reject);
            });
            stickerBuffer = fs.readFileSync(outputPath);
            fs.unlinkSync(inputPath);
            fs.unlinkSync(outputPath);
        } else {
            stickerBuffer = await sharp(stickerBuffer)
                .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                .webp()
                .toBuffer();
        }
    } catch (e) { console.log(logo.error + "Gagal convert stiker: ", e.message); }
    return await sock.sendMessage(threadID, { sticker: stickerBuffer }, { quoted });
},
    getThreadInfo: async (threadID) => {
        try {
            if (threadID.endsWith('@g.us')) {
                const meta = await sock.groupMetadata(threadID);
                return { adminIDs: meta.participants.filter(p => p.admin).map(p => ({ id: p.id })) };
            }
        } catch (e) {}
        return { adminIDs: [] };
    },
    setMessageReaction: async (emoji, messageID) => {
        try { if (event_global) await sock.sendMessage(event_global.threadID, { react: { text: emoji, key: event_global.key } }); } catch (e) {}
    }
};

async function downloadMedia(msg) {
    try {
        const type = Object.keys(msg.message)[0];
        const content = msg.message[type];
        const stream = await downloadContentFromMessage(content, type.replace('Message', ''));
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        return { buffer, type, mimetype: content.mimetype };
    } catch (e) { return null; }
}

 //LOGIN AYANOKOJI
    sock.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
             if (connection === "open") {
            console.log(logo.sukses + nama + ' berhasil terhubung!');
            isReconnecting = false;
            pairingDone = false;
            try {
                const file = path.join(__dirname, "hady-zen", "restart.json");
                if (fs.existsSync(file)) {
                    const info = JSON.parse(fs.readFileSync(file, "utf8"));
                    fs.unlinkSync(file);
                    if (info.threadID && Date.now() - info.at < 2 * 60 * 1000) {
                        await sock.sendMessage(info.threadID, { text: "✅️ Kiyopon berhasil dimulai ulang." });
                    }
                }
            } catch (e) {
                console.log(logo.error + "Restart gagal: " + e.message);
            }
        }
        if (connection === "close") {
            const reason = lastDisconnect?.error?.output?.statusCode;
            if (!sock.authState.creds.registered) {
                console.log(logo.proses + 'Lagi nunggu pairing, host tetap jalan...');
                isReconnecting = false;
                return;
            }
            if (reason !== DisconnectReason.loggedOut) {
                console.log(logo.info + "Reconnecting dalam 5 detik...");
                isReconnecting = false;
                setTimeout(() => hadyBot(), 5000);
            } else {
                console.log(logo.error + "Sesi expired, hapus folder sessi dan login ulang.");
                isReconnecting = false;
            }
        }
    });
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message) return;
        const isGroup = m.key.remoteJid.endsWith('@g.us');
        const isFromMe = m.key.fromMe;
        if (isFromMe && !isGroup) return;
        const msgType = Object.keys(m.message)[0];
        const msgContent = m.message[msgType];
        const body = m.message.conversation
            || m.message.extendedTextMessage?.text
            || msgContent?.caption
            || "";
        if (!body) return;
        if (isFromMe && isGroup) {
            if (!body.startsWith(awalan) && body.toLowerCase() !== "prefix" && !body.toLowerCase().startsWith(nama.toLowerCase())) return;
        }

 // EVENT AYANOKOJI
      const event = {
            senderID: isFromMe ? sock.user.id : (m.key.participant || m.key.remoteJid),
            threadID: m.key.remoteJid,
            messageID: m.key.id,
            body: body,
            isGroup: isGroup,
            isFromMe: isFromMe,
            key: m.key,
            message: m.message
        };
        const contextInfo = msgContent?.contextInfo || m.message.extendedTextMessage?.contextInfo;
        const quotedMsg = contextInfo?.quotedMessage;
        const quotedParticipant = contextInfo?.participant;
        event.repliedText = quotedMsg?.conversation
            || quotedMsg?.extendedTextMessage?.text
            || quotedMsg?.imageMessage?.caption
            || quotedMsg?.videoMessage?.caption
            || "";
        event.repliedSender = quotedParticipant || null;
        event.repliedMessageID = contextInfo?.stanzaId || null;
        event.repliedType = quotedMsg ? Object.keys(quotedMsg)[0] : null;
        event.isReply = !!quotedMsg;
        event.repliedMedia = null;
        if (quotedMsg && (event.repliedType.includes('image') || event.repliedType.includes('video') || event.repliedType.includes('sticker') || event.repliedType.includes('audio') || event.repliedType.includes('document'))) {
            const fakeMsg = { message: quotedMsg };
            event.repliedMedia = await downloadMedia(fakeMsg);
        }
        event.media = null;
        event.attachments = [];
        if (msgType.includes('image') || msgType.includes('video') || msgType.includes('sticker') || msgType.includes('audio') || msgType.includes('document')) {
            event.media = await downloadMedia(m);
            if (event.media) event.attachments.push(event.media);
        }
        event_global = event;
        eventMap.set(event.messageID, event);
        setTimeout(() => eventMap.delete(event.messageID), 5 * 60 * 1000);

//AYANOKOJI BAN
      if (isBanned(event.senderID)) return;

// YEN AND LV UP
        addData(event.senderID);
        if (!data[event.senderID]) return;
        data[event.senderID].chat++;
        if (data[event.senderID].chat % 4 === 0) {
            data[event.senderID].yen += 1;
            data[event.senderID].exp += 5;
        }
        if (data[event.senderID].exp >= 100) {
            const naik = Math.floor(data[event.senderID].exp / 100);
            data[event.senderID].exp %= 100;
            data[event.senderID].level += naik;
            await api.sendMessage(`Selamat *${data[event.senderID].nama}*, Kamu telah naik ke level ${data[event.senderID].level}!`, event.threadID);
        }
        simpan();

// ONCHAT AYANOKOJI
const senderNum = event.senderID.split('@')[0].split(':')[0];
const senderFull = event.senderID;
const botNum = (sock.user.id || "").split('@')[0].split(':')[0];
const isAdmin = admin.includes(senderNum)
  || admin.includes(senderFull)
  || admin.includes(event.senderID.split('@')[0])
  || senderNum === botNum
  || senderNum === nomorBot.replace(/[^0-9]/g, '');
        if (global.Ayanokoji.maintain === true && !isAdmin || chatdm === false && event.isGroup == false && !isAdmin) return;
        addData(event.senderID);
        if (body.toLowerCase() == "prefix") return api.sendMessage(`Awalan ${nama} adalah: ${awalan}`, event.threadID, event.messageID);
        if (body.toLowerCase().startsWith(nama.toLowerCase())) {
            const ijo = body.slice(nama.length) || " hai";
            DyAI(ijo, event.senderID).then(async jawaban => {
  await api.sendMessage(jawaban, event.threadID, event.messageID);
  const p = await stikerAI();
  try {
    await api.sendMessage({ sticker: { url: p } }, event.threadID);
  } finally {
    try { fs.unlinkSync(p); } catch {}
  }
  return;
}).catch(e => {
  return api.sendMessage("Error: " + e, event.threadID, event.messageID);
});
        };

        // ONREPLY AYANOKOJI
        {
            const bodyBersih = (body || "").trim()
            if (event.isReply) {
                const teksReply = bodyBersih
                if (teksReply && !teksReply.startsWith(awalan)) {
                    const repliedID = event.repliedMessageID || null
                    const handler = repliedID ? global.KiyotakaHandlers?.get(repliedID) : null
                    if (handler) {
                        if (handler.sudahDijawab) {
                            global.KiyotakaHandlers.delete(repliedID)
                            return;
                        }
                        if (handler.owner && handler.owner !== event.senderID) {
                            return;
                        }
                        if (handler.expires && Date.now() > handler.expires) {
                            global.KiyotakaHandlers.delete(repliedID)
                            return;
                        }
                        handler.sudahDijawab = true
                        global.KiyotakaHandlers.delete(repliedID)
                        if (handler.timeoutId) clearTimeout(handler.timeoutId)
                        const sudah = await handler.fn({
                            api, event,
                            text: teksReply,
                            args: teksReply.split(/ +/),
                            repliedText: event.repliedText,
                            repliedSender: event.repliedSender,
                            repliedMedia: event.repliedMedia,
                            getData, setUser
                        })
                        if (sudah !== false) return
                    }
                }
            }
        }

if (!body.startsWith(awalan)) return;
const parts = body.slice(awalan.length).trim().split(/ +/);
const cmd = parts.shift().toLowerCase();
const args = parts;

  // AYANOKOJI GAME
const https = require("https");
const fb = axios.create({
  timeout: 15000,
  httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 10 })
});

async function fbGet(url, coba = 0) {
  try {
    return await fb.get(url)
  } catch (e) {
    if (coba >= 2) throw e
    await new Promise(r => setTimeout(r, 1000 * (coba + 1)))
    return fbGet(url, coba + 1)
  }
}

const FB = firebase;
const lagiJalan = {};
const sudahDiproses = new Set();

async function hadyGame(game) {
  if (lagiJalan[game]) return
  lagiJalan[game] = true
  try {
    const { data: claims } = await fbGet(`${FB}/${game}/claims.json`)
    if (!claims) return
    for (const [key, claim] of Object.entries(claims)) {
      const tanda = `${game}:${key}`
      if (sudahDiproses.has(tanda)) continue
      sudahDiproses.add(tanda)
      await fb.delete(`${FB}/${game}/claims/${key}.json`)
      const resToken = await fb.get(`${FB}/${game}/tokens/${claim.token}.json`, {
        headers: { "X-Firebase-ETag": "true" }
      })
      const tokenData = resToken.data
      if (!tokenData || Date.now() > tokenData.exp) continue
      try {
        await fb.delete(`${FB}/${game}/tokens/${claim.token}.json`, {
          headers: { "if-match": resToken.headers.etag }
        })
      } catch (e) {
        if (e.response?.status === 412) continue
        throw e
      }
      const skor = Math.min(Number(claim.skor) || 0, 10000)
      const user = getData(tokenData.id) || {}
      const rekorBaru = skor > (user[game] || 0)
      if (rekorBaru) setUser(tokenData.id, game, skor)
      const hadiah = Math.floor(skor / 50)
      const exp = Math.floor(skor / 10)
      if (hadiah > 0) setUser(tokenData.id, "yen", (user.yen || 0) + hadiah)
      if (exp > 0) setUser(tokenData.id, "exp", (user.exp || 0) + exp)
      const threadID = claim.threadID || tokenData.threadID
      if (threadID) {
        const nama = user.nama || user.name || String(tokenData.id).split("@")[0]
        const text = `*${nama}* menyelesaikan *${game.toUpperCase()}* dengan skor *${skor}* dan mendapatkan *${hadiah} yen* dan *${exp} exp*.`
        await api.sendMessage(text, threadID)
      }
    }
  } catch (e) {
    console.log(`Error ${game}:`, e.message)
  } finally {
    lagiJalan[game] = false
  }
}

if (!global.hadyGameInterval) {
  global.hadyGameInterval = setInterval(() => {
    hadyGame("rps")
    hadyGame("sdx")
    hadyGame("chess")
    hadyGame("ttt")
    hadyGame("sos")
  }, 4000)
}

// CMDS AYANOKOJI
        async function hady_cmd(cmd, api, event) {
            const args = parts;
            const { saran } = require('./hady-zen/saran');
            try {
                const skibidi = await api.getThreadInfo(event.threadID);
                const fitri = skibidi.adminIDs.map(v => v.id);
                const fitriNums = fitri.map(id => id.split('@')[0]);
                const files = fs.readdirSync(path.join(__dirname, "perintah"));
                const listCmd = [];
                let ditemukan = false;
                if (!global.__cmdCache) global.__cmdCache = new Map();
                for (const file of files) {
                    if (!file.endsWith(".js")) continue;
                    const fullPath = path.join(__dirname, "perintah", file);
                    const mtime = fs.statSync(fullPath).mtimeMs;
                    let cached = global.__cmdCache.get(file);
                    if (!cached || cached.mtime !== mtime) {
                        delete require.cache[require.resolve(fullPath)];
                        cached = { mtime, mod: require(fullPath) };
                        global.__cmdCache.set(file, cached);
                    }
                    const { hady, Ayanokoji } = cached.mod;
                    if (hady?.nama) listCmd.push(hady.nama);
                    if (!hady || hady.nama !== cmd || typeof Ayanokoji !== "function") continue;
                    ditemukan = true;
                   if (kuldown(event.senderID, hady.nama, hady.kuldown) !== "hadi") {
    if (!global.kuldownNotif) global.kuldownNotif = new Map()
    const key = `${event.senderID}_${hady.nama}`
    const sekarang = Date.now()
    const terakhir = global.kuldownNotif.get(key) || 0
    const durasi = (hady.kuldown || 5) * 1000
    if (sekarang - terakhir < durasi) return
    global.kuldownNotif.set(key, sekarang)
    setTimeout(() => {
        const cek = global.kuldownNotif.get(key)
        if (cek === sekarang) global.kuldownNotif.delete(key)
    }, durasi)
    return api.sendMessage("Sabar dong :v", event.threadID, event.messageID)
}
                    console.log(ayanokoji("perintah") + `Menjalankan perintah ${hady.nama}.`);
                    addData(event.senderID);
                    if (data[event.senderID]) data[event.senderID].cmd += 1;
                    simpan();
                    if (!hady.peran || hady.peran == 0) {
                        return await Ayanokoji({ api, event, args, setUser, getData, upgit, upkode });
                    }
                    if (hady.peran == 2 && isAdmin) {
                        return await Ayanokoji({ api, event, args, setUser, getData, upgit, upkode });
                    }
                    if (hady.peran == 1 && (fitri.includes(event.senderID) || fitriNums.includes(senderNum))) {
                        return await Ayanokoji({ api, event, args, setUser, getData, upgit, upkode });
                    }
                    return api.setMessageReaction("🦔", event.messageID);
                }
                if (!ditemukan) {
                    const mirip = saran(cmd, listCmd);
                    return api.sendMessage(mirip ? `Mungkin maksud kamu *${awalan}${mirip}*?` : `Perintah *${cmd}* tidak ada, gunakan *${awalan}menu* buat lihat daftar perintah.`, event.threadID, event.messageID);
                }
            } catch (error) {
                console.log(logo.error + "Perintah error: " + error.message);
            }
        }
        hady_cmd(cmd, api, event);
    });
    isReconnecting = false;
}
hadyBot();

//WEBVIEW AYANOKOJI
app.get('/', (req, res) => {
 res.sendFile(path.join(__dirname, 'hady-zen', 'kiyotaka', 'ayanokoji.html'));
});
app.use((req, res, next) => {
  res.status(404).sendFile(path.join(__dirname, 'hady-zen', 'kiyotaka', 'kiyotaka.html'));
});
app.listen(3000);

setInterval(async () => {
  if (global.gc) {
    global.gc();
    await new Promise(r => setTimeout(r, 300));
    global.gc();
  }
  const m = process.memoryUsage();
  const mb = n => Math.round(n / 1024 / 1024);
}, 15000);

process.on('unhandledRejection', error => console.log(logo.error + error));
process.on('uncaughtException', error => console.log(logo.error + error));