const axios = require("axios");

module.exports = {
  hady: {
    nama: "ranime",
    penulis: "Hady Zen",
    kuldown: 20,
    peran: 0,
    tutor: "<genre>",
    kategori: "media",
    harga: 1
  },

  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const input = args.join(" ").toLowerCase().trim();

    const genreMap = {
      "action": "Action",
      "adventure": "Adventure",
      "comedy": "Comedy",
      "drama": "Drama",
      "ecchi": "Ecchi",
      "fantasy": "Fantasy",
      "horror": "Horror",
      "mahou shoujo": "Mahou Shoujo",
      "mecha": "Mecha",
      "music": "Music",
      "mystery": "Mystery",
      "psychological": "Psychological",
      "romance": "Romance",
      "sci-fi": "Sci-Fi",
      "slice of life": "Slice of Life",
      "sports": "Sports",
      "supernatural": "Supernatural",
      "thriller": "Thriller"
    };

    const tagMap = {
      "school": "School",
      "military": "Military",
      "parody": "Parody",
      "gourmet": "Gourmet",
      "isekai": "Isekai",
      "samurai": "Samurai",
      "shounen": "Shounen",
      "shoujo": "Shoujo",
      "seinen": "Seinen",
      "josei": "Josei",
      "harem": "Harem",
      "reverse harem": "Reverse Harem",
      "vampire": "Vampire",
      "demons": "Demons",
      "magic": "Magic",
      "martial arts": "Martial Arts",
      "super power": "Super Power",
      "space": "Space",
      "cars": "Cars",
      "police": "Police",
      "detective": "Detective",
      "maids": "Maids",
      "ghosts": "Ghosts",
      "zombies": "Zombies",
      "angels": "Angels",
      "pirates": "Pirates",
      "ninja": "Ninja",
      "historical": "Historical",
      "war": "War",
      "workplace": "Workplace",
      "idols": "Idols",
      "cooking": "Cooking",
      "survival": "Survival",
      "time travel": "Time Travel",
      "reincarnation": "Reincarnation",
      "esports": "Esports",
      "boxing": "Boxing",
      "football": "Football",
      "basketball": "Basketball",
      "tennis": "Tennis",
      "volleyball": "Volleyball",
      "baseball": "Baseball"
    };

    const semua = [...Object.keys(genreMap), ...Object.keys(tagMap)];

    if (!input) {
      return api.sendMessage(
        "Cara pakai: *.ranime <genre>*\n\nGenre:\n" + semua.join(", "),
        event.threadID, event.messageID
      );
    }

    if (!semua.includes(input)) {
      return api.sendMessage(
        `Genre *${input}* tidak tersedia.\n\nCoba salah satu ini:\n${semua.join(", ")}`,
        event.threadID, event.messageID
      );
    }

    const userData = getData(event.senderID);
    if (!userData || (userData.yen || 0) < 1) {
      return api.sendMessage("Yen kamu tidak cukup, butuh *1 yen* buat cari rekomendasi anime.", event.threadID, event.messageID);
    }

    const translateStatus = { FINISHED: "Tamat", RELEASING: "Sedang Tayang", NOT_YET_RELEASED: "Belum Tayang", CANCELLED: "Dibatalkan", HIATUS: "Hiatus" };
    const translateMusim = { WINTER: "Musim Dingin", SPRING: "Musim Semi", SUMMER: "Musim Panas", FALL: "Musim Gugur" };
    const translateTipe = { TV: "TV Series", MOVIE: "Film", OVA: "OVA", ONA: "ONA", SPECIAL: "Spesial", MUSIC: "Musik" };
    const translateSource = { MANGA: "Manga", ORIGINAL: "Original", LIGHT_NOVEL: "Light Novel", VISUAL_NOVEL: "Visual Novel", VIDEO_GAME: "Game", OTHER: "Lainnya" };

    try {
      const isGenre = !!genreMap[input];
      const kata = isGenre ? genreMap[input] : tagMap[input];
      const page = Math.floor(Math.random() * 3) + 1;

      const queryGenre = `
        query ($genre: String, $page: Int) {
          Page(page: $page, perPage: 25) {
            media(genre_in: [$genre], type: ANIME, sort: SCORE_DESC, isAdult: false) {
              title { romaji english native }
              description
              coverImage { large extraLarge }
              bannerImage
              genres
              averageScore
              popularity
              favourites
              episodes
              duration
              status
              season
              seasonYear
              format
              source
              studios { nodes { name } }
              characters(sort: ROLE, perPage: 3) { nodes { name { full } } }
            }
          }
        }
      `;

      const queryTag = `
        query ($tag: String, $page: Int) {
          Page(page: $page, perPage: 25) {
            media(tag_in: [$tag], type: ANIME, sort: SCORE_DESC, isAdult: false) {
              title { romaji english native }
              description
              coverImage { large extraLarge }
              bannerImage
              genres
              averageScore
              popularity
              favourites
              episodes
              duration
              status
              season
              seasonYear
              format
              source
              studios { nodes { name } }
              characters(sort: ROLE, perPage: 3) { nodes { name { full } } }
            }
          }
        }
      `;

      const { data } = await axios.post("https://graphql.anilist.co", {
        query: isGenre ? queryGenre : queryTag,
        variables: isGenre ? { genre: kata, page } : { tag: kata, page }
      }, { headers: { "Content-Type": "application/json" } });

      const list = data.data.Page.media;
      if (!list || list.length === 0) return api.sendMessage("Anime genre itu gak ketemu, coba genre lain.", event.threadID, event.messageID);

      const anime = list[Math.floor(Math.random() * list.length)];
      const judul = anime.title.english || anime.title.romaji;

      let sinopsisRaw = anime.description ? anime.description.replace(/<[^>]*>/g, "").replace(/\(Source:.*?\)/g, "").trim().slice(0, 500) : "Tidak ada sinopsis.";
      let sinopsis = sinopsisRaw;
      try {
        const tr = await axios.get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(sinopsisRaw)}&langpair=en|id`);
        if (tr.data && tr.data.responseData && tr.data.responseData.translatedText) sinopsis = tr.data.responseData.translatedText;
      } catch (e) {}

      const karakter = anime.characters.nodes.map(c => "• " + c.name.full).join("\n") || "-";
      const studio = anime.studios.nodes.slice(0, 2).map(s => s.name).join(", ") || "-";
      const banner = anime.bannerImage || anime.coverImage.extraLarge || anime.coverImage.large;
      const score = anime.averageScore ? (anime.averageScore / 10).toFixed(1) : "-";

      const teks =
        `*${judul}*\n` +
        `${anime.title.native || ""}\n` +
        `━━━━━━━━━━━━━━━\n` +
        `⭐ Skor: *${score} / 10*\n` +
        `👥 Popularitas: *${anime.popularity ? anime.popularity.toLocaleString() : "-"}* | ❤️ ${anime.favourites ? anime.favourites.toLocaleString() : "-"}\n\n` +
        `🎭 Genre: ${anime.genres.join(", ")}\n` +
        `📺 Tipe: ${translateTipe[anime.format] || anime.format || "-"} | 📖 Sumber: ${translateSource[anime.source] || anime.source || "-"}\n` +
        `🎞️ Episode: ${anime.episodes || "?"} | ⏱️ ${anime.duration || "-"} menit\n` +
        `📅 Musim: ${translateMusim[anime.season] || anime.season || "-"} ${anime.seasonYear || ""}\n` +
        `📡 Status: ${translateStatus[anime.status] || anime.status || "-"}\n` +
        `🏢 Studio: ${studio}\n\n` +
        `👤 Karakter Utama:\n${karakter}\n\n` +
        `📝 Sinopsis:\n${sinopsis}`;

      if (banner) {
        const img = await axios.get(banner, { responseType: "arraybuffer" });
        await api.sendImage(Buffer.from(img.data), teks, event.threadID, event.messageID);
      } else {
        api.sendMessage(teks, event.threadID, event.messageID);
      }

      setUser(event.senderID, 'yen', (userData.yen || 0) - 1);

    } catch (err) {
      console.log(err.response ? err.response.data : err.message);
      api.sendMessage("API lagi error, coba lagi nanti.", event.threadID, event.messageID);
    }
  }
};
