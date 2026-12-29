const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const axios = require("axios");
const https = require("node:https");
const http = require("node:http");
const { createCanvas, loadImage, registerFont } = require("canvas");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
const DATA_PATH = path.join(BASE_DIR, "arkn.json");
fs.mkdirSync(CACHE_DIR, { recursive: true });

for (const [f, fam] of [["Nunito-ExtraBold.ttf","Nunito"],["Fredoka-Bold.ttf","Fredoka"]]) {
  try { const p = path.join(ASSETS_DIR, f); if (fs.existsSync(p)) registerFont(p, { family: fam }); } catch {}
}

const CONFIG = { hargaPull: 12 };
const KARTU_URL = "https://raw.githubusercontent.com/MaskStarmoon/BOT-DATA-GACHA/refs/heads/main/gacha/arkn-all-data.json";
const LOGO_URL = "https://pomf2.lain.la/f/b5dsjj68.png";
let KARTU = [], KARTU_TIME = 0, TOTAL_W = 0, loadingKartu = null;

let DB = null, saveTimer = null, saving = false;
function loadDB() {
  if (DB) return DB;
  try { DB = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) || {}; } catch { DB = {}; }
  return DB;
}
function saveDB() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (saving) return saveDB();
    saving = true;
    try {
      const tmp = DATA_PATH + ".tmp";
      await fsp.writeFile(tmp, JSON.stringify(DB));
      await fsp.rename(tmp, DATA_PATH);
    } catch {} finally { saving = false; }
  }, 1500);
}

let renderChain = Promise.resolve(), renderQueue = 0;
function enqueueRender(fn) {
  if (renderQueue >= 3) return Promise.reject(new Error("BUSY"));
  renderQueue++;
  const run = renderChain.then(fn, fn);
  renderChain = run.catch(() => {});
  return run.finally(() => renderQueue--);
}

const imgCache = new Map();
const MAX_CACHE = 25;
const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 4 });
const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 4 });

async function fetchCardBuffer(url) {
  if (imgCache.has(url)) {
    const b = imgCache.get(url);
    imgCache.delete(url); imgCache.set(url, b);
    return b;
  }
  let lastErr;
  for (let a = 1; a <= 2; a++) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer", timeout: 10000, httpAgent, httpsAgent,
        headers: { "User-Agent": "Mozilla/5.0", "Accept": "image/webp,image/png,image/jpeg,*/*" },
        proxy: false, maxRedirects: 3, maxContentLength: 8 * 1024 * 1024,
      });
      if (!res.data || res.data.length < 100) throw new Error("Gambar kosong");
      const buf = Buffer.from(res.data);
      imgCache.set(url, buf);
      if (imgCache.size > MAX_CACHE) imgCache.delete(imgCache.keys().next().value);
      return buf;
    } catch (e) { lastErr = e; if (a < 2) await new Promise(r => setTimeout(r, 600)); }
  }
  throw lastErr;
}

let logoPromise = null;
function getLogo() {
  if (!logoPromise) logoPromise = fetchCardBuffer(LOGO_URL).then(b => loadImage(b)).catch(() => { logoPromise = null; return null; });
  return logoPromise;
}

function normalizeCard(c, i) {
  const b = Math.min(6, Math.max(1, parseInt(c.b, 10) || 1));
  return {
    nama: String(c.nama || "???").replace(/\s+[a-zA-Z]\d+$/, "").trim() || "???",
    id: String(c.id ?? i + 1), card: c.card, profil: c.profil || c.card,
    b, harga: Number(c.harga) || 0, dropRate: Number(c.dropRate) || 0,
  };
}

async function loadKARTU() {
  if (KARTU.length && Date.now() - KARTU_TIME < 30 * 60 * 1000) return KARTU;
  if (loadingKartu) return loadingKartu;
  loadingKartu = (async () => {
    try {
      const { data } = await axios.get(KARTU_URL, { timeout: 10000 });
      const arr = Array.isArray(data) ? data : (data.cards || data.data || []);
      if (arr.length) {
        const F = { 6:0.02, 5:0.09, 4:0.16, 3:2, 2:1, 1:1.5 };
        KARTU = arr.map(normalizeCard).filter(c => c.card);
        TOTAL_W = 0;
        for (const c of KARTU) { c._w = c.dropRate * F[c.b]; TOTAL_W += c._w; }
        KARTU_TIME = Date.now();
      }
    } catch {} finally { loadingKartu = null; }
    return KARTU;
  })();
  return loadingKartu;
}

