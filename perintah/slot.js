function buatDeckSlot(riwayat) {
  const isi = [
    ...Array(60).fill("menang"),
    "jackpot",
    ...Array(39).fill("kalah")
  ];
  const jenis = (h) => h === "kalah" ? "kalah" : "menang";
  while (true) {
    const deck = isi.slice();
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const semua = [...riwayat.slice(-3), ...deck];
    let streak = 1, aman = true;
    for (let i = 1; i < semua.length; i++) {
      streak = jenis(semua[i]) === jenis(semua[i - 1]) ? streak + 1 : 1;
      if (streak > 3) { aman = false; break; }
    }
    if (aman) return deck;
  }
}

function ambilHasilSlot(senderID) {
  global.slotDeck = global.slotDeck || new Map();
  let data = global.slotDeck.get(senderID);
  if (!data) {
    data = { deck: [], riwayat: [] };
    global.slotDeck.set(senderID, data);
  }
  if (!data.deck.length) data.deck = buatDeckSlot(data.riwayat);
  const hasil = data.deck.shift();
  data.riwayat.push(hasil);
  if (data.riwayat.length > 10) data.riwayat.shift();
  return hasil;
}

module.exports = {
  hady: {
    nama: "slot",
    penulis: "Hady Zen",
    kuldown: 15,
    peran: 0,
    tutor: "<taruhan>",
    kategori: "game"
  },

  Ayanokoji: async function ({ api, event, getData, setUser, args }) {
    const senderID = event.senderID;
    const bet = Math.min(parseInt(args[0]) || 5, 10000);

    if (bet <= 0) {
      return api.sendMessage("Taruhan tidak valid.", event.threadID, event.messageID);
    }

    const userData = getData(senderID);
    if (!userData) {
      return api.sendMessage("Data user tidak ditemukan!", event.threadID, event.messageID);
    }

    if (userData.yen < bet) {
      return api.sendMessage(`Yen tidak cukup! yen kamu *${userData.yen}*`, event.threadID, event.messageID);
    }

    const colors = ["🍎", "🍋", "🍇", "🍊", "🍓"];
    const acak = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const hasil = ambilHasilSlot(senderID);
    let slot = [];
    let status, winAmount, resultText;

    if (hasil === "jackpot") {
      const buah = acak(colors);
      slot = [buah, buah, buah];
      status = "JACKPOT!!!";
      winAmount = bet * 4;
      resultText = "JACKPOT 3 buah sama!";
    } else if (hasil === "menang") {
      const buah = acak(colors);
      const beda = acak(colors.filter(c => c !== buah));
      slot = acak([
        [buah, buah, beda],
        [buah, beda, buah],
        [beda, buah, buah]
      ]);
      status = "MENANG";
      winAmount = bet * 2;
      resultText = "Menang! 2 buah sama!";
    } else {
      slot = colors.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      status = "KALAH";
      winAmount = -bet;
      resultText = "Yah kalah, coba lagi!";
    }

    const [a, b, c] = slot;
    const saldoBaru = userData.yen + winAmount;
    const ara = userData.exp + 2;
    setUser(senderID, "yen", saldoBaru);
     setUser(senderID, "exp", ara);

    const msg = `🎰 ┃ *SLOT MACHINE* ┃ 🎰
━━━━━━━━━━━━━━━
[ ${a} | ${b} | ${c} ]

${resultText}

💰 Taruhan: ${bet.toLocaleString("id-ID")} Yen
${winAmount > 0 ? `💸 Menang: +${winAmount.toLocaleString("id-ID")} Yen` : `💸 Kalah: -${bet.toLocaleString("id-ID")} Yen`}
👛 Saldo: ${saldoBaru.toLocaleString("id-ID")} Yen
━━━━━━━━━━━━━━━`;

    return api.sendMessage(msg, event.threadID, event.messageID);
  }
};
