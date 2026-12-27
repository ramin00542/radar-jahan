export type CategoryId =
  | "world"
  | "war"
  | "economy"
  | "ai"
  | "tech"
  | "gaming"
  | "movies"
  | "science"
  | "sports"
  | "health"
  | "crypto"
  | "space"
  | "iran";

export interface Category {
  id: CategoryId;
  label: string;
  emoji: string;
  color: string;
  /** رنگ ثابت دسته — برای حاشیه/متن کارت‌ها تا هر بخش رنگ خودش را داشته باشد */
  accent: string;
}

export const CATEGORIES: Category[] = [
  { id: "world", label: "جهان", emoji: "🌍", color: "from-sky-500 to-blue-600", accent: "#38bdf8" },
  { id: "war", label: "جنگ و درگیری", emoji: "⚔️", color: "from-red-500 to-rose-700", accent: "#f87171" },
  { id: "economy", label: "اقتصاد", emoji: "📈", color: "from-emerald-500 to-green-700", accent: "#34d399" },
  { id: "ai", label: "هوش مصنوعی", emoji: "🤖", color: "from-violet-500 to-purple-700", accent: "#a78bfa" },
  { id: "tech", label: "فناوری", emoji: "💻", color: "from-cyan-500 to-teal-600", accent: "#22d3ee" },
  { id: "gaming", label: "بازی", emoji: "🎮", color: "from-fuchsia-500 to-pink-700", accent: "#e879f9" },
  { id: "movies", label: "فیلم و سریال", emoji: "🎬", color: "from-amber-500 to-orange-600", accent: "#fbbf24" },
  { id: "science", label: "علم", emoji: "🔬", color: "from-lime-500 to-green-600", accent: "#a3e635" },
  { id: "space", label: "فضا", emoji: "🚀", color: "from-indigo-500 to-blue-800", accent: "#818cf8" },
  { id: "crypto", label: "رمزارز", emoji: "₿", color: "from-yellow-500 to-amber-700", accent: "#facc15" },
  { id: "sports", label: "ورزش", emoji: "⚽", color: "from-orange-500 to-red-600", accent: "#fb923c" },
  { id: "health", label: "سلامت", emoji: "🩺", color: "from-pink-500 to-rose-600", accent: "#f472b6" },
  { id: "iran", label: "ایران", emoji: "🇮🇷", color: "from-green-600 to-emerald-800", accent: "#4ade80" },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>;

export interface Feed {
  id: string;
  name: string;
  url: string;
  category: CategoryId;
  language: "en" | "fa";
  /** کشور/منطقه‌ی مبدأ رسانه (بر اساس محل انتشار رسانه) */
  country: string;
  /** نوع منبع (بخش ۶ مشخصات): agency = خبرگزاری · media = رسانه خبری · تلگرام جداگانه است */
  sourceType?: "agency" | "media";
}

/** برچسب فارسی نوع منبع — تلگرام همیشه «تأییدنشده» است */
export const SOURCE_TYPE_FA: Record<string, string> = {
  agency: "خبرگزاری",
  media: "رسانه خبری",
  telegram: "کانال تلگرام — تأییدنشده",
  social: "شبکه اجتماعی",
};

/** نوع منبع از روی sourceId (تقویم: فید = agency/media · tg- = تلگرام) */
export function sourceTypeOf(sourceId: string): keyof typeof SOURCE_TYPE_FA {
  if (sourceId?.startsWith("tg-")) return "telegram";
  return "media";
}

/** برچسب فارسی کشورها برای فیلتر */
export const COUNTRY_FA: Record<string, string> = {
  iran: "ایران",
  us: "آمریکا",
  uk: "بریتانیا",
  de: "آلمان",
  fr: "فرانسه",
  cz: "چک",
  qatar: "قطر",
  israel: "اسرائیل",
  china: "چین",
  in: "هند",
  it: "ایتالیا",
  es: "اسپانیا",
  ca: "کانادا",
  eu: "اروپا",
  international: "بین‌المللی",
};

export const FEEDS: Feed[] = [
  // WORLD
  { id: "bbc-world", name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", category: "world", language: "en", country: "uk" },
  { id: "aljazeera", name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml", category: "world", language: "en", country: "qatar" },
  { id: "guardian-world", name: "The Guardian", url: "https://www.theguardian.com/world/rss", category: "world", language: "en", country: "uk" },
  { id: "nyt-world", name: "NYT World", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", category: "world", language: "en", country: "us" },
  { id: "dw-world", name: "DW", url: "https://rss.dw.com/rdf/rss-en-world", category: "world", language: "en", country: "de" },
  { id: "france24", name: "France 24", url: "https://www.france24.com/en/rss", category: "world", language: "en", country: "fr" },
  { id: "bbc-persian", name: "BBC فارسی", url: "https://feeds.bbci.co.uk/persian/rss.xml", category: "world", language: "fa", country: "uk" },
  { id: "euronews-fa", name: "یورونیوز فارسی", url: "https://per.euronews.com/rss", category: "world", language: "fa", country: "fr" },
  // فیدهای تأییدشدهٔ USAGM — هر دو با GET زنده تست شدند (مقاله‌های فارسی تأیید شد)
  { id: "radiofarda", name: "رادیو فردا", url: "https://www.radiofarda.com/api/", category: "world", language: "fa", country: "cz" },
  { id: "voa-farsi", name: "صدای آمریکا فارسی", url: "https://ir.voanews.com/api/", category: "world", language: "fa", country: "us" },
  { id: "scmp", name: "South China Morning Post", url: "https://www.scmp.com/rss/91/feed", category: "world", language: "en", country: "china" },
  { id: "independent-fa", name: "ایندیپندنت فارسی", url: "https://www.independentpersian.com/rss.xml", category: "world", language: "fa", country: "uk" },
  { id: "dw-fa", name: "دویچه‌وله فارسی", url: "https://rss.dw.com/rdf/rss-per-all", category: "world", language: "fa", country: "de" },
  // منابع ایرانی بیشتر — همه با GET زنده تست و تأیید شده‌اند (۹ شهریور ۱۴۰۵)
  { id: "hamshahri", name: "همشهری", url: "https://www.hamshahri.org/rss", category: "world", language: "fa", country: "iran", sourceType: "media" },
  { id: "bartarinha", name: "برترین‌ها", url: "https://www.bartarinha.ir/fa/rss", category: "world", language: "fa", country: "iran", sourceType: "media" },
  { id: "mashregh", name: "مشرق نیوز", url: "https://www.mashreghnews.ir/rss", category: "world", language: "fa", country: "iran", sourceType: "media" },
  { id: "ilna", name: "ایلنا", url: "https://www.ilna.ir/rss", category: "iran", language: "fa", country: "iran", sourceType: "agency" },

  // WAR / CONFLICT
  { id: "bbc-middle-east", name: "BBC Middle East", url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml", category: "war", language: "en", country: "uk" },
  { id: "guardian-ukraine", name: "Guardian Ukraine", url: "https://www.theguardian.com/world/ukraine/rss", category: "war", language: "en", country: "uk" },
  { id: "guardian-israel", name: "Guardian Israel-Gaza", url: "https://www.theguardian.com/world/israel/rss", category: "war", language: "en", country: "uk" },
  { id: "defense-news", name: "Defense News", url: "https://www.defensenews.com/arc/outboundfeeds/rss/?outputType=xml", category: "war", language: "en", country: "us" },
  { id: "defenseone", name: "Defense One", url: "https://www.defenseone.com/rss/all/", category: "war", language: "en", country: "us" },
  { id: "military-times", name: "Military Times", url: "https://www.militarytimes.com/arc/outboundfeeds/rss/?outputType=xml", category: "war", language: "en", country: "us" },
  { id: "jpost", name: "Jerusalem Post", url: "https://www.jpost.com/rss/rssfeedsheadlines.aspx", category: "war", language: "en", country: "israel" },
  { id: "bbc-europe", name: "BBC Europe", url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml", category: "war", language: "en", country: "uk" },

  // ECONOMY
  { id: "bbc-business", name: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml", category: "economy", language: "en", country: "uk" },
  { id: "cnbc-econ", name: "CNBC Economy", url: "https://www.cnbc.com/id/20910258/device/rss/rss.html", category: "economy", language: "en", country: "us" },
  { id: "cnbc-markets", name: "CNBC Markets", url: "https://www.cnbc.com/id/10000664/device/rss/rss.html", category: "economy", language: "en", country: "us" },
  { id: "guardian-business", name: "Guardian Business", url: "https://www.theguardian.com/uk/business/rss", category: "economy", language: "en", country: "uk" },
  { id: "marketwatch", name: "MarketWatch", url: "https://feeds.content.dowjones.io/public/rss/mw_topstories", category: "economy", language: "en", country: "us" },
  { id: "economist-finance", name: "The Economist", url: "https://www.economist.com/finance-and-economics/rss.xml", category: "economy", language: "en", country: "uk" },
  { id: "ft", name: "Financial Times", url: "https://www.ft.com/rss/home", category: "economy", language: "en", country: "uk" },
  { id: "investing", name: "Investing.com", url: "https://www.investing.com/rss/news.rss", category: "economy", language: "en", country: "international" },
  { id: "donya-eqtesad", name: "دنیای اقتصاد", url: "https://donya-e-eqtesad.com/fa/feeds/?p=Y2F0ZWdvcnk9MQ%2C%2C", category: "economy", language: "fa", country: "iran" },
  { id: "eghtesadonline", name: "اقتصاد آنلاین", url: "https://www.eghtesadonline.com/rss", category: "economy", language: "fa", country: "iran" },

  // AI
  { id: "verge-ai", name: "The Verge AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", category: "ai", language: "en", country: "us" },
  { id: "mit-tr-ai", name: "MIT Tech Review", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed", category: "ai", language: "en", country: "us" },
  { id: "the-decoder", name: "The Decoder", url: "https://the-decoder.com/feed/", category: "ai", language: "en", country: "de" },
  { id: "techcrunch-ai", name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/", category: "ai", language: "en", country: "us" },
  { id: "openai-blog", name: "OpenAI", url: "https://openai.com/news/rss.xml", category: "ai", language: "en", country: "us" },
  { id: "google-ai", name: "Google AI Blog", url: "https://blog.google/technology/ai/rss/", category: "ai", language: "en", country: "us" },
  { id: "ars-ai", name: "Ars Technica AI", url: "https://arstechnica.com/ai/feed/", category: "ai", language: "en", country: "us" },
  { id: "wired-ai", name: "Wired AI", url: "https://www.wired.com/feed/tag/ai/latest/rss", category: "ai", language: "en", country: "us" },
  { id: "hf-blog", name: "Hugging Face", url: "https://huggingface.co/blog/feed.xml", category: "ai", language: "en", country: "us" },
  // منابع AI بیشتر — هر URL پیش از افزودن با درخواست GET زنده تست و اعتبارسنجی شده است
  { id: "deepmind-blog", name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", category: "ai", language: "en", country: "uk" },
  { id: "simonw-llm", name: "Simon Willison (LLM)", url: "https://simonwillison.net/tags/llm.atom", category: "ai", language: "en", country: "uk" },
  { id: "arxiv-cs-ai", name: "arXiv cs.AI", url: "https://rss.arxiv.org/rss/cs.AI", category: "ai", language: "en", country: "international" },

  // TECH
  { id: "verge", name: "The Verge", url: "https://www.theverge.com/rss/index.xml", category: "tech", language: "en", country: "us" },
  { id: "techcrunch", name: "TechCrunch", url: "https://techcrunch.com/feed/", category: "tech", language: "en", country: "us" },
  { id: "ars", name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index", category: "tech", language: "en", country: "us" },
  { id: "engadget", name: "Engadget", url: "https://www.engadget.com/rss.xml", category: "tech", language: "en", country: "us" },
  { id: "hn", name: "Hacker News", url: "https://hnrss.org/frontpage", category: "tech", language: "en", country: "us" },
  { id: "bbc-tech", name: "BBC Tech", url: "https://feeds.bbci.co.uk/news/technology/rss.xml", category: "tech", language: "en", country: "uk" },
  { id: "tomshardware", name: "Tom's Hardware", url: "https://www.tomshardware.com/feeds/all", category: "tech", language: "en", country: "us" },
  { id: "hackernews-sec", name: "The Hacker News", url: "https://feeds.feedburner.com/TheHackersNews", category: "tech", language: "en", country: "in" },
  { id: "zoomit", name: "زومیت", url: "https://www.zoomit.ir/feed/", category: "tech", language: "fa", country: "iran" },
  { id: "digiato", name: "دیجیاتو", url: "https://digiato.com/feed", category: "tech", language: "fa", country: "iran" },
  { id: "peivast", name: "پیوست", url: "https://peivast.com/feed", category: "tech", language: "fa", country: "iran" },

  // GAMING
  { id: "ign", name: "IGN", url: "https://feeds.feedburner.com/ign/games-all", category: "gaming", language: "en", country: "us" },
  { id: "polygon", name: "Polygon", url: "https://www.polygon.com/rss/index.xml", category: "gaming", language: "en", country: "us" },
  { id: "gamespot", name: "GameSpot", url: "https://www.gamespot.com/feeds/game-news/", category: "gaming", language: "en", country: "us" },
  { id: "eurogamer", name: "Eurogamer", url: "https://www.eurogamer.net/feed", category: "gaming", language: "en", country: "uk" },
  { id: "pcgamer", name: "PC Gamer", url: "https://www.pcgamer.com/rss/", category: "gaming", language: "en", country: "uk" },
  { id: "rps", name: "Rock Paper Shotgun", url: "https://www.rockpapershotgun.com/feed", category: "gaming", language: "en", country: "uk" },
  { id: "gamesindustry", name: "GamesIndustry.biz", url: "https://www.gamesindustry.biz/feed", category: "gaming", language: "en", country: "uk" },
  { id: "nintendolife", name: "Nintendo Life", url: "https://www.nintendolife.com/feeds/latest", category: "gaming", language: "en", country: "uk" },
  { id: "vigiato", name: "ویجیاتو", url: "https://vigiato.net/feed", category: "gaming", language: "fa", country: "iran" },
  // منابع گیم بیشتر — همه با GET زنده تست و تأیید شده‌اند؛ اخبار لیک/کرک/ریلیز را پوشش می‌دهند
  { id: "gamefa", name: "گیمفا", url: "https://www.gamefa.com/feed", category: "gaming", language: "fa", country: "iran" },
  { id: "vg247", name: "VG247", url: "https://www.vg247.com/feed", category: "gaming", language: "en", country: "uk" },
  { id: "gamesradar", name: "GamesRadar+", url: "https://www.gamesradar.com/rss/", category: "gaming", language: "en", country: "uk" },
  { id: "pcgamesn", name: "PCGamesN", url: "https://www.pcgamesn.com/feed", category: "gaming", language: "en", country: "uk" },
  { id: "gematsu", name: "Gematsu", url: "https://www.gematsu.com/feed", category: "gaming", language: "en", country: "us" },
  { id: "rpgfan", name: "RPGFan", url: "https://www.rpgfan.com/feed/", category: "gaming", language: "en", country: "us" },
  { id: "techcrunch-gaming", name: "TechCrunch Gaming", url: "https://techcrunch.com/category/gaming/feed/", category: "gaming", language: "en", country: "us" },

  // MOVIES / TV
  { id: "variety", name: "Variety", url: "https://variety.com/feed/", category: "movies", language: "en", country: "us" },
  { id: "hollywood-reporter", name: "Hollywood Reporter", url: "https://www.hollywoodreporter.com/feed/", category: "movies", language: "en", country: "us" },
  { id: "deadline", name: "Deadline", url: "https://deadline.com/feed/", category: "movies", language: "en", country: "us" },
  { id: "screenrant", name: "Screen Rant", url: "https://screenrant.com/feed/", category: "movies", language: "en", country: "us" },
  { id: "collider", name: "Collider", url: "https://collider.com/feed/", category: "movies", language: "en", country: "us" },
  { id: "indiewire", name: "IndieWire", url: "https://www.indiewire.com/feed/", category: "movies", language: "en", country: "us" },
  { id: "guardian-film", name: "Guardian Film", url: "https://www.theguardian.com/film/rss", category: "movies", language: "en", country: "uk" },
  { id: "denofgeek", name: "Den of Geek", url: "https://www.denofgeek.com/feed/", category: "movies", language: "en", country: "uk" },
  { id: "cinemacinema", name: "سینماسینما", url: "https://cinemacinema.ir/feed/", category: "movies", language: "fa", country: "iran" },

  // SCIENCE
  { id: "sciencedaily", name: "ScienceDaily", url: "https://www.sciencedaily.com/rss/all.xml", category: "science", language: "en", country: "us" },
  { id: "nature", name: "Nature", url: "https://www.nature.com/nature.rss", category: "science", language: "en", country: "uk" },
  { id: "livescience", name: "Live Science", url: "https://www.livescience.com/feeds/all", category: "science", language: "en", country: "us" },
  { id: "bbc-science", name: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", category: "science", language: "en", country: "uk" },
  { id: "phys", name: "Phys.org", url: "https://phys.org/rss-feed/", category: "science", language: "en", country: "international" },

  // SPACE
  { id: "nasa", name: "NASA", url: "https://www.nasa.gov/news-release/feed/", category: "space", language: "en", country: "us" },
  { id: "space-com", name: "Space.com", url: "https://www.space.com/feeds/all", category: "space", language: "en", country: "us" },
  { id: "esa", name: "ESA", url: "https://www.esa.int/rssfeed/Our_Activities/Space_News", category: "space", language: "en", country: "eu" },
  { id: "universe-today", name: "Universe Today", url: "https://www.universetoday.com/feed/", category: "space", language: "en", country: "ca" },

  // CRYPTO
  { id: "coindesk", name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", category: "crypto", language: "en", country: "us" },
  { id: "cointelegraph", name: "Cointelegraph", url: "https://cointelegraph.com/rss", category: "crypto", language: "en", country: "international" },
  { id: "decrypt", name: "Decrypt", url: "https://decrypt.co/feed", category: "crypto", language: "en", country: "us" },
  { id: "utoday", name: "U.Today", url: "https://u.today/rss", category: "crypto", language: "en", country: "international" },
  { id: "bitcoincom", name: "Bitcoin.com News", url: "https://news.bitcoin.com/feed/", category: "crypto", language: "en", country: "international" },

  // SPORTS
  { id: "bbc-sport", name: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml", category: "sports", language: "en", country: "uk" },
  { id: "skysports", name: "Sky Sports", url: "https://www.skysports.com/rss/12040", category: "sports", language: "en", country: "uk" },
  { id: "guardian-football", name: "Guardian Football", url: "https://www.theguardian.com/football/rss", category: "sports", language: "en", country: "uk" },
  { id: "varzesh3", name: "ورزش سه", url: "https://www.varzesh3.com/rss/all", category: "sports", language: "fa", country: "iran" },
  { id: "khabarvarzeshi", name: "خبرورزشی", url: "https://www.khabarvarzeshi.com/rss", category: "sports", language: "fa", country: "iran" },
  { id: "gazzetta", name: "La Gazzetta dello Sport", url: "https://www.gazzetta.it/rss/home.xml", category: "sports", language: "en", country: "it" },

  // HEALTH
  { id: "bbc-health", name: "BBC Health", url: "https://feeds.bbci.co.uk/news/health/rss.xml", category: "health", language: "en", country: "uk" },
  { id: "who", name: "WHO", url: "https://www.who.int/rss-feeds/news-english.xml", category: "health", language: "en", country: "international" },
  { id: "sciencedaily-health", name: "ScienceDaily Health", url: "https://www.sciencedaily.com/rss/health_medicine.xml", category: "health", language: "en", country: "us" },
  { id: "statnews", name: "STAT", url: "https://www.statnews.com/feed/", category: "health", language: "en", country: "us" },

  // IRAN
  { id: "isna", name: "ایسنا", url: "https://www.isna.ir/rss", category: "iran", language: "fa", country: "iran", sourceType: "agency" },
  { id: "irna", name: "ایرنا", url: "https://www.irna.ir/rss", category: "iran", language: "fa", country: "iran", sourceType: "agency" },
  { id: "mehr", name: "مهر", url: "https://www.mehrnews.com/rss", category: "iran", language: "fa", country: "iran", sourceType: "agency" },
  { id: "tehrantimes", name: "Tehran Times", url: "https://www.tehrantimes.com/rss", category: "iran", language: "en", country: "iran", sourceType: "media" },
  { id: "khabaronline", name: "خبرآنلاین", url: "https://www.khabaronline.ir/rss", category: "iran", language: "fa", country: "iran", sourceType: "media" },
];