const tierColor = b => b >= 6 ? "#A855F7" : b === 5 ? "#FF3B30" : b === 4 ? "#FFC93C" : b === 3 ? "#2AA5E0" : "#C0C0C0";
const fmtNum = n => { const v = Math.round((Number(n)||0)*10)/10; return Number.isInteger(v) ? String(v) : v.toFixed(1); };

function weightedRandom() {
  let r = Math.random() * TOTAL_W;
  for (const c of KARTU) { r -= c._w; if (r < 0) return c; }
  return KARTU[KARTU.length - 1];
}

const focusCache = new Map();
function getFocus(img, id) {
  if (id && focusCache.has(id)) return focusCache.get(id);
  let out = { fx: 0.5 };
  try {
    const S = 32, c = createCanvas(S, S), g = c.getContext("2d");
    g.drawImage(img, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S).data;
    const px = (x,y) => { const i=(y*S+x)*4; return [d[i],d[i+1],d[i+2]]; };
    const cor = [px(1,1),px(S-2,1),px(1,S-2),px(S-2,S-2)];
    const bg = [0,1,2].map(k => cor.reduce((s,p)=>s+p[k],0)/4);
    let sx=0, sw=0;
    for (let y=0;y<S;y++) for (let x=0;x<S;x++) {
      const p=px(x,y), diff=Math.abs(p[0]-bg[0])+Math.abs(p[1]-bg[1])+Math.abs(p[2]-bg[2]);
      if (diff>90) { sx+=x*diff; sw+=diff; }
    }
    if (sw) out = { fx: sx/sw/S };
  } catch {}
  if (id) { if (focusCache.size > 200) focusCache.clear(); focusCache.set(id, out); }
  return out;
}

const toJpeg = (canvas, q=0.78) => new Promise((res, rej) =>
  canvas.toBuffer((e,b)=> e?rej(e):res(b), "image/jpeg", { quality: q }));

async function makeCardCanvas(cardData, ownerName) {
  const [img, logoImg] = await Promise.all([
    fetchCardBuffer(cardData.card).then(b => loadImage(b)),
    getLogo(),
  ]);
  const W = 1080, H = 1350, SCALE = 0.66;
  const canvas = createCanvas(Math.round(W*SCALE), Math.round(H*SCALE));
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  const FONT = `"Nunito", sans-serif`, TITLE = `Georgia, serif`;
  const raw = tierColor(cardData.b);
  const n = parseInt(raw.slice(1), 16);
  const mix = (v,d) => Math.round(v*0.42 + d*0.58);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0D0F14"; ctx.fillRect(0,0,W,H);
  ctx.fillStyle = `rgb(${mix((n>>16)&255,22)},${mix((n>>8)&255,25)},${mix(n&255,34)})`;
  ctx.beginPath();
  ctx.moveTo(W*0.42,0); ctx.lineTo(W,0); ctx.lineTo(W,H); ctx.lineTo(W*0.62,H);
  ctx.closePath(); ctx.fill();

  ctx.save(); ctx.clip();
  ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 26;
  for (let i=-6;i<22;i++){ ctx.beginPath(); ctx.moveTo(W*0.35+i*90,H+40); ctx.lineTo(W*0.35+i*90+420,-40); ctx.stroke(); }
  ctx.restore();

  const ps = (H*1.02)/img.height, dw = img.width*ps, dh = img.height*ps;
  const { fx } = getFocus(img, cardData.id);
  const dx = Math.min(W-dw*0.35, Math.max(-dw*0.35, W/2 - dw*fx));
  ctx.drawImage(img, dx, H-dh, dw, dh);

  const shade = ctx.createLinearGradient(0,H*0.62,0,H);
  shade.addColorStop(0,"rgba(6,7,10,0)"); shade.addColorStop(0.55,"rgba(6,7,10,0.55)"); shade.addColorStop(1,"rgba(6,7,10,0.96)");
  ctx.fillStyle = shade; ctx.fillRect(0,H*0.62,W,H*0.38);

  ctx.textAlign = "left";
  if (logoImg) { const s=Math.min(360/logoImg.width,100/logoImg.height); ctx.drawImage(logoImg,48,42,logoImg.width*s,logoImg.height*s); }
  else { ctx.fillStyle="#FFF"; ctx.font=`400 56px ${TITLE}`; ctx.fillText("ARKNIGHTS",48,88); }

  const nama = String(cardData.nama||"???").trim().split(/\s+/)[0];
  let ns=64; ctx.font=`400 ${ns}px ${TITLE}`;
  while (ctx.measureText(nama).width > W-110 && ns>32) { ns-=4; ctx.font=`400 ${ns}px ${TITLE}`; }
  ctx.fillStyle="#FFF"; ctx.fillText(nama,48,H-282);
  ctx.font=`38px sans-serif`;
  for (let i=0;i<cardData.b;i++) ctx.fillText("★",50+i*46,H-232);
  ctx.fillStyle=raw; ctx.globalAlpha=0.75; ctx.fillRect(50,H-192,W-100,3); ctx.globalAlpha=1;

  let owner=String(ownerName||"User"); if(owner.length>14) owner=owner.slice(0,13)+"…";
  [["IDENTIFIER",String(cardData.id)],["YEN WORTH",`¥${Number(cardData.harga||0).toFixed(2)}`],["AUTHORIZED BY",owner]]
  .forEach(([label,value],i)=>{
    const cx=50+i*330;
    ctx.fillStyle="#8A93A8"; ctx.font=`800 19px ${FONT}`; ctx.fillText(label,cx,H-138);
    ctx.fillStyle="#FFF"; let vs=36; ctx.font=`400 ${vs}px ${TITLE}`;
    while(ctx.measureText(value).width>310&&vs>18){vs-=2;ctx.font=`400 ${vs}px ${TITLE}`;}
    ctx.fillText(value,cx,H-94);
  });
  ctx.fillStyle="#9AA3B8"; ctx.font=`800 19px ${FONT}`;
  ctx.fillText("N E B U L A   D Y N A M I C S",50,H-42);
  return toJpeg(canvas, 0.8);
}

