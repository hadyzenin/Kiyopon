const path = require("node:path");
const fs = require("node:fs");
const axios = require("axios");
const { createCanvas, registerFont } = require("canvas");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
const DATA_PATH = path.join(BASE_DIR, "saham.json");
fs.mkdirSync(CACHE_DIR, { recursive: true });

try {
  const nunito = path.join(ASSETS_DIR, "Nunito-ExtraBold.ttf");
  if (fs.existsSync(nunito)) registerFont(nunito, { family: "Nunito" });
} catch {}
try {
  const fredoka = path.join(ASSETS_DIR, "Fredoka-Bold.ttf");
  if (fs.existsSync(fredoka)) registerFont(fredoka, { family: "Fredoka" });
} catch {}

const FONT_TITLE = `"Fredoka", "Nunito", sans-serif`;
const FONT_BODY = `"Nunito", "Arial Rounded MT Bold", sans-serif`;
const SCALE = 3;

const COINS = {
  btc: { id: "BTC", name: "Bitcoin", symbol: "BTCUSDT", color: "#F7931A", decimals: 10 },
  eth: { id: "ETH", name: "Ethereum", symbol: "ETHUSDT", color: "#627EEA", decimals: 8 },
  sol: { id: "SOL", name: "Solana", symbol: "SOLUSDT", color: "#9945FF", decimals: 6 },
};
const USDT_YEN = 16000;
const MIN_BUY = 50;
const MAX_BUY = 10000;
const MAX_SALDO = 10000;
const PAJAK_SELL = 0.10;

