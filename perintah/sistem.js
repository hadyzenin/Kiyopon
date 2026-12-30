const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const util = require("node:util");
const exec = util.promisify(require("node:child_process").exec);
const axios = require("axios");
const { createCanvas, registerFont, loadImage } = require("canvas");

const PERINTAH_DIR = __dirname;
const ASSETS_DIR = path.join(__dirname, "..", "hady-zen", "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

async function ensureFonts() {
  const fonts = [
    { file: "Poppins-Bold.ttf", url: "https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-Bold.ttf", family: "Poppins" },
    { file: "Poppins-SemiBold.ttf", url: "https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-SemiBold.ttf", family: "PoppinsSemi" },
    { file: "Inter-Medium.ttf", url: "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf", family: "Inter" },
  ];
  for (const f of fonts) {
    try {
      const p = path.join(ASSETS_DIR, f.file);
      if (!fs.existsSync(p)) {
        const res = await axios.get(f.url, { responseType: "arraybuffer", timeout: 15000 });
        fs.writeFileSync(p, res.data);
      }
      registerFont(p, { family: f.family });
    } catch {}
  }
  try {
    const n = path.join(ASSETS_DIR, "Nunito-ExtraBold.ttf");
    if (fs.existsSync(n)) registerFont(n, { family: "Nunito" });
  } catch {}
}
const FONT_TITLE = `"Poppins", "Nunito", sans-serif`;
const FONT_SEMI = `"PoppinsSemi", "Poppins", "Nunito", sans-serif`;
const FONT_BODY = `"Inter", "Nunito", sans-serif`;
const SCALE = 1;

const CONFIG = {
  github: "https://github.com/hadyzenin",
  avatarUrl: "https://pomf2.lain.la/f/5yjcfq23.png",
  diskTotalMB: 2048, // Agni free: 2 GB
};

function fitText(ctx, text, maxW) {
  let t = String(text || "");
  if (ctx.measureText(t).width <= maxW) return t;
  while (t.length > 3 && ctx.measureText(t + "...").width > maxW) t = t.slice(0, -1);
  return t + "...";
}
function shortCpu(model) {
  let m = (model || "CPU Tidak Diketahui").replace(/\(R\)|\(TM\)|\(C\)/gi, "").replace(/\s+/g, " ").trim();
  m = m.split("@")[0].trim();
  return m;
}
function shortHost(h) {
  h = String(h || "");
  return h.length > 12 ? h.slice(0, 8) + "..." : h;
}
function fmtAngka(n) {
  return Number(n || 0).toLocaleString("id-ID");
}

async function getPing() {
  try {
    await axios.get("https://www.google.com/generate_204", { timeout: 5000, maxRedirects: 0, validateStatus: () => true });
  } catch {}
  const hasil = [];
  for (let i = 0; i < 3; i++) {
    const t0 = Date.now();
    try {
      await axios.get("https://www.google.com/generate_204", { timeout: 5000, maxRedirects: 0, validateStatus: () => true });
    } catch {}
    hasil.push(Date.now() - t0);
  }
  hasil.sort((a, b) => a - b);
  return hasil[1] || hasil[0] || 0;
}
function pingLabel(ms) {
  if (ms < 200) return "SANGAT CEPAT";
  if (ms < 500) return "CEPAT";
  if (ms < 1000) return "STABIL";
  if (ms < 2000) return "LAMBAT";
  return "NGELAG";
}
function pingColor(ms) {
  if (ms < 500) return "#00D26A";
  if (ms < 1000) return "#FFB800";
  return "#FF3B30";
}

function getTotalPerintah() {
  try {
    let total = 0;
    const jalan = (d) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        if (f.isDirectory()) jalan(path.join(d, f.name));
        else if (f.name.endsWith(".js")) total++;
      }
    };
    jalan(PERINTAH_DIR);
    return total;
  } catch { return 0; }
}

function getVersion() {
  try { return require("../package.json").version; } catch {}
  return "?";
}

