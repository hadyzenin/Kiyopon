module.exports = {
  hady: {
    nama: "ras",
    penulis: "Hady Zen",
    kuldown: 20,
    peran: 0,
    tutor: "",
    kategori: "info"
  },

  Ayanokoji: async function ({ api, event }) {
    const teks =
      `👑 *Daftar Ras*\n` +
      `\n` +
      `- 𝗦𝗹𝗶𝗺𝗲: 91.4%\n` +
      `- 𝗚𝗼𝗯𝗹𝗶𝗻: 86.9%\n` +
      `- 𝗦𝗸𝗲𝗹𝗲𝘁𝗼𝗻: 79.5%\n` +
      `- 𝗛𝘂𝗺𝗮𝗻: 71.2%\n` +
      `- 𝗛𝗮𝗹𝗳𝗹𝗶𝗻𝗴: 62.8%\n` +
      `- 𝗙𝗮𝗶𝗿𝘆: 54.6%\n` +
      `- 𝗘𝗹𝗳: 46.3%\n` +
      `- 𝗚𝗼𝗹𝗲𝗺: 31.5%\n` +
      `- 𝗗𝘄𝗮𝗿𝗳: 25.9%\n` +
      `- 𝗢𝗿𝗰: 20.4%\n` +
      `- 𝗪𝗲𝗿𝗲𝘄𝗼𝗹𝗳: 15.8%\n` +
      `- 𝗕𝗲𝗮𝘀𝘁𝗸𝗶𝗻: 11.6%\n` +
      `- 𝗚𝗶𝗮𝗻𝘁: 7.9%\n` +
      `- 𝗔𝗻𝗴𝗲𝗹: 4.5%\n` +
      `- 𝗗𝗲𝗺𝗼𝗻: 2.1%\n` +
      `- 𝗩𝗮𝗺𝗽𝗶𝗿𝗲: 0.8%\n` +
      `- 𝗗𝗿𝗮𝗴𝗼𝗻𝗸𝗶𝗻: 0.01%`

    return api.sendMessage(teks, event.threadID, event.messageID)
  }
}