async function fetchBinance(pathUrl, params) {
  const hosts = [
    "https://api.binance.com",
  ];
  let lastErr = null;
  for (const host of hosts) {
    try {
      const res = await axios.get(host + pathUrl, {
        params,
        headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" },
        timeout: 10000,
      });
      return res.data;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Binance down");
}

async function getPrices() {
  try {
    const symbols = Object.values(COINS).map(c => c.symbol);
    const data = await fetchBinance("/api/v3/ticker/24hr", { symbols: JSON.stringify(symbols) });
    const out = {};
    for (const t of data) {
      const key = Object.keys(COINS).find(k => COINS[k].symbol === t.symbol);
      if (!key) continue;
      out[key] = {
        priceYen: Math.round(parseFloat(t.lastPrice) * USDT_YEN),
        change: parseFloat(t.priceChangePercent),
        high: Math.round(parseFloat(t.highPrice) * USDT_YEN),
        low: Math.round(parseFloat(t.lowPrice) * USDT_YEN),
      };
    }
    if (Object.keys(out).length === 3) return out;
    throw new Error("Data Binance gak lengkap");
  } catch {
    const res = await axios.get("https://api.coingecko.com/api/v3/coins/markets", {
      params: { vs_currency: "usd", ids: "bitcoin,ethereum,solana", price_change_percentage: "24h" },
      headers: { "User-Agent": "Mozilla/5.0" },
      timeout: 10000,
    });
    const map = { bitcoin: "btc", ethereum: "eth", solana: "sol" };
    const out = {};
    for (const c of res.data) {
      const key = map[c.id];
      if (!key) continue;
      out[key] = {
        priceYen: Math.round(c.current_price * USDT_YEN),
        change: c.price_change_percentage_24h || 0,
        high: Math.round(c.high_24h * USDT_YEN),
        low: Math.round(c.low_24h * USDT_YEN),
      };
    }
    return out;
  }
}

async function getKlines(coin, fallbackPrice) {
  try {
    const data = await fetchBinance("/api/v3/klines", {
      symbol: COINS[coin].symbol, interval: "1m", limit: 60,
    });
    const closes = data.map(k => parseFloat(k[4]) * USDT_YEN).filter(v => v > 0);
    if (closes.length >= 2) return closes;
  } catch {}
  try {
    const ids = { btc: "bitcoin", eth: "ethereum", sol: "solana" };
    const res = await axios.get(`https://api.coingecko.com/api/v3/coins/${ids[coin]}/market_chart`, {
      params: { vs_currency: "usd", days: 1 },
      headers: { "User-Agent": "Mozilla/5.0" },
      timeout: 10000,
    });
    const closes = res.data.prices.map(p => p[1] * USDT_YEN).filter(v => v > 0);
    if (closes.length >= 2) return closes;
  } catch {}
  return Array(60).fill(fallbackPrice || 0);
}

function loadPf() {
  try {
    if (!fs.existsSync(DATA_PATH)) return {};
    return JSON.parse(fs.readFileSync(DATA_PATH, "utf8") || "{}");
  } catch { return {}; }
}
function savePf(data) {
  try { fs.mkdirSync(BASE_DIR, { recursive: true }); fs.writeFileSync(DATA_PATH, JSON.stringify(data), "utf8"); } catch {}
}

function cleanDust(hold, priceYen) {
  if (!hold) return;
  if (hold.amount <= 0 || hold.amount * priceYen < 1) { hold.amount = 0; hold.avg = 0; hold.modal = 0; }
}
function cleanAllDust(pfUser, prices) {
  for (const k of Object.keys(COINS)) {
    if (pfUser[k]) cleanDust(pfUser[k], prices[k].priceYen);
  }
}

function fmt(n) {
  return Math.round(Number(n) || 0).toLocaleString("id-ID");
}
function fmtProfit(n) {
  return fmt(n);
}
function fmtCoin(n, d) {
  return Number(n).toFixed(d).replace(/\.?0+$/, "");
}

async function sendCanvas(api, event, buf, ext = "png") {
  const tmp = path.join(CACHE_DIR, `saham_${event.senderID}_${Date.now()}.${ext}`);
  fs.writeFileSync(tmp, buf);
  try { await api.sendMessage({ image: { url: tmp } }, event.threadID, event.messageID); }
  finally { setTimeout(() => { try { fs.unlinkSync(tmp); } catch {} }, 10000); }
}

function newCanvas(W, H) {
  const c = createCanvas(W * SCALE, H * SCALE);
  const ctx = c.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "middle";
  return { c, ctx };
}

function makeListCanvas(prices) {
  const PAD = 56, INNER = 28;
  const W = 1100;
  const CARD_H = 112, GAP = 20;
  const keys = Object.keys(COINS);
  const H = 165 + keys.length * (CARD_H + GAP) + PAD - GAP;
  const { c, ctx } = newCanvas(W, H);

  ctx.fillStyle = "#0F1E37"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff"; ctx.font = `28px ${FONT_TITLE}`; ctx.textAlign = "left";
  ctx.fillText("SAHAM CRYPTO", PAD, 62);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `17px ${FONT_BODY}`;
  ctx.fillText("Harga real-time  •  Binance  •  1 USDT = 16.000 yen", PAD, 100);
  ctx.fillStyle = "#2AA5E0"; ctx.fillRect(PAD, 126, W - PAD * 2, 3);

  let y = 150;
  for (const key of keys) {
    const coin = COINS[key], p = prices[key];
    if (!p) continue;
    const up = p.change >= 0;
    const cardX = PAD, cardW = W - PAD * 2;
    const leftX = cardX + INNER + 72;
    const rightX = cardX + cardW - INNER;

    ctx.fillStyle = "#1E3358";
    ctx.beginPath(); ctx.roundRect(cardX, y, cardW, CARD_H, 20); ctx.fill();

    ctx.fillStyle = coin.color;
    ctx.beginPath(); ctx.arc(cardX + INNER + 30, y + CARD_H / 2, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `22px ${FONT_TITLE}`; ctx.textAlign = "center";
    ctx.fillText(coin.id[0], cardX + INNER + 30, y + CARD_H / 2 + 1);

    ctx.textAlign = "left";
    ctx.fillStyle = "#fff"; ctx.font = `23px ${FONT_TITLE}`;
    ctx.fillText(`${coin.name} (${coin.id})`, leftX, y + 38);
    ctx.fillStyle = "#8AA3C0"; ctx.font = `16px ${FONT_BODY}`;
    ctx.fillText(`24h High ${fmt(p.high)}  •  Low ${fmt(p.low)}`, leftX, y + 76);

    ctx.textAlign = "right";
    ctx.fillStyle = "#fff"; ctx.font = `23px ${FONT_BODY}`;
    ctx.fillText(`${fmt(p.priceYen)} yen`, rightX, y + 38);
    ctx.fillStyle = up ? "#00D26A" : "#FF3B30"; ctx.font = `21px ${FONT_BODY}`;
    ctx.fillText(`${up ? "▲" : "▼"} ${Math.abs(p.change).toFixed(2)}%`, rightX, y + 76);
    ctx.textAlign = "left";
    y += CARD_H + GAP;
  }
  return c.toBuffer("image/png");
}

function makePfCanvas(prices, pf, yen) {
  const holdings = Object.keys(COINS).filter(k => pf[k] && pf[k].amount > 0 && pf[k].amount * prices[k].priceYen >= 1);
  const rows = holdings.map(k => {
    const h = pf[k];
    const nilai = Math.round(h.amount * prices[k].priceYen);
    const modal = h.modal !== undefined ? Math.round(h.modal) : Math.round(h.amount * (h.avg || prices[k].priceYen));
    const profit = nilai - modal;
    const profitPct = modal > 0 ? (profit / modal) * 100 : 0;
    return { key: k, coin: COINS[k], amount: h.amount, avg: h.avg || 0, nilai, modal, profit, profitPct };
  });
  const totalNilai = rows.reduce((s, r) => s + r.nilai, 0);
  const totalModal = rows.reduce((s, r) => s + r.modal, 0);
  const totalProfit = totalNilai - totalModal;
  const totalProfitPct = totalModal > 0 ? (totalProfit / totalModal) * 100 : 0;

  const PAD = 56, INNER = 28;
  const CARD_H = 118, GAP = 20;
  const W = 1100;
  const H = 165 + Math.max(1, rows.length) * (CARD_H + GAP) + 118;
  const { c, ctx } = newCanvas(W, H);
  ctx.fillStyle = "#0F1E37"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff"; ctx.font = `28px ${FONT_TITLE}`; ctx.textAlign = "left";
  ctx.fillText("PORTFOLIO SAHAM", PAD, 62);
  ctx.fillStyle = "#8AA3C0"; ctx.font = `17px ${FONT_BODY}`;
  ctx.fillText(`Yen: ${fmt(yen)} yen  •  Total asset: ${fmt(totalNilai + yen)} yen`, PAD, 100);
  ctx.fillStyle = "#2AA5E0"; ctx.fillRect(PAD, 126, W - PAD * 2, 3);

  if (!rows.length) {
    ctx.fillStyle = "#8AA3C0"; ctx.font = `20px ${FONT_BODY}`; ctx.textAlign = "center";
    ctx.fillText("Belum punya saham.", W / 2, 250);
    ctx.fillText("Beli dulu: .saham buy btc 1000", W / 2, 290);
    ctx.textAlign = "left";
    return c.toBuffer("image/png");
  }

  let y = 150;
  for (const r of rows) {
    const up = r.profit >= 0;
    const cardX = PAD, cardW = W - PAD * 2;
    const leftX = cardX + INNER + 72;
    const rightX = cardX + cardW - INNER;

    ctx.fillStyle = "#1E3358"; ctx.beginPath(); ctx.roundRect(cardX, y, cardW, CARD_H, 20); ctx.fill();
    ctx.fillStyle = r.coin.color; ctx.beginPath(); ctx.arc(cardX + INNER + 30, y + CARD_H / 2, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `22px ${FONT_TITLE}`; ctx.textAlign = "center";
    ctx.fillText(r.coin.id[0], cardX + INNER + 30, y + CARD_H / 2 + 1);

    ctx.textAlign = "left";
    ctx.fillStyle = "#fff"; ctx.font = `23px ${FONT_TITLE}`;
    ctx.fillText(`${r.coin.name} (${r.coin.id})`, leftX, y + 32);
    ctx.fillStyle = "#8AA3C0"; ctx.font = `16px ${FONT_BODY}`;
    ctx.fillText(`${fmtCoin(r.amount, r.coin.decimals)} koin  •  Avg ${fmt(r.avg)} yen`, leftX, y + 62);
    ctx.fillStyle = "#8AA3C0"; ctx.font = `16px ${FONT_BODY}`;
    ctx.fillText(`Harga sekarang ${fmt(prices[r.key].priceYen)} yen`, leftX, y + 90);

    ctx.textAlign = "right";
    ctx.fillStyle = "#fff"; ctx.font = `23px ${FONT_BODY}`;
    ctx.fillText(`${fmt(r.nilai)} yen`, rightX, y + 32);
    ctx.fillStyle = up ? "#00D26A" : "#FF3B30"; ctx.font = `19px ${FONT_BODY}`;
    ctx.fillText(`${up ? "+" : ""}${fmtProfit(r.profit)} yen (${up ? "+" : ""}${r.profitPct.toFixed(2)}%)`, rightX, y + 62);
    ctx.fillStyle = "#8AA3C0"; ctx.font = `16px ${FONT_BODY}`;
    ctx.fillText("Profit", rightX, y + 90);
    ctx.textAlign = "left";
    y += CARD_H + GAP;
  }

  ctx.fillStyle = "#1E3358"; ctx.beginPath(); ctx.roundRect(PAD, y + 8, W - PAD * 2, 88, 18); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `21px ${FONT_BODY}`;
  ctx.fillText(`Total nilai saham: ${fmt(totalNilai)} yen`, PAD + INNER, y + 52);
  ctx.textAlign = "right";
  ctx.fillStyle = totalProfit >= 0 ? "#00D26A" : "#FF3B30"; ctx.font = `19px ${FONT_BODY}`;
  ctx.fillText(`Total profit: ${totalProfit >= 0 ? "+" : ""}${fmtProfit(totalProfit)} yen (${totalProfit >= 0 ? "+" : ""}${totalProfitPct.toFixed(2)}%)`, W - PAD - INNER, y + 52);
  ctx.textAlign = "left";
  return c.toBuffer("image/png");
}

function makeGraphCanvas(coinKey, closes, price) {
  const coin = COINS[coinKey];
  const W = 1200, H = 620;
  const { c, ctx } = newCanvas(W, H);
  ctx.fillStyle = "#0F1E37"; ctx.fillRect(0, 0, W, H);
  const up = price.change >= 0;
  ctx.fillStyle = "#fff"; ctx.font = `30px ${FONT_TITLE}`; ctx.textAlign = "left";
  ctx.fillText(`${coin.name} (${coin.id}/USDT)`, 56, 68);
  ctx.fillStyle = "#fff"; ctx.font = `27px ${FONT_BODY}`;
  ctx.fillText(`${fmt(price.priceYen)} yen`, 56, 114);
  ctx.fillStyle = up ? "#00D26A" : "#FF3B30"; ctx.font = `21px ${FONT_BODY}`;
  ctx.fillText(`${up ? "▲" : "▼"} ${Math.abs(price.change).toFixed(2)}%  (24 jam)`, 56, 152);

  const x0 = 84, x1 = W - 56, y0 = 200, y1 = H - 56;
  const min = Math.min(...closes), max = Math.max(...closes);
  const pad = (max - min) * 0.1 || Math.max(1, max * 0.001);
  const lo = min - pad, hi = max + pad;
  ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = y0 + (y1 - y0) * i / 4;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.fillStyle = "#8AA3C0"; ctx.font = `15px ${FONT_BODY}`; ctx.textAlign = "left";
    ctx.fillText(fmt(hi - (hi - lo) * i / 4), x0, y - 10);
  }
  const px = i => x0 + (x1 - x0) * i / (closes.length - 1);
  const py = v => y0 + (y1 - y0) * (hi - v) / (hi - lo);
  ctx.beginPath(); ctx.moveTo(px(0), py(closes[0]));
  for (let i = 1; i < closes.length; i++) ctx.lineTo(px(i), py(closes[i]));
  ctx.strokeStyle = coin.color; ctx.lineWidth = 4; ctx.stroke();
  ctx.lineTo(px(closes.length - 1), y1); ctx.lineTo(px(0), y1); ctx.closePath();
  ctx.fillStyle = coin.color + "22"; ctx.fill();
  ctx.beginPath(); ctx.arc(px(closes.length - 1), py(closes[closes.length - 1]), 9, 0, Math.PI * 2);
  ctx.fillStyle = "#fff"; ctx.fill();
  ctx.beginPath(); ctx.arc(px(closes.length - 1), py(closes[closes.length - 1]), 6, 0, Math.PI * 2);
  ctx.fillStyle = coin.color; ctx.fill();
  return c.toBuffer("image/png");
}

module.exports = {
  hady: { nama: "saham", penulis: "Hady Zen", kuldown: 5, peran: 0, tutor: "<info/price/list/buy/sell/graph/pf>", kategori: "GAME" },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const userID = event.senderID;
    const cmd = (args[0] || "").toLowerCase();
    const reply = m => api.sendMessage(m, event.threadID, event.messageID);
    const getYen = () => Math.round(Number(getData(userID)?.yen || 0)) || 0;

    const INFO = `*SAHAM CRYPTO*\n\nHarga real-time Binance\n1 USDT = 16.000 yen\nMinimal beli ${MIN_BUY} yen, maksimal beli ${fmt(MAX_BUY)} yen, maksimal saldo buy ${fmt(MAX_SALDO)} yen, pajak sell 10%\n\n.saham info - Info saham\n.saham price - Lihat harga\n.saham buy <btc/eth/sol> <yen>\n.saham sell <btc/eth/sol> <yen>\n.saham sell <btc/eth/sol> all\n.saham graph <btc/eth/sol>\n.saham pf - Portfolio (canvas)\n\nContoh:\n.saham buy btc 50\n.saham buy sol 1000\n.saham sell btc 500\n.saham sell sol all\n.saham graph sol`;

    try {
      if (!cmd || cmd === "info") {
        return reply(INFO);
      }

      if (cmd === "list" || cmd === "price") {
        const prices = await getPrices();
        return sendCanvas(api, event, makeListCanvas(prices));
      }

      if (cmd === "pf") {
        const prices = await getPrices();
        const all = loadPf();
        if (all[userID]) { cleanAllDust(all[userID], prices); savePf(all); }
        const pf = all[userID] || {};
        return sendCanvas(api, event, makePfCanvas(prices, pf, getYen()));
      }

      if (cmd === "graph") {
        const k = (args[1] || "").toLowerCase();
        if (!COINS[k]) return reply("Koin gak ada. Pilih: btc / eth / sol");
        const prices = await getPrices();
        const closes = await getKlines(k, prices[k].priceYen);
        return sendCanvas(api, event, makeGraphCanvas(k, closes, prices[k]));
      }

      if (cmd === "buy" || cmd === "sell") {
        const k = (args[1] || "").toLowerCase();
        const rawYen = (args[2] || "").toLowerCase();
        if (!COINS[k]) return reply("Koin gak ada. Pilih: btc / eth / sol\nContoh: .saham buy btc 1000");
        const prices = await getPrices();
        const priceYen = prices[k].priceYen;
        const all = loadPf();
        if (!all[userID]) all[userID] = {};
        for (const key of Object.keys(COINS)) {
          const h = all[userID][key];
          if (h && h.modal === undefined) h.modal = Math.round(h.amount * h.avg);
        }
        if (!all[userID][k]) all[userID][k] = { amount: 0, avg: 0, modal: 0 };
        const hold = all[userID][k];
        cleanDust(hold, priceYen);

        if (cmd === "buy") {
          const yenIn = Math.round(parseFloat(rawYen));
          if (!Number.isInteger(yenIn) || isNaN(yenIn) || yenIn < MIN_BUY) return reply(`Minimal beli saham *${MIN_BUY} yen*.`);
          if (yenIn > MAX_BUY) return reply(`Maksimal beli saham *${fmt(MAX_BUY)} yen* sekali beli.`);
          cleanAllDust(all[userID], prices);
          const totalModal = Object.keys(COINS).reduce((s, key) =>
            s + Math.round(all[userID][key]?.modal || 0), 0);
          const sisaKuota = MAX_SALDO - totalModal;
          if (sisaKuota < MIN_BUY) return reply(`Saldo buy kamu udah *${fmt(totalModal)} yen*, maksimal *${fmt(MAX_SALDO)} yen*.\nSell dulu baru bisa beli lagi.`);
          if (yenIn > sisaKuota) return reply(`Saldo buy kamu *${fmt(totalModal)} yen*, cuma bisa beli lagi *${fmt(sisaKuota)} yen*.\nSell dulu kalau mau beli lebih.`);
          if (getYen() < yenIn) return reply(`Yen gak cukup. Butuh *${fmt(yenIn)} yen*, kamu punya *${fmt(getYen())} yen*.`);
          const amountCoin = yenIn / priceYen;
          const modalLama = hold.amount * hold.avg;
          hold.amount += amountCoin;
          hold.avg = Math.round((modalLama + yenIn) / hold.amount);
          hold.modal = Math.round((hold.modal || 0) + yenIn);
          setUser(userID, "yen", getYen() - yenIn);
          savePf(all);
          return reply(`*BUY BERHASIL*\n\nKoin: ${COINS[k].name} (${COINS[k].id})\nDapet: ${fmtCoin(amountCoin, COINS[k].decimals)} ${COINS[k].id}\nHarga / koin: ${fmt(priceYen)} yen\nTotal: ${fmt(yenIn)} yen\nSisa yen: ${fmt(getYen())} yen\n24h: ${prices[k].change >= 0 ? "+" : ""}${prices[k].change.toFixed(2)}%`);
        }

        const kurangiModal = (amountCoin) => {
          if (hold.amount <= 0) { hold.modal = 0; return; }
          const fraksi = Math.min(1, amountCoin / hold.amount);
          hold.modal = fraksi >= 1 ? 0 : Math.max(0, Math.round((hold.modal || 0) * (1 - fraksi)));
        };

        const jual = (amountCoin, kotor) => {
          const pajak = Math.floor(kotor * PAJAK_SELL);
          const bersih = kotor - pajak;
          setUser(userID, "yen", getYen() + bersih);
          savePf(all);
          return reply(`*SELL BERHASIL*\n\nKoin: ${COINS[k].name} (${COINS[k].id})\nJual: ${fmtCoin(amountCoin, COINS[k].decimals)} ${COINS[k].id}\nHarga / koin: ${fmt(priceYen)} yen\nTotal: ${fmt(kotor)} yen\nPajak 10%: -${fmt(pajak)} yen\nDiterima: ${fmt(bersih)} yen\nSisa yen: ${fmt(getYen())} yen\n24h: ${prices[k].change >= 0 ? "+" : ""}${prices[k].change.toFixed(2)}%`);
        };

        if (rawYen === "all") {
          if (hold.amount <= 0) return reply(`Kamu gak punya ${COINS[k].id}.`);
          const amountCoin = hold.amount;
          const totalYen = Math.round(amountCoin * priceYen);
          kurangiModal(amountCoin);
          hold.amount = 0; hold.avg = 0;
          return jual(amountCoin, totalYen);
        }

        const yenOut = Math.round(parseFloat(rawYen));
        if (!Number.isInteger(yenOut) || isNaN(yenOut) || yenOut < 1) return reply("Yen harus bilangan bulat, contoh *.saham sell btc 500* atau *.saham sell btc all*");
        const nilaiHold = Math.round(hold.amount * priceYen);
        if (nilaiHold < yenOut) return reply(`Nilai ${COINS[k].id} kamu cuma *${fmt(nilaiHold)} yen*.\nMau jual *${fmt(yenOut)} yen* gak cukup.`);

        if (nilaiHold - yenOut < 1) {
          const amountCoin = hold.amount;
          kurangiModal(amountCoin);
          hold.amount = 0; hold.avg = 0;
          return jual(amountCoin, nilaiHold);
        }

        const amountCoin = yenOut / priceYen;
        kurangiModal(amountCoin);
        hold.amount -= amountCoin;
        cleanDust(hold, priceYen);
        return jual(amountCoin, yenOut);
      }

      return reply(INFO);
    } catch (e) {
      return reply("Harga lagi gagal diambil dari Binance, coba lagi bentar.");
    }
  }
};