function getMemInfo() {
  // Agni free: 512 MB, kebaca dari cgroup
  try {
    const max = fs.readFileSync("/sys/fs/cgroup/memory.max", "utf8").trim();
    const cur = parseInt(fs.readFileSync("/sys/fs/cgroup/memory.current", "utf8"), 10);
    if (max !== "max" && cur > 0) {
      const total = parseInt(max, 10);
      return { total, used: cur, free: Math.max(0, total - cur) };
    }
  } catch {}
  try {
    const total = parseInt(fs.readFileSync("/sys/fs/cgroup/memory/memory.limit_in_bytes", "utf8"), 10);
    const used = parseInt(fs.readFileSync("/sys/fs/cgroup/memory/memory.usage_in_bytes", "utf8"), 10);
    if (total > 0 && total < os.totalmem()) return { total, used, free: Math.max(0, total - used) };
  } catch {}
  const total = 512 * 1024 * 1024; // fallback spek Agni free
  const used = process.memoryUsage().rss;
  return { total, used, free: Math.max(0, total - used) };
}

async function getCpuPct() {
  const read = () => {
    try {
      const m = fs.readFileSync("/sys/fs/cgroup/cpu.stat", "utf8").match(/usage_usec (\d+)/);
      return m ? parseInt(m[1], 10) : 0;
    } catch { return 0; }
  };
  let limit = 1; // Agni free: 1 core full
  try {
    const [q, p] = fs.readFileSync("/sys/fs/cgroup/cpu.max", "utf8").trim().split(/\s+/);
    if (q !== "max") limit = parseInt(q, 10) / parseInt(p, 10);
  } catch {}
  const a = read();
  await new Promise(r => setTimeout(r, 1000));
  const b = read();
  const pct = a && b >= a ? Math.min(100, ((b - a) / 1000000 / limit) * 100) : 0;
  return { pct, limit, limitPct: Math.round(limit * 100) };
}

async function getDiskUsage() {
  const total = CONFIG.diskTotalMB * 1024 * 1024;
  try {
    const { stdout } = await exec(`du -sb "${process.cwd()}"`, { timeout: 10000 });
    return { total, used: parseInt(stdout.split(/\s+/)[0], 10) || 0 };
  } catch { return { total, used: 0 }; }
}

function prettyBytes(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return `${bytes.toFixed(2)} ${units[i]}`;
}

function uptimeParts(sec) {
  return {
    hari: Math.floor(sec / 86400),
    jam: Math.floor((sec % 86400) / 3600),
    menit: Math.floor((sec % 3600) / 60),
    detik: Math.floor(sec % 60),
  };
}

