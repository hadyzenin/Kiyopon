![ayano](https://raw.githubusercontent.com/hadyzenin/hady-link/main/media/hady10.png) 

<h1 align="center">KIYOPON V1 </h1>

> Chatbot for WhatsApp ❤️💙 <br>

![hady](https://skillicons.dev/icons?i=html,css,js,nodejs,bash&theme=dark) 

![Stars](https://img.shields.io/github/stars/hadyzenin/Ayanokoji-Kiyotaka?style=flat-square&color=red)
![Forks](https://img.shields.io/github/forks/hadyzenin/Ayanokoji-Kiyotaka?style=flat-square&color=blue)
![Last Commit](https://img.shields.io/github/last-commit/hadyzenin/Ayanokoji-Kiyotaka?style=flat-square&color=yellow)

## OWNER 

Nama: Hady <br>
Tiktok: https://www.tiktok.com/@dyzeeeen <br>
Github: https://github.com/HadyZen <br>
Github: https://github.com/hadyzenin


## DYZEN.JSON
Untuk mengisi dyzen.json kamu bisa buka link ini: <br>
- aikey: https://console.groq.com/keys
- upscale: https://free.ai/?ref=MqmSqwqV0R4
- gittoken: https://github.com/settings/tokens
- firebase: https://console.firebase.google.com/
- game: https://github.com/hadyzenin/hady-kiyopon
- pixiv: https://www.pixiv.net/en/ 


## INFO

- Versi nodejs harus v22 <br>
- Login hanya bisa menggunakan kode pairing <br>
- Masukkan nomor dengan format 628 tanpa tanda plus <br>
- but pixiv buka link pixiv di lemur browser terus aktifkan r18 di settings, lalu ambil cookie dari devtols lemur nya <br>
- buat isi dyzen.json bagian game deploy dulu project hady-kiyopon di vercel.com lalu masukin link web nya (link di akhiri /) <br><br>
Mentahan perintah: 
```hady
module.exports = {
  hady: {
    nama: "contoh",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "<kosong/reply/cari/jumlah>",
    kategori: "info",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser, upgit, upkode }) {
    api.sendMessage("text", event.threadID, event.messageID)
    api.sendImage("image","text", event.threadID, event.messageID)
    api.sendVideo("video", "text", event.threadID, event.messageID)
    api.sendSticker("stiker", event.threadID, event.messageID)
    api.sendAudio(event.threadID, event.messageID)
    api.sendDocument("file", event.threadID, event.messageID)
    api.setMessageReaction("emot", event.threadID, event.messageID)
    api.getThreadInfo(event.threadID)
    getData(event.senderID)
    setData(event.senderID, {})
    event.threadID
    event.messageID
    event.senderID
    event.body
    event.isGroup
    event.isFromMe
    event.isReply
    event.repliedSender
    event.repliedMedia
    event.attachments
    args.join(" ")
  }
};
```

## HOSTING 

Rekomendasi hosting gratis 24/7
```wipsbyte 
https://wispbyte.com/
```
```katabump
https://katabump.com/en
```
```agni
https://panel.agnibot.in/
```
```bot hosting 
https://bot-hosting.net/?aff=1386352043207430254
```