async function makeInvCanvas(cards, ownerName, page, totalPages) {
  const W=1200, HEADER_H=105, COLS=4, ROWS=2, GAP=16, PAD_X=21;
  const CELL_W=(W-PAD_X*2-GAP*(COLS-1))/COLS, CELL_H=Math.round(CELL_W*1.62);
  const H=HEADER_H+16+(CELL_H+GAP)*ROWS+16, SCALE=0.66;
  const map=new Map();
  for(const c of cards){
    if(!map.has(c.id)) map.set(c.id,{...c,_count:1,_locked:c.locked?1:0});
    else{const g=map.get(c.id);g._count++;if(c.locked)g._locked++;}
  }
  const sorted=[...map.values()].sort((a,b)=>(b.b||0)-(a.b||0)||(b._locked>0)-(a._locked>0)||String(a.id).localeCompare(String(b.id)));
  const pageCards=sorted.slice((page-1)*8,page*8);
  const totalWorth=cards.reduce((s,c)=>s+(Number(c.harga)||0),0);

  const [logoImg, imgs] = await Promise.all([
    getLogo(),
    Promise.all(pageCards.map(c => fetchCardBuffer(c.card||c.profil).then(b=>loadImage(b)).catch(()=>null)))
  ]);

  const canvas=createCanvas(Math.round(W*SCALE),Math.round(H*SCALE));
  const ctx=canvas.getContext("2d"); ctx.scale(SCALE,SCALE);
  const FONT=`"Nunito", sans-serif`, TITLE=`Georgia, serif`;
  ctx.textBaseline="middle";
  const muted=hex=>{const n=parseInt(hex.slice(1),16),m=(v,d)=>Math.round(v*0.42+d*0.58);
    return `rgb(${m((n>>16)&255,22)},${m((n>>8)&255,25)},${m(n&255,34)})`;};
  const fit=(t,w,s,maxW,f)=>{ctx.font=`${w} ${s}px ${f}`;while(ctx.measureText(t).width>maxW&&s>8){s--;ctx.font=`${w} ${s}px ${f}`;}};

  ctx.fillStyle="#232836"; ctx.fillRect(0,0,W,H);
  ctx.textAlign="left";
  if(logoImg){const s=Math.min(255/logoImg.width,79/logoImg.height);ctx.drawImage(logoImg,PAD_X,(HEADER_H-logoImg.height*s)/2,logoImg.width*s,logoImg.height*s);}
  else{ctx.fillStyle="#FFF";ctx.font=`400 39px ${TITLE}`;ctx.fillText("ARKNIGHTS",PAD_X,HEADER_H/2);}

  let owner=String(ownerName||"User"); if(owner.length>16)owner=owner.slice(0,15)+"…";
  ctx.fillStyle="#9AA3B8";ctx.font=`800 11px ${FONT}`;ctx.fillText("A U T H O R I Z E D   B Y",322,39);
  ctx.fillStyle="#FFF";fit(owner,400,24,315,TITLE);ctx.fillText(owner,322,68);
  ctx.textAlign="right";
  ctx.fillStyle="#9AA3B8";ctx.font=`800 11px ${FONT}`;ctx.fillText("T O T A L   W O R T H",998,39);
  ctx.fillStyle="#FFF";fit("¥ "+fmtNum(totalWorth),400,24,225,TITLE);ctx.fillText("¥ "+fmtNum(totalWorth),998,68);
  ctx.fillStyle="#9AA3B8";ctx.font=`800 11px ${FONT}`;ctx.fillText("P A G E",W-PAD_X,39);
  ctx.font=`400 24px ${TITLE}`;ctx.fillStyle="#FFF";
  ctx.fillText(`${String(page).padStart(2,"0")} / ${String(totalPages).padStart(2,"0")}`,W-PAD_X,68);
  ctx.textAlign="left";
  ctx.fillStyle="rgba(255,255,255,0.2)";ctx.fillRect(0,HEADER_H-2,W,2);

  if(!pageCards.length){
    ctx.fillStyle="#9AA3B8";ctx.font=`italic 400 26px ${TITLE}`;ctx.textAlign="center";
    ctx.fillText("Belum ada kartu",W/2,HEADER_H+225);
    return toJpeg(canvas,0.72);
  }

  pageCards.forEach((card,i)=>{
    const pImg=imgs[i], col=i%COLS, row=Math.floor(i/COLS);
    const x=PAD_X+col*(CELL_W+GAP), y=HEADER_H+16+row*(CELL_H+GAP), raw=tierColor(card.b);
    ctx.save();ctx.beginPath();ctx.rect(x,y,CELL_W,CELL_H);ctx.clip();
    ctx.fillStyle="#14161D";ctx.fillRect(x,y,CELL_W,CELL_H);
    ctx.fillStyle=muted(raw);ctx.beginPath();
    ctx.moveTo(x+CELL_W*0.38,y);ctx.lineTo(x+CELL_W,y);ctx.lineTo(x+CELL_W,y+CELL_H);ctx.lineTo(x+CELL_W*0.62,y+CELL_H);
    ctx.closePath();ctx.fill();
    if(pImg){
      const ps=(CELL_H*1.02)/pImg.height,dw=pImg.width*ps,dh=pImg.height*ps;
      const {fx}=getFocus(pImg,card.id);
      const dx=Math.min(x+CELL_W-dw*0.35,Math.max(x-dw*0.35,x+CELL_W/2-dw*fx));
      ctx.drawImage(pImg,dx,y+CELL_H-dh,dw,dh);
    }
    const fade=ctx.createLinearGradient(x,y+CELL_H*0.58,x,y+CELL_H);
    fade.addColorStop(0,"rgba(6,7,10,0)");fade.addColorStop(1,"rgba(6,7,10,0.97)");
    ctx.fillStyle=fade;ctx.fillRect(x,y+CELL_H*0.58,CELL_W,CELL_H*0.42);
    ctx.restore();
    ctx.strokeStyle="rgba(255,255,255,0.28)";ctx.strokeRect(x,y,CELL_W,CELL_H);

    const badge=`${card._count} ×${card._locked>0?" 🔒":""}`;
    ctx.font=`800 13px ${FONT}`;
    ctx.fillStyle="rgba(6,7,10,0.78)";ctx.fillRect(x,y,ctx.measureText(badge).width+16,24);
    ctx.fillStyle="#FFF";ctx.fillText(badge,x+8,y+13);

    const nama=String(card.nama||"???").trim().split(/\s+/)[0];
    fit(nama,400,26,CELL_W-24,TITLE);ctx.fillText(nama,x+12,y+CELL_H-78);
    ctx.font=`17px sans-serif`;
    for(let s=0;s<(card.b||0);s++)ctx.fillText("★",x+12+s*20,y+CELL_H-54);
    ctx.fillStyle=raw;ctx.globalAlpha=0.75;ctx.fillRect(x+12,y+CELL_H-38,CELL_W-24,2);ctx.globalAlpha=1;
    ctx.fillStyle="#FFF";fit(String(card.id),400,19,CELL_W*0.5,TITLE);ctx.fillText(String(card.id),x+12,y+CELL_H-18);
    ctx.textAlign="right";fit(`¥ ${fmtNum(card.harga)}`,400,19,CELL_W*0.45,TITLE);
    ctx.fillText(`¥ ${fmtNum(card.harga)}`,x+CELL_W-12,y+CELL_H-18);ctx.textAlign="left";
  });
  return toJpeg(canvas,0.72);
}