async function getBotAvatar() {
  const cached = path.join(CACHE_DIR, "bot_pp_custom_v2.jpg");
  try {
    if (fs.existsSync(cached)) {
      if (fs.statSync(cached).size < 1000) fs.unlinkSync(cached);
      else {
        try { return await loadImage(cached); } catch { fs.unlinkSync(cached); }
      }
    }
    const res = await axios.get(CONFIG.avatarUrl, {
      responseType: "arraybuffer", timeout: 15000,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", "Accept": "image/*" },
      maxRedirects: 5,
    });
    if (res.data && res.data.length > 1000) {
      fs.writeFileSync(cached, res.data);
      return await loadImage(cached);
    }
  } catch {}
  try { return await loadImage(CONFIG.avatarUrl); } catch {}
  return null;
}

function drawCircularImage(ctx, img, x, y, size) {
  const iw = img.width, ih = img.height;
  const s = Math.min(iw, ih);
  const sx = (iw - s) / 2, sy = (ih - s) / 2;
  ctx.save();
  ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(img, sx, sy, s, s, x, y, size, size);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2); ctx.stroke();
}

async function makeSistemCanvas(d, avatarImg) {
  const W = 1600, H = 900;
  const c = createCanvas(W * SCALE, H * SCALE);
  const ctx = c.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.textBaseline = "middle";

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0A0F24");
  bg.addColorStop(0.55, "#101A3D");
  bg.addColorStop(1, "#0B1030");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  function glow(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  glow(1450, 80, 380, "rgba(42,165,224,.28)");
  glow(80, 850, 380, "rgba(153,69,255,.22)");
  glow(700, 450, 500, "rgba(0,210,106,.06)");

  const LX = 56, LW = 520;
  ctx.fillStyle = "rgba(255,255,255,.06)";
  ctx.beginPath(); ctx.roundRect(LX, 56, LW, H - 112, 32); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(LX, 56, LW, H - 112, 32); ctx.stroke();

  const logoX = LX + 64, logoY = 150;
  if (avatarImg) {
    drawCircularImage(ctx, avatarImg, logoX - 48, logoY - 48, 96);
    ctx.fillStyle = "#00D26A";
    ctx.beginPath(); ctx.arc(logoX + 36, logoY + 36, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#0A0F24"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(logoX + 36, logoY + 36, 11, 0, Math.PI * 2); ctx.stroke();
  } else {
    const lg = ctx.createLinearGradient(logoX - 48, logoY - 48, logoX + 48, logoY + 48);
    lg.addColorStop(0, "#2AA5E0"); lg.addColorStop(1, "#9945FF");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.roundRect(logoX - 48, logoY - 48, 96, 96, 24); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `58px ${FONT_TITLE}`; ctx.textAlign = "center";
    ctx.fillText("K", logoX, logoY + 3);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#fff"; ctx.font = `36px ${FONT_TITLE}`;
  ctx.fillText("KIYOPON", logoX + 70, logoY - 16);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `20px ${FONT_BODY}`;
  ctx.fillText(`Versi ${d.version}`, logoX + 70, logoY + 22);

  const pc = pingColor(d.ping);
  ctx.fillStyle = pc === "#00D26A" ? "rgba(0,210,106,.14)" : pc === "#FFB800" ? "rgba(255,184,0,.14)" : "rgba(255,59,48,.14)";
  ctx.beginPath(); ctx.roundRect(LX + 64, 268, 220, 48, 24); ctx.fill();
  ctx.fillStyle = pc;
  ctx.beginPath(); ctx.arc(LX + 88, 292, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `20px ${FONT_SEMI}`;
  ctx.fillText(`${d.ping} ms`, LX + 106, 293);
  ctx.fillStyle = "rgba(255,255,255,.14)";
  ctx.beginPath(); ctx.roundRect(LX + 300, 268, 172, 48, 24); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `15px ${FONT_SEMI}`; ctx.textAlign = "center";
  ctx.fillText(pingLabel(d.ping), LX + 386, 293);
  ctx.textAlign = "left";

  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_SEMI}`;
  ctx.fillText("WAKTU AKTIF", LX + 64, 368);
  const u = d.uptime;
  const boxes = [
    { v: u.hari, l: "HARI" }, { v: u.jam, l: "JAM" },
    { v: u.menit, l: "MENIT" }, { v: u.detik, l: "DETIK" },
  ];
  let bx = LX + 64;
  for (const b of boxes) {
    ctx.fillStyle = "rgba(255,255,255,.07)";
    ctx.beginPath(); ctx.roundRect(bx, 392, 88, 96, 18); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `30px ${FONT_TITLE}`; ctx.textAlign = "center";
    ctx.fillText(String(b.v), bx + 44, 432);
    ctx.fillStyle = "#8AA3C0"; ctx.font = `12px ${FONT_SEMI}`;
    ctx.fillText(b.l, bx + 44, 466);
    bx += 104;
  }
  ctx.textAlign = "left";

  const statY = 516, statW = LW - 128, statH = 76;
  ctx.fillStyle = "rgba(255,255,255,.07)";
  ctx.beginPath(); ctx.roundRect(LX + 64, statY, statW, statH, 16); ctx.fill();
  ctx.fillStyle = "#9945FF";
  ctx.beginPath(); ctx.arc(LX + 64 + 20, statY + 22, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8AA3C0"; ctx.font = `12px ${FONT_SEMI}`;
  ctx.fillText("TOTAL PERINTAH", LX + 64 + 34, statY + 22);
  ctx.fillStyle = "#fff"; ctx.font = `26px ${FONT_TITLE}`;
  ctx.fillText(fmtAngka(d.totalPerintah), LX + 64 + 18, statY + 52);

  ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(LX + 64, 640, LW - 128, 1);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_SEMI}`;
  ctx.fillText("PENGEMBANG", LX + 64, 676);
  ctx.fillStyle = "#fff"; ctx.font = `24px ${FONT_TITLE}`;
  ctx.fillText("Hady Zen", LX + 64, 710);
  ctx.fillStyle = "#2AA5E0"; ctx.font = `17px ${FONT_BODY}`;
  ctx.fillText("github.com/hadyzenin", LX + 64, 744);

  const RX = 632, RW = W - RX - 56;

  function card(x, y, w, h, title, subtitle) {
    ctx.fillStyle = "rgba(255,255,255,.06)";
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 28); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.10)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 28); ctx.stroke();
    ctx.fillStyle = "#8AA3C0"; ctx.font = `14px ${FONT_SEMI}`; ctx.textAlign = "left";
    ctx.fillText(title, x + 32, y + 36);
    ctx.fillStyle = "#fff"; ctx.font = `23px ${FONT_TITLE}`;
    ctx.fillText(fitText(ctx, subtitle, w - 64), x + 32, y + 68);
  }

  function ring(cx, cy, r, pct, color) {
    ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(100, pct) / 100)); ctx.stroke();
    ctx.lineCap = "butt";
    ctx.fillStyle = "#fff"; ctx.font = `24px ${FONT_TITLE}`; ctx.textAlign = "center";
    ctx.fillText(`${pct.toFixed(0)}%`, cx, cy + 2);
    ctx.textAlign = "left";
  }

  const cw = (RW - 28) / 2, ch = 340;
  card(RX, 56, cw, ch, "MEMORI  /  RAM", `${d.ramUsed}  /  ${d.ramTotal}`);
  ring(RX + cw - 110, 56 + 210, 68, d.ramPct, d.ramPct > 85 ? "#FF3B30" : d.ramPct > 70 ? "#FFB800" : "#00D26A");
  ctx.fillStyle = "#8AA3C0"; ctx.font = `16px ${FONT_BODY}`;
  ctx.fillText("Terpakai", RX + 32, 56 + 170);
  ctx.fillStyle = "#fff"; ctx.font = `19px ${FONT_SEMI}`;
  ctx.fillText(`${d.ramPct.toFixed(1)}% terpakai`, RX + 32, 56 + 200);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_BODY}`;
  ctx.fillText(`Sisa ${d.ramFree}`, RX + 32, 56 + 232);

  const dx = RX + cw + 28;
  card(dx, 56, cw, ch, "PENYIMPANAN  /  DISK", `${d.diskUsed}  /  ${d.diskTotal}`);
  ring(dx + cw - 110, 56 + 210, 68, d.diskPct, d.diskPct > 85 ? "#FF3B30" : d.diskPct > 70 ? "#FFB800" : "#2AA5E0");
  ctx.fillStyle = "#8AA3C0"; ctx.font = `16px ${FONT_BODY}`;
  ctx.fillText("Terpakai", dx + 32, 56 + 170);
  ctx.fillStyle = "#fff"; ctx.font = `19px ${FONT_SEMI}`;
  ctx.fillText(`${d.diskPct.toFixed(1)}% terpakai`, dx + 32, 56 + 200);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_BODY}`;
  ctx.fillText(`Sisa ${d.diskFree}`, dx + 32, 56 + 232);

  const cy = 56 + ch + 28, ch2 = 340;
  card(RX, cy, cw, ch2, "PROSESOR  /  CPU", `${d.cores} Core`);
  ctx.strokeStyle = "#2AA5E0"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(RX + 32, cy + 110, 84, 84, 12); ctx.stroke();
  ctx.strokeStyle = "#9945FF"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(RX + 52, cy + 130, 44, 44, 8); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `17px ${FONT_SEMI}`;
  const cpuW = cw - 32 - 140 - 10;
  ctx.fillText(fitText(ctx, d.cpuLine1, cpuW), RX + 140, cy + 138);
  ctx.fillText(fitText(ctx, d.cpuLine2, cpuW), RX + 140, cy + 164);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_BODY}`;
  ctx.fillText(`Pemakaian ${d.cpuPct.toFixed(1)}% dari ${d.cpuLimitPct}%`, RX + 32, cy + 232);
  ctx.fillStyle = "#00D26A"; ctx.font = `17px ${FONT_SEMI}`;
  ctx.fillText("ONLINE  •  STABIL", RX + 32, cy + 264);

  card(dx, cy, cw, ch2, "SISTEM  /  OS", d.osName);
  ctx.fillStyle = "#fff"; ctx.font = `17px ${FONT_SEMI}`;
  ctx.fillText(fitText(ctx, d.osRelease, cw - 64), dx + 32, cy + 130);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_BODY}`;
  ctx.fillText(`Arsitektur: ${d.arch}  •  Host: Agni`, dx + 32, cy + 164);
  ctx.fillStyle = "rgba(255,255,255,.10)";
  ctx.beginPath(); ctx.roundRect(dx + 32, cy + 210, cw - 64, 14, 7); ctx.fill();
  ctx.fillStyle = "#9945FF";
  ctx.beginPath(); ctx.roundRect(dx + 32, cy + 210, (cw - 64) * Math.min(1, d.loadPct / 100), 14, 7); ctx.fill();
  ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_BODY}`;
  ctx.fillText(`Beban CPU: ${d.loadPct.toFixed(1)}%`, dx + 32, cy + 252);
  ctx.fillStyle = "#fff"; ctx.font = `17px ${FONT_SEMI}`;
  ctx.fillText(`Node ${d.nodeVersion}`, dx + 32, cy + 292);

  return c.toBuffer("image/jpeg", { quality: 0.85 });
}

module.exports = {
  hady: {
    nama: "sistem",
    kuldown: 15,
    penulis: "Hady Zen",
    peran: 0,
    tutor: "",
    kategori: "info"
  },
  Ayanokoji: async function ({ api, event }) {
    try {
      await ensureFonts();
      const cpu = await getCpuPct();
      const [disk, avatarImg, ping] = await Promise.all([getDiskUsage(), getBotAvatar(), getPing()]);
      const version = getVersion();
      const totalPerintah = getTotalPerintah();
      const mem = getMemInfo();
      const cpuRaw = os.cpus()[0]?.model || "CPU Tidak Diketahui";
      const cpuClean = shortCpu(cpuRaw);
      const cpuWords = cpuClean.split(" ");
      const mid = Math.ceil(cpuWords.length / 2);

      const data = {
        version,
        ping,
        uptime: uptimeParts(process.uptime()),
        totalPerintah,
        nodeVersion: process.version,
        ramUsed: prettyBytes(mem.used),
        ramTotal: prettyBytes(mem.total),
        ramFree: prettyBytes(mem.free),
        ramPct: mem.total > 0 ? (mem.used / mem.total) * 100 : 0,
        diskUsed: prettyBytes(disk.used),
        diskTotal: prettyBytes(disk.total),
        diskFree: prettyBytes(Math.max(0, disk.total - disk.used)),
        diskPct: disk.total > 0 ? (disk.used / disk.total) * 100 : 0,
        cpuLine1: cpuWords.slice(0, mid).join(" "),
        cpuLine2: cpuWords.slice(mid).join(" "),
        cpuPct: cpu.pct,
        cpuLimitPct: cpu.limitPct,
        cores: os.cpus().length,
        osName: os.type(),
        osRelease: os.release(),
        arch: os.arch(),
        hostname: os.hostname(),
        loadPct: cpu.pct,
      };

      const buf = await makeSistemCanvas(data, avatarImg);
      const tmp = path.join(CACHE_DIR, `sistem_${event.senderID}_${Date.now()}.jpg`);
      fs.writeFileSync(tmp, buf);
      try { await api.sendMessage({ image: { url: tmp } }, event.threadID, event.messageID); }
      finally { setTimeout(() => { try { fs.unlinkSync(tmp); } catch {} }, 10000); }
    } catch (e) {
      console.error(e);
      api.sendMessage("Gagal mengambil info sistem, coba lagi sebentar.", event.threadID, event.messageID);
    }
  }
};