module.exports = {
  hady: { nama:"arkn", penulis:"Hady Zen", kuldown:8, peran:0,
    tutor:"<pull/bulk/inv/sell/wipe/lock/unlock/show>", kategori:"gacha", harga:15 },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const userID = event.senderID;
    const reply = m => api.sendMessage(m, event.threadID, event.messageID);
    const cmd = (args[0]||"").toLowerCase();

    const needKartu = ["pull","bulk"].includes(cmd);
    if (needKartu) { await loadKARTU(); if (!KARTU.length) return reply("Data kartu gagal dimuat, coba lagi bentar."); }

    const db = loadDB();
    if (!db[userID]) db[userID] = [];
    const inv = db[userID];
    const getYen = () => Number(getData?.(userID)?.yen ?? getData?.(userID)?.money ?? 0) || 0;
    const userName = getData?.(userID)?.name || getData?.(userID)?.nama || "User";

    async function sendImage(buf) {
      const tmp = path.join(CACHE_DIR, `arkn_${userID}_${Date.now()}.jpg`);
      await fsp.writeFile(tmp, buf);
      try { return await api.sendMessage({ image:{ url:tmp } }, event.threadID, event.messageID); }
      finally { setTimeout(()=>fsp.unlink(tmp).catch(()=>{}), 8000); }
    }
    async function renderAndSend(fn) {
      try { return await sendImage(await enqueueRender(fn)); }
      catch (e) {
        if (e.message === "BUSY") return reply("Lagi rame, tunggu bentar terus coba lagi ya.");
        console.error("[arkn]", e.message);
        return reply("Gagal bikin gambar, coba lagi bentar.");
      }
    }

    if (cmd === "pull") {
      if (getYen() < CONFIG.hargaPull) return reply("Kamu butuh *15 yen* buat gacha.");
      const hasil = weightedRandom();
      setUser(userID, "yen", getYen() - CONFIG.hargaPull);
      setUser(userID, "gacha", (getData(userID).gacha||0) + 1);
      inv.push({ nama:hasil.nama, id:hasil.id, card:hasil.card, profil:hasil.profil, b:hasil.b, harga:hasil.harga, locked:false });
      saveDB();
      return renderAndSend(() => makeCardCanvas(hasil, userName));
    }

    if (cmd === "bulk") {
      let jumlah = Math.min(10, Math.max(1, parseInt(args[1],10) || 10));
      const biaya = CONFIG.hargaPull * jumlah;
      if (getYen() < biaya) return reply(`Kamu butuh *${biaya} yen* buat bulk *${jumlah} kartu*.`);
      const sisa = getYen() - biaya, list = [];
      for (let i=0;i<jumlah;i++){
        const h = weightedRandom(); list.push(h);
        inv.push({ nama:h.nama,id:h.id,card:h.card,profil:h.profil,b:h.b,harga:h.harga,locked:false });
      }
      setUser(userID,"yen",sisa);
      setUser(userID,"gacha",(getData(userID).gacha||0)+jumlah);
      saveDB();
      const seen=new Map();
      for(const h of list) seen.has(h.id) ? seen.get(h.id)._count++ : seen.set(h.id,{...h,_count:1});
      const txt=[...seen.values()].map(h=>`*${h.id}* ${h.nama.split(/\s+/)[0]}${h._count>1?` ${h._count}×`:""} (★${h.b})`).join("\n");
      const selisih=list.reduce((s,h)=>s+h.harga,0)-biaya;
      return reply(`*BULK (${jumlah})*\n\n${txt}\n\nBiaya: *${biaya} yen*\n${selisih>=0?"Untung":"Rugi"}: *${selisih>=0?"+":""}${selisih.toLocaleString("id-ID")} yen*\nYenmu: *${sisa.toLocaleString("id-ID")} yen*`);
    }

    if (cmd === "inv") {
      const totalPages = Math.max(1, Math.ceil(new Set(inv.map(c=>c.id)).size/8));
      const page = Math.min(totalPages, Math.max(1, parseInt(args[1],10)||1));
      return renderAndSend(() => makeInvCanvas(inv, userName, page, totalPages));
    }

    if (cmd === "show") {
      if (!args[1]) return reply("Masukkan *id kartu* yang mau di pamerkan.");
      const card = inv.find(c => String(c.id).toLowerCase() === String(args[1]).toLowerCase());
      if (!card) return reply("Kamu gak punya kartu itu, *gacha* dulu sana.");
      return renderAndSend(() => makeCardCanvas(card, userName));
    }

    if (cmd === "sell" || cmd === "sellc") {
      const ids = args.slice(1).join(" ").split(/[\s,]+/).filter(Boolean);
      if (!ids.length) return reply("Masukkan id yang mau di jual, contoh ,*arkn sell 01, 02*.");
      let yen=getYen(), total=0; const sold=[], locked=[], notFound=[];
      for (const id of ids) {
        const idx = inv.findIndex(c => String(c.id).toLowerCase()===id.toLowerCase() && !c.locked);
        if (idx !== -1) { const s=inv.splice(idx,1)[0]; yen+=s.harga; total+=s.harga; sold.push(s); }
        else if (inv.some(c => String(c.id).toLowerCase()===id.toLowerCase() && c.locked)) locked.push(id);
        else notFound.push(id);
      }
      if (sold.length) { setUser(userID,"yen",yen); saveDB(); }
      let msg = sold.length ? `kamu menjual *${sold.length}* item seharga *${fmtNum(total)}* yen.` : "";
      if (locked.length) msg += `${msg?"\n":""}Kartu ${locked.join(", ")} terkunci, buka dulu pakai ,*arkn unlock ${locked.join(", ")}*.`;
      if (notFound.length) msg += `${msg?"\n":""}Kartu dengan id *${notFound.join(", ")}* gak ada dalam *inventaris* kamu.`;
      return reply(msg);
    }

    if (cmd === "wipe") {
      const tiers = args.slice(1).join(" ").split(/[\s,]+/).map(s=>parseInt(s,10)).filter(n=>n>=1&&n<=6);
      if (!tiers.length) return reply("Masukkan *tier* kartu yg mau di jual *(1 - 6)*.");
      const toSell = inv.filter(c => tiers.includes(c.b) && !c.locked);
      if (!toSell.length) return reply(`Tidak ada kartu *B${tiers.join(", b")}* yang terjual *(terkunci/tidak ada)*.`);
      const total = toSell.reduce((s,c)=>s+c.harga,0);
      db[userID] = inv.filter(c => !(tiers.includes(c.b) && !c.locked));
      setUser(userID,"yen",getYen()+total); saveDB();
      return reply(`kamu menjual *${toSell.length} item* seharga *${fmtNum(total)} yen*.`);
    }

    if (cmd === "lock" || cmd === "unlock") {
      const ids = args.slice(1).join(" ").split(/[\s,]+/).filter(Boolean);
      if (!ids.length) return reply(`Mau ${cmd} id berapa, contoh ,*arkn ${cmd} 01, 02*.`);
      const isLock = cmd==="lock", done=[], fail=[];
      for (const id of ids) {
        const idx = inv.findIndex(c => String(c.id).toLowerCase()===id.toLowerCase() && Boolean(c.locked)!==isLock);
        if (idx !== -1) { inv[idx].locked=isLock; done.push(id); } else fail.push(id);
      }
      if (done.length) saveDB();
      let msg = done.length ? `kamu ${isLock?"mengunci":"membuka kunci"} *${done.length} item (${done.join(", ")})*.` : "";
      if (fail.length) msg += `${msg?"\n":""}Kartu *${fail.join(", ")}* ${isLock?"sudah terkunci":"tidak terkunci"} atau gak ada.`;
      return reply(msg);
    }

    return reply(`*ARKNIGHTS*\n\nHarga pull: 12 yen\nBulk (maks 10): 15 yen x jumlah\nHarga jual: sesuai harga tiap kartu\n\nPerintah:\n,arkn pull - Tarik 1 kartu\n,arkn bulk [1-10] - Tarik banyak kartu, cuma text\n,arkn inv [page] - Lihat inventaris\n,arkn show <id> - Pamer kartu\n,arkn sell <id>, <id> - Jual kartu\n,arkn wipe <tier> - Jual semua kartu di tier itu\n,arkn lock <id>, <id> - Kunci kartu agar tidak ke jual\n,arkn unlock <id>, <id> - Buka kunci kartu biar bisa jual`);
  }
};
