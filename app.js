// Radiora v1.0 - Global Live Radio Engine & Audio Controller
// Bilingual EN | FR (English default) • Pi SDK v2 • Strictly Pi-denominated • Zero Simulation

document.addEventListener("DOMContentLoaded", () => {
  // Dynamic environment detection (Testnet vs Mainnet, including PiNet subdomains)
  const hostname = window.location.hostname.toLowerCase();
  const isTestnetHost =
    hostname.includes("testnet") ||
    hostname.includes("radiorafh0179") ||
    hostname === "localhost" ||
    hostname === "127.0.0.1";
  const isMainnetDomain = !isTestnetHost && (
    hostname.includes("mainnet") ||
    hostname.includes("radiorafaw2490") ||
    hostname.endsWith(".pinet.com")
  );
  const forceSandbox = window.location.search.includes("sandbox=true");
  const forceMainnet = window.location.search.includes("sandbox=false");
  const isSandbox = forceMainnet ? false : (forceSandbox || !isMainnetDomain);

  if (window.Pi) {
    try {
      window.Pi.init({ version: "2.0", sandbox: isSandbox });
      console.log(`[Radiora] Pi SDK v2.0 initialized (${isSandbox ? "Testnet / sandbox" : "Mainnet"}) on ${window.location.hostname}.`);
    } catch (err) {
      console.warn("[Radiora] Pi.init warning:", err);
    }
  }

  // Cleanup any legacy/simulated keys from earlier builds
  const legacyKeys = [
    "piradio_receiver_activated",
    "piradio_receiver_txid",
    "piradio_subscription",
    "piradio_station_trials",
    "piradio_user",
    "piradio_livechat_messages"
  ];
  legacyKeys.forEach((k) => localStorage.removeItem(k));

  const savedTxid = localStorage.getItem("radiora_receiver_txid");
  if (!savedTxid || savedTxid.startsWith("sim_")) {
    localStorage.removeItem("radiora_receiver_activated");
    localStorage.removeItem("radiora_receiver_txid");
    localStorage.removeItem("radiora_subscription");
    localStorage.removeItem("radiora_station_trials");
  }
  const savedUser = JSON.parse(localStorage.getItem("radiora_user") || "null");
  if (savedUser && savedUser.username === "PioneerGlobal") {
    localStorage.removeItem("radiora_user");
  }

  // Load and validate stored subscription pass
  let savedSub = null;
  try {
    savedSub = JSON.parse(localStorage.getItem("radiora_subscription") || "null");
  } catch (e) {
    savedSub = null;
  }

  if (savedSub && savedSub.txid && savedSub.txid.startsWith("sim_")) {
    localStorage.removeItem("radiora_subscription");
    localStorage.removeItem("radiora_receiver_activated");
    localStorage.removeItem("radiora_receiver_txid");
    savedSub = null;
  }

  if (savedSub && savedSub.expiresAt && Date.now() > savedSub.expiresAt) {
    localStorage.removeItem("radiora_receiver_activated");
  }

  const isSubActiveInitial = Boolean(
    savedSub &&
    savedSub.txid &&
    !savedSub.txid.startsWith("sim_") &&
    (!savedSub.expiresAt || Date.now() < savedSub.expiresAt)
  ) || Boolean(
    localStorage.getItem("radiora_receiver_activated") === "true" &&
    localStorage.getItem("radiora_receiver_txid") &&
    !localStorage.getItem("radiora_receiver_txid").startsWith("sim_")
  );

  // Bilingual language init (EN default for Hackathon Jury, only EN or FR allowed)
  const storedLang = localStorage.getItem("radiora_lang");
  const initialLang = (storedLang === "fr" || storedLang === "en") ? storedLang : "en";

  // Read instant localStorage station cache (0 ms homepage render on return visits)
  function readCachedCatalog() {
    try {
      const raw = localStorage.getItem("radiora_stations_cache_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed && parsed.stations) ? parsed.stations : [];
    } catch {
      return [];
    }
  }

  function writeCachedCatalog(stations) {
    try {
      localStorage.setItem("radiora_stations_cache_v1", JSON.stringify({
        ts: Date.now(),
        stations
      }));
    } catch {
      // Ignore quota errors
    }
  }

  const initialCachedStations = readCachedCatalog();

  // --- GLOBAL APP STATE ---
  const state = {
    lang: initialLang,
    activeTab: "home", // home, explore, news, culture, sports, livechat, settings
    activeContinent: "all",
    selectedCountry: "all",
    selectedBand: "all",
    searchQuery: "",
    searchDebounceTimer: null,
    catalogStations: initialCachedStations,
    catalogLoading: initialCachedStations.length === 0,
    stations: [...initialCachedStations],
    apiStations: [],
    visibleCount: 36,
    pinetSubdomain: localStorage.getItem("radiora_pinet_subdomain") || "radiora",
    currentStation: null,
    pendingStationToPlay: null,
    isFallback: false,
    isPlaying: false,
    retryCount: 0,
    retryTimeout: null,
    watchdogInterval: null,
    sleepTimerSeconds: 0,
    sleepTimerInterval: null,
    dataSaver: localStorage.getItem("radiora_datasaver") === "true",
    favorites: JSON.parse(localStorage.getItem("radiora_favs") || "[]"),
    pioneerUser: JSON.parse(localStorage.getItem("radiora_user") || "null"),
    sessionToken: localStorage.getItem("radiora_session_token") || null,
    authInFlight: false,
    notifications: [],
    unreadNotifications: 0,
    livechatMessages: [],
    chatScope: "global",
    replyTarget: null,
    hiddenMsgIds: JSON.parse(localStorage.getItem("radiora_hidden_msgs") || "[]"),
    onlineCount: 0,
    presenceInterval: null,
    chatPollInterval: null,
    playerMinimized: false,
    subscription: savedSub,
    selectedPlanId: "plan_1y",
    isBoosted: false,
    isNormalizerOn: localStorage.getItem("radiora_normalizer") !== "false",
    isReceiverActivated: isSubActiveInitial,
    stationTrials: JSON.parse(localStorage.getItem("radiora_station_trials") || "{}"),
    trialTimerInterval: null,
    trialHeartbeatSeconds: 0,
    audio: new Audio(),
    hls: null
  };

  // --- SÉLECTIONS DU DOM ---
  const navTabs = document.querySelectorAll(".nav-tab-item");
  const mainContentArea = document.getElementById("mainContentArea");
  const settingsPanel = document.getElementById("settingsPanel");
  const stationsGrid = document.getElementById("stationsGrid");
  const favoritesSection = document.getElementById("favoritesSection");
  const favoritesGrid = document.getElementById("favoritesGrid");
  const favoritesCountBadge = document.getElementById("favoritesCountBadge");
  const sectionTitleText = document.getElementById("sectionTitleText");
  const sectionBackBtn = document.getElementById("sectionBackBtn");
  const sectionBackBtnText = document.getElementById("sectionBackBtnText");
  const backFromSettingsBtn = document.getElementById("backFromSettingsBtn");
  const livechatPanel = document.getElementById("livechatPanel");
  const backFromLivechatBtn = document.getElementById("backFromLivechatBtn");
  const livechatFeed = document.getElementById("livechatFeed");
  const livechatInput = document.getElementById("livechatInput");
  const livechatCharCounter = document.getElementById("livechatCharCounter");
  const livechatStationName = document.getElementById("livechatStationName");
  const livechatOnlinePill = document.getElementById("livechatOnlinePill");
  const livechatOnlineCount = document.getElementById("livechatOnlineCount");
  const scopeButtons = document.querySelectorAll("[data-chat-scope]");
  const stickerToggleBtn = document.getElementById("stickerToggleBtn");
  const stickerTray = document.getElementById("stickerTray");
  const replyQuoteBar = document.getElementById("replyQuoteBar");
  const replyQuoteUser = document.getElementById("replyQuoteUser");
  const replyQuoteExcerpt = document.getElementById("replyQuoteExcerpt");
  const cancelReplyBtn = document.getElementById("cancelReplyBtn");
  const sendFreeMessageBtn = document.getElementById("sendFreeMessageBtn");
  const langSwitchButtons = document.querySelectorAll("[data-lang-btn]");
  const totalCountEl = document.getElementById("totalCount");
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const bandSelect = document.getElementById("bandSelect");
  const countrySelect = document.getElementById("countrySelect");
  const searchApiStatus = document.getElementById("searchApiStatus");
  const searchApiStatusText = document.getElementById("searchApiStatusText");
  const frequencyChips = document.getElementById("frequencyChips");
  const freqChipLabel = document.getElementById("freqChipLabel");
  const chipsContainer = document.getElementById("chipsContainer");
  const continentPills = document.getElementById("continentPills");
  const heroSection = document.getElementById("heroSection");
  const heroPassBadge = document.getElementById("heroPassBadge");
  const searchSection = document.getElementById("searchSection");
  const showMoreCatalogBtn = document.getElementById("showMoreCatalogBtn");
  const loadMoreBtn = document.getElementById("loadMoreBtn");
  
  // Lecteur (Axe 3 : Navigation, Boost & Partage)
  const playerBar = document.getElementById("playerBar");
  const minimizePlayerBtn = document.getElementById("minimizePlayerBtn");
  const stopStationBtn = document.getElementById("stopStationBtn");
  const miniAudioStrip = document.getElementById("miniAudioStrip");
  const miniAudioDot = document.getElementById("miniAudioDot");
  const miniAudioTitle = document.getElementById("miniAudioTitle");
  const miniPlayBtn = document.getElementById("miniPlayBtn");
  const miniExpandBtn = document.getElementById("miniExpandBtn");
  const miniStopBtn = document.getElementById("miniStopBtn");
  const playerThumb = document.getElementById("playerThumb");
  const playerStationTitle = document.getElementById("playerStationTitle");
  const playerStatusText = document.getElementById("playerStatusText");
  const playerStatusIndicator = document.getElementById("playerStatusIndicator");
  const masterPlayBtn = document.getElementById("masterPlayBtn");
  const masterPlayIcon = document.getElementById("masterPlayIcon");
  const prevStationBtn = document.getElementById("prevStationBtn");
  const nextStationBtn = document.getElementById("nextStationBtn");
  const pingFriendBtn = document.getElementById("pingFriendBtn");
  const pingModal = document.getElementById("pingModal");
  const pingStationLabel = document.getElementById("pingStationLabel");
  const pingUsernameInput = document.getElementById("pingUsernameInput");
  const sendPingBtn = document.getElementById("sendPingBtn");
  const closePingModalBtn = document.getElementById("closePingModalBtn");
  const volumeBoostBtn = document.getElementById("volumeBoostBtn");
  const volumeSlider = document.getElementById("volumeSlider");
  const normalizerToggle = document.getElementById("normalizerToggle");
  const toastNotification = document.getElementById("toastNotification");
  const trialCountdownBadge = document.getElementById("trialCountdownBadge");
  
  // Pi Network Auth, Avatar, Profile, Notification Bell & Auth Gate Modal
  const authBtn = document.getElementById("authBtn");
  const authLiveDot = document.getElementById("authLiveDot");
  const authSpinner = document.getElementById("authSpinner");
  const authAvatar = document.getElementById("authAvatar");
  const authBtnText = document.getElementById("authBtnText");
  const disconnectBtn = document.getElementById("disconnectBtn");
  const authGateModal = document.getElementById("authGateModal");
  const authGateConnectBtn = document.getElementById("authGateConnectBtn");
  const authGateSpinner = document.getElementById("authGateSpinner");
  const authGateIcon = document.getElementById("authGateIcon");
  const authGateBtnLabel = document.getElementById("authGateBtnLabel");
  const openPiBrowserLink = document.getElementById("openPiBrowserLink");
  const authQrBlock = document.getElementById("authQrBlock");
  const authQrImg = document.getElementById("authQrImg");
  const authCopyLinkBtn = document.getElementById("authCopyLinkBtn");
  const authCopyLinkLabel = document.getElementById("authCopyLinkLabel");
  const openPiBrowserNote = document.getElementById("openPiBrowserNote");
  const closeAuthGateBtn = document.getElementById("closeAuthGateBtn");

  // Personal Notification Bell (isolated per pioneer_uid)
  const notifBellWrapper = document.getElementById("notifBellWrapper");
  const notifBellBtn = document.getElementById("notifBellBtn");
  const notifBadge = document.getElementById("notifBadge");
  const notifDropdown = document.getElementById("notifDropdown");
  const notifList = document.getElementById("notifList");
  const notifMarkAllReadBtn = document.getElementById("notifMarkAllReadBtn");
  const notifCloseBtn = document.getElementById("notifCloseBtn");

  // Profile & Avatar Upload Modal
  const profileModal = document.getElementById("profileModal");
  const profileAvatarPreview = document.getElementById("profileAvatarPreview");
  const profileUsernameDisplay = document.getElementById("profileUsernameDisplay");
  const avatarFileInput = document.getElementById("avatarFileInput");
  const uploadAvatarBtn = document.getElementById("uploadAvatarBtn");
  const removeAvatarBtn = document.getElementById("removeAvatarBtn");
  const closeProfileModalBtn = document.getElementById("closeProfileModalBtn");

  // Paramètres & PWA (Axe 4)
  const langSelectSetting = document.getElementById("langSelectSetting");
  const timerButtons = document.querySelectorAll(".timer-btn");
  const timerCountdownBadge = document.getElementById("timerCountdownBadge");
  const dataSaverToggle = document.getElementById("dataSaverToggle");
  const clearCacheBtn = document.getElementById("clearCacheBtn");
  const pwaInstallBtn = null;
  const pwaInstalledNotice = null;

  // Radiora Access Passes Modal (100% Pi-denominated)
  const receiverModal = document.getElementById("receiverModal");
  const activateReceiverBtn = document.getElementById("activateReceiverBtn");
  const closeReceiverBtn = document.getElementById("closeReceiverBtn");
  const openReceiverModalFromSettingsBtn = document.getElementById("openReceiverModalFromSettingsBtn");
  const receiverSettingStatusText = document.getElementById("receiverSettingStatusText");
  const headerReceiverBadge = document.getElementById("headerReceiverBadge");
  const payBtnLabel = document.getElementById("payBtnLabel");
  const subscriptionPlansGrid = document.getElementById("subscriptionPlansGrid");

  const SUBSCRIPTION_PLANS = {
    plan_3m: {
      id: "plan_3m",
      nameEn: "3-Month Pass",
      nameFr: "Pass 3 Mois",
      durationDays: 90,
      pricePi: 0.00005,
      btnKey: "planBtn3m",
      memo: "Radiora Access Pass - 3 Months (0.00005 Pi)"
    },
    plan_6m: {
      id: "plan_6m",
      nameEn: "6-Month Pass",
      nameFr: "Pass 6 Mois",
      durationDays: 180,
      pricePi: 0.000086,
      btnKey: "planBtn6m",
      memo: "Radiora Access Pass - 6 Months (0.000086 Pi)"
    },
    plan_1y: {
      id: "plan_1y",
      nameEn: "1-Year Pass",
      nameFr: "Pass 1 An",
      durationDays: 365,
      pricePi: 0.00015,
      btnKey: "planBtn1y",
      memo: "Radiora Access Pass - 1 Year (0.00015 Pi)"
    },
    plan_vip: {
      id: "plan_vip",
      nameEn: "Lifetime VIP Pass",
      nameFr: "Pass VIP à Vie",
      durationDays: 0,
      pricePi: 0.00050,
      btnKey: "planBtnVip",
      memo: "Radiora Access Pass - Lifetime VIP (0.00050 Pi)"
    }
  };

  function tStr(key, params) {
    const dict = TRANSLATIONS[state.lang] || TRANSLATIONS.en;
    let val = dict[key] !== undefined ? dict[key] : (TRANSLATIONS.en[key] || key);
    if (params && typeof val === "string") {
      Object.keys(params).forEach((k) => {
        val = val.replace(new RegExp(`\\{${k}\\}`, "g"), String(params[k]));
      });
    }
    return val;
  }

  // Badge officiel avec drapeau national (anti-photos génériques et safe SVG)
  function getFlagFallback(code) {
    const safeCode = encodeURIComponent(code || '📻');
    return `data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='16' fill='%23151a22' stroke='%23e6b84c' stroke-width='2'/%3E%3Ctext x='50%25' y='64%25' font-size='44' text-anchor='middle'%3E${safeCode}%3C/text%3E%3C/svg%3E`;
  }

  // Badge régional vectoriel de secours officiel (fallback universel garanti)
  function getRegionalFallbackBadge(st) {
    if (!st) return "assets/logos/algerie-radio-badge.svg";
    const cCode = (st.countrycode || "").toUpperCase();
    const c = (st.country || "").toLowerCase();
    const s = (st.state || "").toLowerCase();
    const city = (st.city || "").toLowerCase();
    const n = (st.name || "").toLowerCase();
    const code = st.code || "";

    if (code === "🇨🇦" || cCode === "CA" || c.includes("canada") || n.includes("canada") || city.includes("toronto") || city.includes("montreal")) return "assets/logos/canada-radio-badge.svg";
    if (s.includes("tennessee") || city.includes("nashville") || city.includes("chattanooga")) return "assets/logos/tennessee-radio-badge.svg";
    if (s.includes("louisiana") || s.includes("louisiane") || city.includes("new orleans")) return "assets/logos/louisiana-radio-badge.svg";
    if (s.includes("georgia") || s.includes("géorgie") || city.includes("atlanta")) return "assets/logos/georgia-radio-badge.svg";
    if (s.includes("pennsylvania") || s.includes("pennsylvanie") || city.includes("philadelphia") || city.includes("pittsburgh")) return "assets/logos/pennsylvania-radio-badge.svg";
    if (s.includes("massachusetts") || city.includes("boston")) return "assets/logos/massachusetts-radio-badge.svg";
    if (s.includes("colorado") || city.includes("denver") || city.includes("boulder")) return "assets/logos/colorado-radio-badge.svg";
    if (s.includes("minnesota") || city.includes("minneapolis") || city.includes("st. paul")) return "assets/logos/minnesota-radio-badge.svg";
    if (s.includes("nevada") || city.includes("las vegas")) return "assets/logos/nevada-radio-badge.svg";
    if (s.includes("columbia") || city.includes("washington")) return "assets/logos/dc-radio-badge.svg";
    if (s.includes("ohio") || city.includes("cleveland") || city.includes("columbus")) return "assets/logos/ohio-radio-badge.svg";
    if (code === "🇵🇹" || cCode === "PT" || c.includes("portugal") || n.includes("portugal") || city.includes("lisbon") || city.includes("porto")) return "assets/logos/portugal-radio-badge.svg";
    if (code === "🇳🇱" || cCode === "NL" || c.includes("netherlands") || c.includes("pays-bas") || city.includes("amsterdam") || city.includes("rotterdam")) return "assets/logos/pays-bas-radio-badge.svg";
    if (code === "🇨🇭" || cCode === "CH" || c.includes("switzerland") || c.includes("suisse") || city.includes("genev") || city.includes("zurich")) return "assets/logos/suisse-radio-badge.svg";
    if (code === "🇮🇪" || cCode === "IE" || c.includes("ireland") || c.includes("irlande") || city.includes("dublin")) return "assets/logos/irlande-radio-badge.svg";
    if (code === "🇵🇱" || cCode === "PL" || c.includes("poland") || c.includes("pologne") || city.includes("warsaw") || city.includes("krakow")) return "assets/logos/pologne-radio-badge.svg";
    if (code === "🇦🇹" || cCode === "AT" || c.includes("austria") || c.includes("autriche") || city.includes("vienna")) return "assets/logos/autriche-radio-badge.svg";
    if (code === "🇬🇧" || cCode === "GB" || cCode === "UK" || c.includes("kingdom") || c.includes("royaume-uni") || city.includes("london")) return "assets/logos/uk-radio-badge.svg";
    if (code === "🇮🇹" || cCode === "IT" || c.includes("italy") || c.includes("italie") || city.includes("rome") || city.includes("milan")) return "assets/logos/italie-radio-badge.svg";
    if (code === "🇪🇸" || cCode === "ES" || c.includes("spain") || c.includes("espagne") || city.includes("madrid") || city.includes("barcelon")) return "assets/logos/espagne-radio-badge.svg";
    if (code === "🇩🇪" || cCode === "DE" || c.includes("germany") || c.includes("allemagne") || city.includes("berlin") || city.includes("munich")) return "assets/logos/allemagne-radio-badge.svg";
    if (code === "🇻🇳" || cCode === "VN" || c.includes("vietnam") || c.includes("viet nam") || n.includes("vietnam") || city.includes("hanoi") || city.includes("saigon") || city.includes("ho chi minh")) return "assets/logos/vietnam-radio-badge.svg";
    if (code === "🇨🇳" || cCode === "CN" || c.includes("china") || c.includes("chine") || n.includes("china") || city.includes("beijing") || city.includes("shanghai") || city.includes("pekin")) return "assets/logos/china-radio-badge.svg";
    if (code === "🇮🇳" || cCode === "IN" || c.includes("india") || c.includes("inde") || n.includes("india") || city.includes("delhi") || city.includes("mumbai")) return "assets/logos/india-radio-badge.svg";
    if (s.includes("michigan") || n.includes("michigan")) return "assets/logos/michigan-radio-badge.svg";
    if (s.includes("texas") || n.includes("texas")) return "assets/logos/texas-radio-badge.svg";
    if (s.includes("hawaii") || s.includes("hawai") || n.includes("hawaii")) return "assets/logos/hawaii-radio-badge.svg";
    if (s.includes("florida") || s.includes("floride") || n.includes("florida")) return "assets/logos/florida-radio-badge.svg";
    if (city.includes("chicago") || n.includes("chicago")) return "assets/logos/chicago-radio-badge.svg";
    if (code === "🇳🇬" || cCode === "NG" || c.includes("nigeria") || n.includes("nigeria")) return "assets/logos/nigeria-radio-badge.svg";
    if (code === "🇨🇲" || cCode === "CM" || c.includes("cameroun") || c.includes("cameroon")) return "assets/logos/cameroon-radio-badge.svg";
    if (code === "🇸🇳" || cCode === "SN" || c.includes("senegal") || c.includes("sénégal")) return "assets/logos/senegal-radio-badge.svg";
    if (code === "🇧🇯" || cCode === "BJ" || c.includes("benin") || c.includes("bénin")) return "assets/logos/benin-radio-badge.svg";
    if (code === "🇨🇮" || cCode === "CI" || c.includes("cote d") || c.includes("côte d")) return "assets/logos/cote-divoire-radio-badge.svg";
    if (code === "🇬🇭" || cCode === "GH" || c.includes("ghana")) return "assets/logos/ghana-radio-badge.svg";
    if (code === "🇲🇱" || cCode === "ML" || c.includes("mali")) return "assets/logos/mali-radio-badge.svg";
    if (code === "🇳🇪" || cCode === "NE" || c === "niger" || c.includes("the niger")) return "assets/logos/niger-radio-badge.svg";
    if (code === "🇧🇫" || cCode === "BF" || c.includes("burkina")) return "assets/logos/burkina-faso-radio-badge.svg";
    if (code === "🇬🇳" || cCode === "GN" || (c.includes("guinee") && !c.includes("bissau") && !c.includes("equat"))) return "assets/logos/guinee-radio-badge.svg";
    if (code === "🇬🇼" || cCode === "GW" || c.includes("bissau")) return "assets/logos/guinee-bissau-radio-badge.svg";
    if (code === "🇬🇶" || cCode === "GQ" || c.includes("equat") || c.includes("équat")) return "assets/logos/guinee-equatoriale-badge.svg";
    if (code === "🇲🇦" || cCode === "MA" || c.includes("maroc") || c.includes("morocco")) return "assets/logos/maroc-radio-badge.svg";
    if (code === "🇹🇳" || cCode === "TN" || c.includes("tunis")) return "assets/logos/tunisie-radio-badge.svg";
    if (code === "🇩🇿" || cCode === "DZ" || c.includes("alg") || n.includes("alger") || n.includes("beur") || n.includes("maghreb")) return "assets/logos/algerie-radio-badge.svg";
    if (code === "🇿🇦" || cCode === "ZA" || c.includes("south africa") || c.includes("afrique du sud") || n.includes("jacaranda") || n.includes("kaya") || n.includes("metro fm") || n.includes("ukhozi") || n.includes("jozi") || n.includes("hot 102") || n.includes("amapiano") || n.includes("helderberg") || n.includes("bok radio")) return "assets/logos/south-africa-radio-badge.svg";
    if (code === "🇲🇼" || cCode === "MW" || c.includes("malawi") || n.includes("malawi") || city.includes("lilongwe") || city.includes("blantyre")) return "assets/logos/malawi-radio-badge.svg";
    if (code === "🇲🇷" || cCode === "MR" || c.includes("mauritani") || c.includes("mouritani") || n.includes("mauritani") || n.includes("mouritani") || city.includes("nouakchott") || city.includes("nouadhibou")) return "assets/logos/mauritanie-radio-badge.svg";
    if (code === "🇸🇱" || cCode === "SL" || c.includes("sierra leone") || c.includes("serra leone") || n.includes("sierra leone") || n.includes("serra leone") || city.includes("freetown")) return "assets/logos/sierra-leone-radio-badge.svg";

    return getFlagFallback(code);
  }

  // Résolution intelligente du logo : Logo direct local assets/, logos régionaux (Canada, etc.), Favicon Google 128px ou Badge SVG
  function resolveStationLogo(st) {
    const isSocialOrGenericLogo = (url) => {
      if (!url) return false;
      const u = url.toLowerCase();
      return u.includes("facebook.com") || u.includes("fb.com") || u.includes("fbcdn") ||
             u.includes("twitter.com") || u.includes("twimg.com") || u.includes("x.com") ||
             u.includes("instagram.com") || u.includes("youtube.com") || u.includes("ytimg") ||
             u.includes("tiktok.com") || u.includes("linkedin.com") ||
             u.includes("google.com/search") || u.includes("google.com") ||
             u.includes("webrad.io") ||
             u.includes("lwshosting.name") ||
             u.includes("radioking") || u.includes("torontocast") || u.includes("streamguys") ||
             u.includes("zeno.fm") || u.includes("zeno-fm");
    };

    if (st.logo && !st.logo.includes("Flag_of_") && !st.logo.includes("Globe_icon") && !isSocialOrGenericLogo(st.logo)) {
      return st.logo;
    }
    const nameLow = (st.name || "").toLowerCase();
    const isCanada = (st.code === "🇨🇦") || (st.country && st.country.toLowerCase().includes("canada"));

    if (isCanada || nameLow.includes("canada") || nameLow.includes("toronto") || nameLow.includes("montreal")) {
      if (nameLow.includes("reggae chill")) return "assets/logos/reggae-chill-cafe.svg";
      if (nameLow.includes("labgate")) return "assets/logos/labgate-radio.svg";
      if (nameLow.includes("100 greatest") || nameLow.includes("greatest of the 80")) return "assets/logos/100-greatest-80s.svg";
      if (nameLow.includes("nature radio") || nameLow.includes("rain")) return "assets/logos/nature-radio-rain.svg";
      if (nameLow.includes("ctv news") || nameLow.includes("ctv")) return "assets/logos/ctv-news-audio.svg";
      if (nameLow.includes("bluesflac")) return "assets/logos/radio-bluesflac.svg";
      if (nameLow.includes("vibrazioni") || nameLow.includes("rdmix")) return "assets/logos/vibrazioni-rock.svg";
      if (nameLow.includes("cbc radio") || nameLow.includes("cbc one") || nameLow.includes("cbc 1")) return "assets/logos/cbc-radio-one.png";
      if (nameLow.includes("radio-canada") || nameLow.includes("première") || nameLow.includes("premiere")) return "assets/logos/radio-canada-premiere.png";
      if (nameLow.includes("680 news") || nameLow.includes("citynews")) return "assets/logos/680-news-toronto.png";
      if (nameLow.includes("newstalk 1010") || nameLow.includes("cfrb")) return "assets/logos/newstalk-1010.png";
      if (nameLow.includes("chronix")) return "assets/logos/chronix-radio.png";
      if (nameLow.includes("calm radio")) return "assets/logos/calm-radio.png";
      if (nameLow.includes("ancient fm")) return "assets/logos/ancient-fm.png";
      if (isCanada) return "assets/logos/canada-radio-badge.svg";
    }

    const stState = (st.state || "").toLowerCase();
    const isMichigan = stState.includes("michigan") || nameLow.includes("michigan") || nameLow.includes("ann arbor") || nameLow.includes("east lansing") || nameLow.includes("detroit");
    if (isMichigan) {
      if (nameLow.includes("wuom") || nameLow.includes("michigan radio") || nameLow.includes("michigan public")) return "assets/logos/wuom-michigan-radio.png";
      if (nameLow.includes("wkar")) return "assets/logos/wkar-east-lansing.png";
      if (nameLow.includes("wemu")) return "assets/logos/wemu-89-1-michigan.svg";
      if (nameLow.includes("muskegon")) return "assets/logos/muskegon-channel-radio.svg";
      if (nameLow.includes("drumbase")) return "assets/logos/drumbase-radio.svg";
      return "assets/logos/michigan-radio-badge.svg";
    }

    const isTexas = stState.includes("texas") || nameLow.includes("texas") || nameLow.includes("houston") || nameLow.includes("austin") || nameLow.includes("dallas") || nameLow.includes("san antonio") || nameLow.includes("fort worth");
    if (isTexas) {
      if (nameLow.includes("houston public") || nameLow.includes("kuhf")) return "assets/logos/houston-public-media-88-7.png";
      if (nameLow.includes("kut ") || nameLow.includes("kut 90") || nameLow.includes("austin music")) return "assets/logos/kut-90-5-austin.png";
      if (nameLow.includes("kera")) return "assets/logos/kera-90-1-dallas.png";
      if (nameLow.includes("radio free texas")) return "assets/logos/radio-free-texas.png";
      if (nameLow.includes("kora")) return "assets/logos/kora-98-3-texas.png";
      if (nameLow.includes("rebel")) return "assets/logos/texas-rebel-radio.svg";
      if (nameLow.includes("koke")) return "assets/logos/koke-fm-austin.svg";
      return "assets/logos/texas-radio-badge.svg";
    }

    const isHawaii = stState.includes("hawaii") || stState.includes("hawai") || nameLow.includes("hawaii") || nameLow.includes("hawai") || nameLow.includes("honolulu") || nameLow.includes("maui") || nameLow.includes("oahu") || nameLow.includes("kauai");
    if (isHawaii) {
      if (nameLow.includes("hpr") || nameLow.includes("hawaii public")) return "assets/logos/hawaii-public-radio.svg";
      if (nameLow.includes("kumu")) return "assets/logos/94-7-kumu-honolulu.svg";
      if (nameLow.includes("mana")) return "assets/logos/mana-o-radio-maui.svg";
      if (nameLow.includes("ukulele")) return "assets/logos/ukulele-island-radio.svg";
      if (nameLow.includes("ktuh")) return "assets/logos/ktuh-honolulu.svg";
      return "assets/logos/hawaii-radio-badge.svg";
    }

    const isFlorida = stState.includes("florida") || stState.includes("floride") || nameLow.includes("florida") || nameLow.includes("floride") || nameLow.includes("miami") || nameLow.includes("orlando") || nameLow.includes("tampa") || nameLow.includes("jacksonville");
    if (isFlorida) {
      if (nameLow.includes("wlrn")) return "assets/logos/wlrn-91-3-miami.png";
      if (nameLow.includes("wjct")) return "assets/logos/wjct-jacksonville.png";
      if (nameLow.includes("motown")) return "assets/logos/radio-motown-miami.svg";
      if (nameLow.includes("disco planet")) return "assets/logos/the-disco-planet.svg";
      if (nameLow.includes("italo disco") || nameLow.includes("italodisco")) return "assets/logos/radio-italo-disco.svg";
      if (nameLow.includes("miami beach")) return "assets/logos/miami-beach-radio.svg";
      return "assets/logos/florida-radio-badge.svg";
    }

    const isChicago = nameLow.includes("chicago") || nameLow.includes("wbez") || nameLow.includes("wfmt") || (stState.includes("illinois") && nameLow.includes("chi"));
    if (isChicago) {
      if (nameLow.includes("wbez")) return "assets/logos/wbez-91-5-chicago.png";
      if (nameLow.includes("wfmt")) return "assets/logos/wfmt-98-7-chicago.png";
      if (nameLow.includes("wls") || nameLow.includes("94.7")) return "assets/logos/wls-94-7-chicago.svg";
      if (nameLow.includes("house")) return "assets/logos/chicago-house-radio.svg";
      if (nameLow.includes("wnua") || nameLow.includes("smooth jazz")) return "assets/logos/smooth-jazz-wnua-chicago.svg";
      return "assets/logos/chicago-radio-badge.svg";
    }

    // 1.g Nouveaux États Iconiques des États-Unis 🇺🇸 (v5.25)
    const isTennessee = stState.includes("tennessee") || nameLow.includes("nashville") || nameLow.includes("chattanooga") || nameLow.includes("memphis");
    if (isTennessee) {
      if (nameLow.includes("lightning") || nameLow.includes("wrlt") || nameLow.includes("100.1")) return "assets/logos/wrlt-lightning-100-nashville.svg";
      if (nameLow.includes("roots") || nameLow.includes("wmot") || nameLow.includes("89.5")) return "assets/logos/wmot-roots-radio-nashville.svg";
      if (nameLow.includes("classical 90") || nameLow.includes("wsmc") || nameLow.includes("90.5")) return "assets/logos/wsmc-classical-chattanooga.svg";
    }

    const isLouisiana = stState.includes("louisiana") || stState.includes("louisiane") || nameLow.includes("new orleans") || nameLow.includes("la nouvelle-orléans");
    if (isLouisiana) {
      if (nameLow.includes("wwoz") || nameLow.includes("90.7")) return "assets/logos/wwoz-90-7-neworleans.svg";
      if (nameLow.includes("wtul") || nameLow.includes("91.5")) return "assets/logos/wtul-91-5-neworleans.svg";
    }

    const isGeorgia = stState.includes("georgia") || stState.includes("géorgie") || nameLow.includes("atlanta") || nameLow.includes("savannah");
    if (isGeorgia) {
      if (nameLow.includes("wclk") || nameLow.includes("91.9")) return "assets/logos/wclk-91-9-atlanta.svg";
      if (nameLow.includes("gpb") || nameLow.includes("88.5")) return "assets/logos/gpb-88-5-atlanta.svg";
    }

    const isPennsylvania = stState.includes("pennsylvania") || stState.includes("pennsylvanie") || nameLow.includes("philadelphia") || nameLow.includes("pittsburgh") || nameLow.includes("philly");
    if (isPennsylvania) {
      if (nameLow.includes("wxpn") || nameLow.includes("88.5")) return "assets/logos/wxpn-88-5-philadelphia.svg";
      if (nameLow.includes("wrti") || nameLow.includes("90.1")) return "assets/logos/wrti-90-1-jazz-philly.svg";
    }

    const isMassachusetts = stState.includes("massachusetts") || nameLow.includes("boston") || nameLow.includes("cambridge");
    if (isMassachusetts) {
      if (nameLow.includes("wbur") || nameLow.includes("90.9")) return "assets/logos/wbur-90-9-boston.svg";
      if (nameLow.includes("wgbh") || nameLow.includes("gbh") || nameLow.includes("89.7")) return "assets/logos/wgbh-89-7-boston.svg";
    }

    const isColorado = stState.includes("colorado") || nameLow.includes("denver") || nameLow.includes("boulder") || nameLow.includes("colorado");
    if (isColorado) {
      if (nameLow.includes("kuvo") || nameLow.includes("89.3")) return "assets/logos/kuvo-89-3-denver.svg";
      if (nameLow.includes("kgnu") || nameLow.includes("88.5")) return "assets/logos/kgnu-88-5-boulder-denver.svg";
    }

    const isMinnesota = stState.includes("minnesota") || nameLow.includes("minneapolis") || nameLow.includes("st. paul") || nameLow.includes("saint paul");
    if (isMinnesota) {
      if (nameLow.includes("kcmp") || nameLow.includes("the current")) return "assets/logos/the-current-kcmp-minneapolis.svg";
    }

    const isNevada = stState.includes("nevada") || nameLow.includes("las vegas") || nameLow.includes("reno");
    if (isNevada) {
      if (nameLow.includes("kunv") || nameLow.includes("91.5")) return "assets/logos/kunv-91-5-lasvegas.svg";
    }

    const isDC = stState.includes("columbia") || nameLow.includes("washington") || nameLow.includes("dc") || nameLow.includes("d.c.");
    if (isDC) {
      if (nameLow.includes("wamu") || nameLow.includes("88.5")) return "assets/logos/wamu-88-5-dc.svg";
    }

    const isOhio = stState.includes("ohio") || nameLow.includes("cleveland") || nameLow.includes("columbus") || nameLow.includes("cincinnati");
    if (isOhio) {
      if (nameLow.includes("wclv") || nameLow.includes("90.3")) return "assets/logos/wclv-90-3-cleveland.svg";
      if (nameLow.includes("wjcu") || nameLow.includes("88.7")) return "assets/logos/wjcu-88-7-cleveland.svg";
    }

    // 1.f-3 Hubs Pionniers Majeurs d'Europe 🇪🇺 (v5.26)
    const isPortugal = (cCode === "PT") || (st.code === "🇵🇹") || (st.country || "").toLowerCase().includes("portugal") || nameLow.includes("portugal") || nameLow.includes("lisboa") || nameLow.includes("lisbonne") || nameLow.includes("porto");
    if (isPortugal) {
      if (nameLow.includes("antena 1") || nameLow.includes("antena1")) return "assets/logos/antena1-portugal.svg";
      if (nameLow.includes("antena 3") || nameLow.includes("antena3")) return "assets/logos/antena3-portugal.svg";
    }

    const isPaysBas = (cCode === "NL") || (st.code === "🇳🇱") || (st.country || "").toLowerCase().includes("netherlands") || (st.country || "").toLowerCase().includes("pays-bas") || (st.country || "").toLowerCase().includes("pays bas") || nameLow.includes("amsterdam") || nameLow.includes("rotterdam");
    if (isPaysBas) {
      if (nameLow.includes("npo radio 1") || (nameLow.includes("npo") && nameLow.includes("radio 1"))) return "assets/logos/npo-radio1-nl.svg";
      if (nameLow.includes("npo 3fm") || nameLow.includes("3fm")) return "assets/logos/npo-3fm-nl.svg";
    }

    const isSuisse = (cCode === "CH") || (st.code === "🇨🇭") || (st.country || "").toLowerCase().includes("switzerland") || (st.country || "").toLowerCase().includes("suisse") || nameLow.includes("geneve") || nameLow.includes("genève") || nameLow.includes("lausanne") || nameLow.includes("zurich");
    if (isSuisse) {
      if (nameLow.includes("première") || nameLow.includes("premiere") || nameLow.includes("rts la 1ère") || nameLow.includes("rts la premiere")) return "assets/logos/rts-la-premiere-suisse.svg";
      if (nameLow.includes("srf 3") || nameLow.includes("srf3")) return "assets/logos/srf3-suisse.svg";
    }

    const isIrlande = (cCode === "IE") || (st.code === "🇮🇪") || (st.country || "").toLowerCase().includes("ireland") || (st.country || "").toLowerCase().includes("irlande") || nameLow.includes("dublin");
    if (isIrlande) {
      if (nameLow.includes("rté radio 1") || nameLow.includes("rte radio 1")) return "assets/logos/rte-radio1-ireland.svg";
      if (nameLow.includes("newstalk")) return "assets/logos/newstalk-ireland.svg";
    }

    const isPologne = (cCode === "PL") || (st.code === "🇵🇱") || (st.country || "").toLowerCase().includes("poland") || (st.country || "").toLowerCase().includes("pologne") || nameLow.includes("warsaw") || nameLow.includes("varsovie") || nameLow.includes("krakow");
    if (isPologne) {
      if (nameLow.includes("rmf fm") || nameLow.includes("rmf")) return "assets/logos/rmf-fm-pologne.svg";
      if (nameLow.includes("radio zet") || nameLow.includes("zet")) return "assets/logos/radio-zet-pologne.svg";
    }

    const isAutriche = (cCode === "AT") || (st.code === "🇦🇹") || (st.country || "").toLowerCase().includes("austria") || (st.country || "").toLowerCase().includes("autriche") || nameLow.includes("vienna") || nameLow.includes("vienne");
    if (isAutriche) {
      if (nameLow.includes("oe3") || nameLow.includes("ö3") || nameLow.includes("hitradio")) return "assets/logos/hitradio-oe3-austria.svg";
      if (nameLow.includes("fm4")) return "assets/logos/fm4-austria.svg";
    }

    const isUK = (cCode === "GB") || (cCode === "UK") || (st.code === "🇬🇧") || (st.country || "").toLowerCase().includes("united kingdom") || (st.country || "").toLowerCase().includes("royaume-uni") || nameLow.includes("london") || nameLow.includes("londres");
    if (isUK) {
      if (nameLow.includes("lbc") && !nameLow.includes("news")) return "assets/logos/lbc-london.svg";
      if (nameLow.includes("classic fm") && (isUK || nameLow.includes("uk") || nameLow.includes("london"))) return "assets/logos/classic-fm-uk.svg";
    }

    const isItalie = (cCode === "IT") || (st.code === "🇮🇹") || (st.country || "").toLowerCase().includes("italy") || (st.country || "").toLowerCase().includes("italie") || nameLow.includes("roma") || nameLow.includes("rome") || nameLow.includes("milan") || nameLow.includes("milano");
    if (isItalie) {
      if (nameLow.includes("105") || nameLow.includes("radio 105")) return "assets/logos/radio-105-italie.svg";
    }

    const isEspagne = (cCode === "ES") || (st.code === "🇪🇸") || (st.country || "").toLowerCase().includes("spain") || (st.country || "").toLowerCase().includes("espagne") || nameLow.includes("madrid") || nameLow.includes("barcelona");

    const isAllemagne = (cCode === "DE") || (st.code === "🇩🇪") || (st.country || "").toLowerCase().includes("germany") || (st.country || "").toLowerCase().includes("allemagne") || nameLow.includes("berlin") || nameLow.includes("munich");

    // 1.vn Logos officiels Vietnam 🇻🇳 (v5.27)
    const isVietnam = (cCode === "VN") || (st.code === "🇻🇳") || (st.country || "").toLowerCase().includes("vietnam") || (st.country || "").toLowerCase().includes("viet nam") || (st.country || "").toLowerCase().includes("viêt nam") || nameLow.includes("vietnam") || nameLow.includes("tiếng việt") || nameLow.includes("tieng viet") || nameLow.includes("hà nội") || nameLow.includes("hanoi") || nameLow.includes("sài gòn") || nameLow.includes("saigon") || nameLow.includes("hồ chí minh") || nameLow.includes("ho chi minh") || nameLow.includes("vov");
    if (isVietnam) {
      if (nameLow.includes("vov1") || (nameLow.includes("vov 1") || (nameLow.includes("vov") && nameLow.includes("thời sự")))) return "assets/logos/vov1-vietnam.svg";
      if (nameLow.includes("vov2") || (nameLow.includes("vov 2") || (nameLow.includes("vov") && nameLow.includes("văn hóa")))) return "assets/logos/vov2-vietnam.svg";
      if (nameLow.includes("vov3") || (nameLow.includes("vov 3") || (nameLow.includes("vov") && nameLow.includes("âm nhạc")))) return "assets/logos/vov3-vietnam.svg";
      if (nameLow.includes("vov5") || nameLow.includes("vov 5") || nameLow.includes("vov world")) return "assets/logos/vov5-vietnam.svg";
      if (nameLow.includes("giao thông") || nameLow.includes("giao thong") || nameLow.includes("gt")) {
        if (nameLow.includes("hcm") || nameLow.includes("hồ chí minh") || nameLow.includes("saigon") || nameLow.includes("sài gòn")) return "assets/logos/vov-giao-thong-hcm.svg";
        return "assets/logos/vov-giao-thong-hanoi.svg";
      }
      if (nameLow.includes("rfi") && (nameLow.includes("viet") || nameLow.includes("việt"))) return "assets/logos/rfi-tieng-viet.svg";
      if (nameLow.includes("community") || nameLow.includes("hcr")) return "assets/logos/hanoi-community-radio.svg";
    }

    // 1.cn Logos officiels Chine 🇨🇳 (v5.28)
    const isChine = (cCode === "CN") || (st.code === "🇨🇳") || (st.country || "").toLowerCase().includes("china") || (st.country || "").toLowerCase().includes("chine") || nameLow.includes("china") || nameLow.includes("chine") || nameLow.includes("beijing") || nameLow.includes("shanghai") || nameLow.includes("pekin") || nameLow.includes("pékin") || nameLow.includes("cnr") || nameLow.includes("cctv") || nameLow.includes("cri");
    if (isChine) {
      if (nameLow.includes("cnr 1") || nameLow.includes("cnr-1") || nameLow.includes("中国之声") || nameLow.includes("voice of china")) return "assets/logos/cnr1-voice-of-china.svg";
      if (nameLow.includes("cnr 2") || nameLow.includes("cnr-2") || nameLow.includes("经济之声") || nameLow.includes("economy")) return "assets/logos/cnr2-economy-radio.svg";
      if (nameLow.includes("cnr 3") || nameLow.includes("cnr-3") || nameLow.includes("音乐之声") || nameLow.includes("musicradio")) return "assets/logos/cnr3-music-radio.svg";
      if (nameLow.includes("cnr 4") || nameLow.includes("cnr-4") || nameLow.includes("经典音乐") || nameLow.includes("classic")) return "assets/logos/cnr4-classic-music.svg";
      if (nameLow.includes("cnr 5") || nameLow.includes("cnr-5") || nameLow.includes("中华之声") || nameLow.includes("cross-strait")) return "assets/logos/cnr5-cross-strait.svg";
      if (nameLow.includes("cnr 9") || nameLow.includes("cnr-9") || nameLow.includes("文艺之声") || nameLow.includes("literature")) return "assets/logos/cnr9-literature-radio.svg";
      if (nameLow.includes("cnr 15") || nameLow.includes("cnr-15") || nameLow.includes("交通广播") || nameLow.includes("traffic")) return "assets/logos/cnr15-traffic-radio.svg";
      if (nameLow.includes("cri") || nameLow.includes("环球资讯") || nameLow.includes("global news")) return "assets/logos/cri-global-news.svg";
    }

    // 1.in Logos officiels Inde 🇮🇳 (v5.29)
    const isIndia = (cCode === "IN") || (st.code === "🇮🇳") || (st.country || "").toLowerCase().includes("india") || (st.country || "").toLowerCase().includes("inde") || nameLow.includes("india") || nameLow.includes("inde") || nameLow.includes("delhi") || nameLow.includes("mumbai") || nameLow.includes("bombay") || nameLow.includes("bollywood") || nameLow.includes("akashvani") || nameLow.includes("vividh") || nameLow.includes("mirchi");
    if (isIndia) {
      if (nameLow.includes("vividh") || nameLow.includes("bharti") || nameLow.includes("bharati")) return "assets/logos/air-vividh-bharati.svg";
      if (nameLow.includes("news 24") || (nameLow.includes("air") && nameLow.includes("news"))) return "assets/logos/air-news-247.svg";
      if (nameLow.includes("gold")) return "assets/logos/air-fm-gold.svg";
      if (nameLow.includes("rainbow")) {
        if (nameLow.includes("mumbai") || nameLow.includes("bombay")) return "assets/logos/air-fm-rainbow-mumbai.svg";
        return "assets/logos/air-fm-rainbow.svg";
      }
      if (nameLow.includes("mirchi") && (nameLow.includes("love") || nameLow.includes("romantic"))) return "assets/logos/radio-mirchi-love.svg";
      if (nameLow.includes("mirchi")) return "assets/logos/radio-mirchi-top20.svg";
      if (nameLow.includes("raagam") || nameLow.includes("ragam") || nameLow.includes("carnatic")) return "assets/logos/air-raagam-classical.svg";
    }

    const isNigeria = (st.code === "🇳🇬") || (st.country && (st.country.toLowerCase().includes("nigeria") || st.country.toLowerCase().includes("nigéria"))) || stState.includes("lagos") || stState.includes("ogun") || stState.includes("oyo") || stState.includes("enugu") || stState.includes("rivers") || stState.includes("abia") || stState.includes("abuja") || nameLow.includes("nigeria") || nameLow.includes("lagos") || nameLow.includes("abuja") || nameLow.includes("ibadan") || nameLow.includes("enugu") || nameLow.includes("abeokuta");
    if (isNigeria) {
      if (nameLow.includes("rfi") && (nameLow.includes("haoussa") || nameLow.includes("hausa"))) return "assets/logos/rfi-haoussa.svg";
      if (nameLow.includes("urban") && (nameLow.includes("enugu") || nameLow.includes("94.5"))) return "assets/logos/urban-radio-enugu.svg";
      if (nameLow.includes("radio east")) return "assets/logos/radio-east-nigeria.svg";
      if (nameLow.includes("inform me")) return "assets/logos/inform-me-radio.svg";
      if (nameLow.includes("lagosjump") || nameLow.includes("lagos jump")) return "assets/logos/lagosjump-radio.svg";
      if (nameLow.includes("crest")) return "assets/logos/crest-fm-ibadan.svg";
      if (nameLow.includes("yes fm") || nameLow.includes("yes 101.7")) return "assets/logos/yes-fm-ibadan.svg";
      if (nameLow.includes("gospotainment")) return "assets/logos/gospotainment-radio.svg";
      if (nameLow.includes("nagari")) return "assets/logos/nagari-radio.svg";
      if (nameLow.includes("radiotiwa") || nameLow.includes("radio tiwa")) return "assets/logos/radiotiwa-nigeria.svg";
      if (nameLow.includes("hod radio") || nameLow.includes("hod")) return "assets/logos/hod-radio-nigeria.svg";
      if (nameLow.includes("splash")) return "assets/logos/splash-fm-nigeria.svg";
      if (nameLow.includes("max fm") || nameLow.includes("102.3")) return "assets/logos/max-fm-lagos.svg";
      if (nameLow.includes("the beat") || nameLow.includes("beat fm") || nameLow.includes("99.9")) return "assets/logos/beat-fm-lagos.svg";
      if (nameLow.includes("classic fm") || nameLow.includes("97.3")) return "assets/logos/classic-fm-lagos.svg";
      if (nameLow.includes("fresh fm") || nameLow.includes("105.9")) return "assets/logos/fresh-fm-ibadan.svg";
      if (nameLow.includes("soundcity")) return "assets/logos/soundcity-fm-lagos.svg";
      if (nameLow.includes("raypower") || nameLow.includes("100.5")) return "assets/logos/raypower-fm-nigeria.svg";
      if (nameLow.includes("metro fm") || nameLow.includes("97.7")) return "assets/logos/metro-fm-lagos.svg";
      if (nameLow.includes("bond fm") || nameLow.includes("92.9")) return "assets/logos/bond-fm-lagos.svg";
      if (nameLow.includes("diamond fm") || nameLow.includes("101.1")) return "assets/logos/diamond-fm-ibadan.svg";
      if (nameLow.includes("cool fm") || nameLow.includes("96.9")) return "assets/logos/cool-fm-lagos.png";
      if (nameLow.includes("wazobia")) return "assets/logos/wazobia-fm-lagos.png";
      if (nameLow.includes("nigeria info") || nameLow.includes("99.3")) return "assets/logos/nigeria-info-lagos.png";
      if (nameLow.includes("rhythm") || nameLow.includes("93.7")) return "assets/logos/rhythm-fm-lagos.png";
      if (nameLow.includes("brila") || nameLow.includes("88.9")) return "assets/logos/brila-fm-lagos.png";
      if (nameLow.includes("vybz") || nameLow.includes("94.5")) return "assets/logos/vybz-fm-lagos.png";
      if (nameLow.includes("eagle 7") || nameLow.includes("103.7")) return "assets/logos/eagle-7-fm-abeokuta.png";
      if (nameLow.includes("ogbc") || nameLow.includes("90.5")) return "assets/logos/ogbc-fm-abeokuta.png";
      if (nameLow.includes("tatafo")) return "assets/logos/tatafo-radio-ogun.jpg";
      if (nameLow.includes("agidigbo") || nameLow.includes("88.7")) return "assets/logos/agidigbo-fm-ibadan.png";
      if (nameLow.includes("1radio") || nameLow.includes("ikwerre")) return "assets/logos/1radio-ikwerre-rivers.svg";
      if (nameLow.includes("bourdex") || nameLow.includes("abiriba")) return "assets/logos/bourdex-fm-abia.svg";
      if (nameLow.includes("kcity")) return "assets/logos/kcity-radio-abuja.svg";
      return "assets/logos/nigeria-radio-badge.svg";
    }

    const isCameroon = (st.code === "🇨🇲") || (st.country && (st.country.toLowerCase().includes("cameroun") || st.country.toLowerCase().includes("cameroon"))) || stState.includes("yaoundé") || stState.includes("yaounde") || stState.includes("douala") || stState.includes("bamenda") || stState.includes("buea") || stState.includes("limbe") || stState.includes("ebolowa") || nameLow.includes("cameroun") || nameLow.includes("cameroon") || nameLow.includes("yaounde") || nameLow.includes("douala") || nameLow.includes("crtv") || nameLow.includes("237");
    if (isCameroon) {
      if (nameLow.includes("crtv") || nameLow.includes("poste national")) return "assets/logos/crtv-poste-national.svg";
      if (nameLow.includes("jambo")) return "assets/logos/jambo-fm-douala.svg";
      if (nameLow.includes("237") || nameLow.includes("onair")) return "assets/logos/237onair-yaounde.svg";
      if (nameLow.includes("camerhits") || nameLow.includes("camer hits")) return "assets/logos/camerhits-radio.svg";
      if (nameLow.includes("bonne nouvelle")) return "assets/logos/radio-bonne-nouvelle.svg";
      if (nameLow.includes("rush fm") || nameLow.includes("104.5") || nameLow.includes("bamenda")) return "assets/logos/rush-fm-bamenda.svg";
      if (nameLow.includes("mmuock")) return "assets/logos/mmuock-community-radio.svg";
      if (nameLow.includes("eternity") || nameLow.includes("limbe")) return "assets/logos/eternity-gospel-radio.svg";
      if (nameLow.includes("voice of the cross") || nameLow.includes("rvc")) return "assets/logos/radio-voice-of-the-cross.svg";
      if (nameLow.includes("glory fm") || nameLow.includes("ebolowa")) return "assets/logos/glory-fm-cameroon.svg";
      if (nameLow.includes("protestant voice")) return "assets/logos/protestant-voice-radio.svg";
      if (nameLow.includes("god's love") || nameLow.includes("gl radio") || nameLow.includes("gospel jamburee") || nameLow.includes("koumé") || nameLow.includes("koume")) return "assets/logos/gl-radio-cameroon.svg";
      if (nameLow.includes("go music")) return "assets/logos/go-music-media.svg";
      if (nameLow.includes("for you")) return "assets/logos/for-you-radio-douala.svg";
      if (nameLow.includes("jesus vient") || nameLow.includes("jésus vient")) return "assets/logos/radio-jesus-vient.svg";
      if (nameLow.includes("ict university") || nameLow.includes("ictu")) return "assets/logos/ictu-radio-yaounde.svg";
      if (nameLow.includes("radio maria")) return "assets/logos/radio-maria-cameroun.png";
      return "assets/logos/cameroon-radio-badge.svg";
    }

    const isSenegal = ((st.code === "🇸🇳") || (st.country && (st.country.toLowerCase().includes("sénégal") || st.country.toLowerCase().includes("senegal"))) || stState.includes("dakar") || stState.includes("thiès") || stState.includes("thies") || stState.includes("kaolack") || stState.includes("ziguinchor") || stState.includes("saint-louis") || stState.includes("matam") || nameLow.includes("sénégal") || nameLow.includes("senegal") || nameLow.includes("dakar") || nameLow.includes("ziguinchor") || nameLow.includes("kaolack") || (nameLow.includes("touba") && !nameLow.includes("madjoura"))) && (st.code !== "🇲🇱") && !(st.country && st.country.toLowerCase().includes("mali"));
    if (isSenegal) {
      if (nameLow.includes("h24")) return "assets/logos/h24-senegal.svg";
      if (nameLow.includes("rfm") || nameLow.includes("futurs medias") || nameLow.includes("futurs médias") || nameLow.includes("94.0")) return "assets/logos/rfm-senegal.svg";
      if (nameLow.includes("zik fm") || nameLow.includes("d-media") || nameLow.includes("89.7")) return "assets/logos/zik-fm-senegal.svg";
      if (nameLow.includes("lamp fall") || nameLow.includes("lampfall") || (nameLow.includes("touba") && !nameLow.includes("madjoura"))) return "assets/logos/lamp-fall-fm.svg";
      if (nameLow.includes("walf") || nameLow.includes("walfadjri") || nameLow.includes("99.0")) return "assets/logos/walf-fm-senegal.svg";
      if (nameLow.includes("rts") || nameLow.includes("rsi") || (nameLow.includes("radio sénégal") && !nameLow.includes("h24"))) return "assets/logos/rts-radio-senegal.svg";
      if (nameLow.includes("sud fm") || nameLow.includes("sen radio")) return "assets/logos/sud-fm-senegal.svg";
      if (nameLow.includes("al fayda") || nameLow.includes("alfayda") || nameLow.includes("kaolack")) return "assets/logos/radio-al-fayda-kaolack.svg";
      if (nameLow.includes("thiossane")) return "assets/logos/radio-thiossane-dakar.svg";
      if (nameLow.includes("zig fm") || nameLow.includes("ziguinchor") || nameLow.includes("kolda")) return "assets/logos/zig-fm-ziguinchor.svg";
      if (nameLow.includes("rewmi") || nameLow.includes("97.5")) return "assets/logos/rewmi-fm-dakar.svg";
      if (nameLow.includes("fulbe") || nameLow.includes("102.6")) return "assets/logos/radio-fulbe-dakar.svg";
      if (nameLow.includes("timtimol") || nameLow.includes("91.9") || nameLow.includes("ourossogui")) return "assets/logos/timtimol-fm-ourossogui.svg";
      if (nameLow.includes("bamtaare") || nameLow.includes("103.4") || nameLow.includes("dodel")) return "assets/logos/bamtaare-fm-dodel.svg";
      if (nameLow.includes("manoore") || nameLow.includes("manooré") || nameLow.includes("89.4")) return "assets/logos/manoore-fm-dakar.svg";
      if (nameLow.includes("dakar musique")) return "assets/logos/dakar-musique.svg";
      if (nameLow.includes("vibe") || nameLow.includes("102.3")) return "assets/logos/vibe-radio-dakar.svg";
      if (nameLow.includes("iradio") || nameLow.includes("e-media") || nameLow.includes("90.3")) return "assets/logos/iradio-senegal.svg";
      return "assets/logos/senegal-radio-badge.svg";
    }

    const isBenin = (st.code === "🇧🇯") || (st.country && (st.country.toLowerCase().includes("bénin") || st.country.toLowerCase().includes("benin"))) || stState.includes("cotonou") || stState.includes("parakou") || stState.includes("littoral") || stState.includes("borgou") || stState.includes("ouémé") || stState.includes("oueme") || stState.includes("porto-novo") || nameLow.includes("bénin") || nameLow.includes("benin") || nameLow.includes("cotonou") || nameLow.includes("parakou") || nameLow.includes("ortb");
    if (isBenin) {
      if (nameLow.includes("cotonou") || nameLow.includes("94.3")) return "assets/logos/radio-cotonou-94-3.svg";
      if (nameLow.includes("parakou") || nameLow.includes("91.4")) return "assets/logos/ortb-radio-parakou.svg";
      if (nameLow.includes("ortb") || nameLow.includes("radio bénin") || nameLow.includes("radio benin") || nameLow.includes("98.2")) return "assets/logos/ortb-radio-benin.svg";
      if (nameLow.includes("tokpa") || nameLow.includes("104.3")) return "assets/logos/radio-tokpa.svg";
      if (nameLow.includes("capp") || nameLow.includes("99.6")) return "assets/logos/capp-fm.svg";
      if (nameLow.includes("immacul") || nameLow.includes("94.0")) return "assets/logos/radio-immaculee-conception.svg";
      if (nameLow.includes("soleil") || nameLow.includes("89.0")) return "assets/logos/soleil-fm-benin.svg";
      if (nameLow.includes("deeman") || nameLow.includes("90.2")) return "assets/logos/deeman-fm-parakou.svg";
      if (nameLow.includes("frisson")) return "assets/logos/frisson-radio-benin.svg";
      if (nameLow.includes("bip") || nameLow.includes("106.0")) return "assets/logos/bip-radio-cotonou.svg";
      if (nameLow.includes("alleluia") || nameLow.includes("alléluia") || nameLow.includes("96.5")) return "assets/logos/alleluia-fm-porto-novo.svg";
      return "assets/logos/benin-radio-badge.svg";
    }

    const isCoteIvoire = (st.code === "🇨🇮") || (st.country && (st.country.toLowerCase().includes("ivoire") || st.country.toLowerCase().includes("ivory"))) || stState.includes("abidjan") || stState.includes("yamoussoukro") || stState.includes("bouaké") || stState.includes("bouake") || stState.includes("daloa") || stState.includes("san-pedro") || stState.includes("korhogo") || stState.includes("lagunes") || nameLow.includes("ivoire") || nameLow.includes("ivory") || nameLow.includes("abidjan") || nameLow.includes("yamoussoukro") || nameLow.includes("bouake") || nameLow.includes("sikensi");
    if (isCoteIvoire) {
      if (nameLow.includes("fréquence 2") || nameLow.includes("frequence 2") || (nameLow.includes("rti") && nameLow.includes("2"))) return "assets/logos/rti-frequence-2.svg";
      if (nameLow.includes("radio côte d'ivoire") || nameLow.includes("radio cote d'ivoire") || (nameLow.includes("rti") && !nameLow.includes("2"))) return "assets/logos/radio-cote-divoire.svg";
      if (nameLow.includes("jam")) return "assets/logos/radio-jam-abidjan.svg";
      if (nameLow.includes("alpha blondy") || nameLow.includes("blondy")) return "assets/logos/alpha-blondy-fm.svg";
      if (nameLow.includes("trace")) return "assets/logos/trace-fm-ci.svg";
      if (nameLow.includes("espoir")) return "assets/logos/radio-espoir-ci.svg";
      if (nameLow.includes("rfi") || nameLow.includes("france internationale")) return "assets/logos/rfi-afrique-abidjan.svg";
      if (nameLow.includes("africa radio")) return "assets/logos/africa-radio-abidjan.svg";
      if (nameLow.includes("hit radio")) return "assets/logos/hit-radio-ci.svg";
      if (nameLow.includes("life radio") || nameLow.includes("life")) return "assets/logos/life-radio-ci.svg";
      if (nameLow.includes("rvm") || nameLow.includes("moronou") || nameLow.includes("sikensi")) return "assets/logos/rvm-radio-ci.svg";
      if (nameLow.includes("paix")) return "assets/logos/radio-de-la-paix-ci.svg";
      if (nameLow.includes("catholique") || nameLow.includes("rnc") || nameLow.includes("évangile") || nameLow.includes("evangile")) return "assets/logos/rnc-radio-ci.svg";
      if (nameLow.includes("bayane") || nameLow.includes("al bayane")) return "assets/logos/radio-al-bayane-ci.svg";
      if (nameLow.includes("nostalgie")) return "assets/logos/nostalgie-ci.svg";
      if (nameLow.includes("skyrock")) return "assets/logos/skyrock-abidjan.svg";
      if (nameLow.includes("daloa")) return "assets/logos/radio-daloa-fm.svg";
      if (nameLow.includes("gbêkê") || nameLow.includes("gbeke")) return "assets/logos/gbeke-fm-bouake.svg";
      if (nameLow.includes("guémon") || nameLow.includes("guemon")) return "assets/logos/guemon-fm.svg";
      if (nameLow.includes("attécoubé") || nameLow.includes("attecoube")) return "assets/logos/attecoube-fm.svg";
      if (nameLow.includes("fer fm") || nameLow.includes("fer")) return "assets/logos/fer-fm-ci.svg";
      return "assets/logos/cote-divoire-radio-badge.svg";
    }

    const isGhana = (st.code === "🇬🇭") || (st.country && st.country.toLowerCase().includes("ghana")) || stState.includes("accra") || stState.includes("kumasi") || stState.includes("ashanti") || stState.includes("tema") || stState.includes("tamale") || stState.includes("takoradi") || stState.includes("cape coast") || nameLow.includes("ghana") || nameLow.includes("accra") || nameLow.includes("kumasi");
    if (isGhana) {
      if (nameLow.includes("joy fm") || nameLow.includes("joy 99.7") || (nameLow.includes("joy") && !nameLow.includes("enjoy"))) return "assets/logos/joy-fm-ghana.svg";
      if (nameLow.includes("citi") || nameLow.includes("97.3")) return "assets/logos/citi-fm-ghana.svg";
      if (nameLow.includes("peace fm") || nameLow.includes("peace 104.3") || nameLow.includes("peacefm")) return "assets/logos/peace-fm-ghana.svg";
      if (nameLow.includes("adom") || nameLow.includes("106.3")) return "assets/logos/adom-fm-ghana.svg";
      if (nameLow.includes("yfm") || nameLow.includes("y fm") || nameLow.includes("107.9")) return "assets/logos/yfm-ghana.svg";
      if (nameLow.includes("asempa") || nameLow.includes("94.7")) return "assets/logos/asempa-fm-ghana.svg";
      if (nameLow.includes("oman") || nameLow.includes("107.1")) return "assets/logos/oman-fm-ghana.svg";
      if (nameLow.includes("angel") || nameLow.includes("102.9")) return "assets/logos/angel-fm-ghana.svg";
      if (nameLow.includes("happy") || nameLow.includes("98.9")) return "assets/logos/happy-fm-ghana.svg";
      if (nameLow.includes("sunny") || nameLow.includes("88.7")) return "assets/logos/sunny-fm-ghana.svg";
      if (nameLow.includes("okay") || nameLow.includes("101.7")) return "assets/logos/okay-fm-ghana.svg";
      if (nameLow.includes("asaase") || nameLow.includes("99.5")) return "assets/logos/asaase-radio-ghana.svg";
      if (nameLow.includes("starr") || nameLow.includes("103.5")) return "assets/logos/starr-fm-ghana.svg";
      if (nameLow.includes("class fm") || nameLow.includes("class 91.3") || nameLow.includes("classfm")) return "assets/logos/class-fm-ghana.svg";
      if (nameLow.includes("ghana waves") || nameLow.includes("ghanawaves")) return "assets/logos/ghana-waves-radio.svg";
      if (nameLow.includes("agoo") || nameLow.includes("96.9")) return "assets/logos/agoo-fm-ghana.svg";
      if (nameLow.includes("ahotor") || nameLow.includes("92.3")) return "assets/logos/ahotor-fm-ghana.svg";
      if (nameLow.includes("atinka") || nameLow.includes("104.7")) return "assets/logos/atinka-fm-ghana.svg";
      return "assets/logos/ghana-radio-badge.svg";
    }

    const isMali = (st.code === "🇲🇱") || (st.country && st.country.toLowerCase().includes("mali")) || stState.includes("bamako") || stState.includes("sikasso") || stState.includes("kayes") || stState.includes("mopti") || stState.includes("segou") || stState.includes("ségou") || stState.includes("gao") || stState.includes("tombouctou") || stState.includes("koulikoro") || nameLow.includes("mali") || nameLow.includes("bamako") || nameLow.includes("bougouni");
    if (isMali) {
      if (nameLow.includes("kledu") || nameLow.includes("klédu")) return "assets/logos/radio-kledu.svg";
      if (nameLow.includes("noura")) return "assets/logos/noura-fm-bamako.svg";
      if (nameLow.includes("bougouni") || nameLow.includes("kunkan")) return "assets/logos/radio-bougouni-kunkan.svg";
      if (nameLow.includes("kassara") || nameLow.includes("barikama")) return "assets/logos/radio-kassara-kayes.svg";
      if (nameLow.includes("malijet")) return "assets/logos/radio-malijet.svg";
      if (nameLow.includes("neneba") || nameLow.includes("nénèba") || nameLow.includes("markala")) return "assets/logos/radio-neneba-fm.svg";
      if (nameLow.includes("tissa") || nameLow.includes("mamelon")) return "assets/logos/radio-tissa-mamelon.svg";
      if (nameLow.includes("kalux")) return "assets/logos/kalux-fm-bamako.svg";
      if (nameLow.includes("woyowayanko")) return "assets/logos/radio-woyowayanko.svg";
      if (nameLow.includes("yele") || nameLow.includes("yélé") || nameLow.includes("sagabali") || nameLow.includes("beledougou") || nameLow.includes("bélédougou")) return "assets/logos/radio-yele-sagabali.svg";
      if (nameLow.includes("madjoura") || nameLow.includes("touba")) return "assets/logos/radio-madjoura-touba.svg";
      if (nameLow.includes("joliba") || nameLow.includes("djoliba")) return "assets/logos/joliba-fm-mali.svg";
      if (nameLow.includes("bamakan")) return "assets/logos/radio-bamakan.svg";
      if (nameLow.includes("dambe") || nameLow.includes("dambé")) return "assets/logos/radio-dambe-mali.svg";
      if (nameLow.includes("ortm") || nameLow.includes("chaine 2") || nameLow.includes("chaîne 2")) return "assets/logos/ortm-chaine2-mali.svg";
      return "assets/logos/mali-radio-badge.svg";
    }

    const isNiger = (st.code === "🇳🇪") || (st.country && (st.country.toLowerCase() === "the niger" || st.country.toLowerCase() === "niger")) || stState.includes("niamey") || stState.includes("maradi") || stState.includes("zinder") || stState.includes("tahoua") || stState.includes("agadez") || stState.includes("dosso") || stState.includes("diffa") || stState.includes("tillaberi") || stState.includes("tillabéri") || nameLow.includes("niamey") || nameLow.includes("wadata") || nameLow.includes("gaskia") || nameLow.includes("garkuwa") || (nameLow.includes("dallol") && !nameLow.includes("texas"));
    if (isNiger) {
      if (nameLow.includes("wadata")) return "assets/logos/wadata-radio-niger.svg";
      if (nameLow.includes("gaskia")) return "assets/logos/radio-gaskia-niger.svg";
      if (nameLow.includes("garkuwa")) return "assets/logos/radio-garkuwa-niger.svg";
      if (nameLow.includes("dallol")) return "assets/logos/radio-dallol-niger.svg";
      if (nameLow.includes("mudubar")) return "assets/logos/mudubar-radio-niger.svg";
      if (nameLow.includes("sahel") || nameLow.includes("rtn") || nameLow.includes("voix du sahel")) return "assets/logos/voix-du-sahel-niger.svg";
      if (nameLow.includes("anfani")) return "assets/logos/radio-anfani-niger.svg";
      if (nameLow.includes("saraounia")) return "assets/logos/radio-saraounia-niger.svg";
      if (nameLow.includes("kalangou")) return "assets/logos/studio-kalangou-niger.svg";
      if (nameLow.includes("bonferey")) return "assets/logos/radio-bonferey-niger.svg";
      return "assets/logos/niger-radio-badge.svg";
    }

    const isBurkina = (st.code === "🇧🇫") || (st.country && st.country.toLowerCase().includes("burkina")) || stState.includes("ouaga") || stState.includes("bobo") || stState.includes("koudougou") || stState.includes("banfora") || stState.includes("ouahigouya") || nameLow.includes("burkina") || nameLow.includes("ouaga") || nameLow.includes("bobo") || nameLow.includes("koudougou") || nameLow.includes("balafon") || nameLow.includes("bizi") || nameLow.includes("biwi");
    if (isBurkina) {
      if (nameLow.includes("horizon") && nameLow.includes("koudougou")) return "assets/logos/horizon-fm-koudougou.svg";
      if (nameLow.includes("horizon")) return "assets/logos/horizon-fm-ouaga.svg";
      if (nameLow.includes("balafon")) return "assets/logos/radio-balafon-bobo.svg";
      if (nameLow.includes("bizi") || nameLow.includes("biwi")) return "assets/logos/radio-bizi-inter.svg";
      if (nameLow.includes("omega") || nameLow.includes("oméga")) return "assets/logos/radio-omega-burkina.svg";
      if (nameLow.includes("pulsar")) return "assets/logos/radio-pulsar-ouaga.svg";
      if (nameLow.includes("savane")) return "assets/logos/savane-fm-burkina.svg";
      if (nameLow.includes("rtb")) return "assets/logos/rtb-radio-burkina.svg";
      if (nameLow.includes("ouaga fm")) return "assets/logos/ouaga-fm-burkina.svg";
      if (nameLow.includes("maria")) return "assets/logos/radio-maria-burkina.svg";
      if (nameLow.includes("legende") || nameLow.includes("légende")) return "assets/logos/radio-legende-ouaga.svg";
      return "assets/logos/burkina-faso-radio-badge.svg";
    }

    const isGuinee = (st.code === "🇬🇳") || 
      ((st.country || "").toLowerCase().includes("guinea") && !(st.country || "").toLowerCase().includes("bissau") && !(st.country || "").toLowerCase().includes("equat")) ||
      ((st.country || "").toLowerCase().includes("guinée") && !(st.country || "").toLowerCase().includes("bissau") && !(st.country || "").toLowerCase().includes("équat")) ||
      stState.includes("conakry") || stState.includes("kindia") || stState.includes("kankan") || stState.includes("labé") || stState.includes("nzérékoré") ||
      nameLow.includes("conakry") || (nameLow.includes("guinée") && !nameLow.includes("bissau") && !nameLow.includes("équat")) || (nameLow.includes("guinee") && !nameLow.includes("bissau") && !nameLow.includes("equat"));
    if (isGuinee) {
      if (nameLow.includes("espace")) return "assets/logos/espace-fm-guinee.svg";
      if (nameLow.includes("bonheur")) return "assets/logos/bonheur-fm-guinee.svg";
      if (nameLow.includes("littoral")) return "assets/logos/littoral-fm-guinee.svg";
      if (nameLow.includes("lgf fun") || nameLow.includes("lgf-fun") || (nameLow.includes("lgf") && nameLow.includes("fun"))) return "assets/logos/lgf-fun-guinee.svg";
      if (nameLow.includes("lgf talk") || nameLow.includes("lgf-talk") || (nameLow.includes("lgf") && nameLow.includes("talk"))) return "assets/logos/lgf-talk-guinee.svg";
      if (nameLow.includes("afrionde")) return "assets/logos/afrionde-conakry.svg";
      if (nameLow.includes("rtg") || nameLow.includes("koloma")) return "assets/logos/rtg-radio-guinee.svg";
      return "assets/logos/guinee-radio-badge.svg";
    }

    const isGuineeBissau = (st.code === "🇬🇼") ||
      (st.country || "").toLowerCase().includes("bissau") ||
      stState.includes("bissau") || nameLow.includes("bissau") || nameLow.includes("voz da guiné") || nameLow.includes("voz da guine");
    if (isGuineeBissau) {
      if (nameLow.includes("esperança") || nameLow.includes("esperanca")) return "assets/logos/radio-esperanca-bissau.svg";
      if (nameLow.includes("voz da guin") || nameLow.includes("voz da guiné")) return "assets/logos/radio-voz-da-guine.svg";
      return "assets/logos/guinee-bissau-radio-badge.svg";
    }

    const isGuineeEquatoriale = (st.code === "🇬🇶") ||
      (st.country || "").toLowerCase().includes("equatorial") || (st.country || "").toLowerCase().includes("équatoriale") || (st.country || "").toLowerCase().includes("ecuatorial") ||
      stState.includes("malabo") || stState.includes("bioko") || stState.includes("bata") || nameLow.includes("malabo") || nameLow.includes("rnge");
    if (isGuineeEquatoriale) {
      if (nameLow.includes("rnge") || nameLow.includes("nacional")) return "assets/logos/rnge-radio-malabo.svg";
      return "assets/logos/guinee-equatoriale-badge.svg";
    }

    const isMaroc = (st.code === "🇲🇦") || (st.country && (st.country.toLowerCase().includes("maroc") || st.country.toLowerCase().includes("morocco"))) ||
      stState.includes("casablanca") || stState.includes("rabat") || stState.includes("marrakech") || stState.includes("fès") || stState.includes("fes") || stState.includes("tanger") || stState.includes("agadir") || stState.includes("oujda") ||
      nameLow.includes("maroc") || nameLow.includes("morocco") || nameLow.includes("casablanca") || nameLow.includes("rabat") || nameLow.includes("marrakech") || nameLow.includes("tanger") || nameLow.includes("agadir");
    if (isMaroc) {
      if (nameLow.includes("medi 1") || nameLow.includes("medi1")) return "assets/logos/medi1-radio-maroc.svg";
      if (nameLow.includes("hit radio")) return "assets/logos/hit-radio-maroc.svg";
      if (nameLow.includes("2m")) return "assets/logos/radio-2m-maroc.svg";
      if (nameLow.includes("mars")) return "assets/logos/radio-mars-maroc.svg";
      if (nameLow.includes("aswat")) return "assets/logos/radio-aswat-maroc.svg";
      if (nameLow.includes("mfm")) return "assets/logos/radio-mfm-maroc.svg";
      if (nameLow.includes("atlantic")) return "assets/logos/atlantic-radio-maroc.svg";
      if (nameLow.includes("chada")) return "assets/logos/chada-fm-maroc.svg";
      if (nameLow.includes("medina")) return "assets/logos/medina-fm-maroc.svg";
      if (nameLow.includes("cap")) return "assets/logos/cap-radio-maroc.svg";
      if (nameLow.includes("plus") && !nameLow.includes("yan")) return "assets/logos/radio-plus-maroc.svg";
      if (nameLow.includes("bldi") || nameLow.includes("beldi") || nameLow.includes("bladi")) return "assets/logos/bldi-radio-maroc.svg";
      if (nameLow.includes("rai") || nameLow.includes("raï")) return "assets/logos/only-rai-radio.svg";
      if (nameLow.includes("fayroz") || nameLow.includes("fairouz") || nameLow.includes("fayrouz")) return "assets/logos/radio-fayrouz-maroc.svg";
      if (nameLow.includes("manarat")) return "assets/logos/radio-manarat-maroc.svg";
      if (nameLow.includes("amal")) return "assets/logos/radio-sawt-alamal.svg";
      if (nameLow.includes("adwaa")) return "assets/logos/radio-adwaa-maroc.svg";
      if (nameLow.includes("achkid")) return "assets/logos/radio-achkid-fm.svg";
      if (nameLow.includes("yan plus")) return "assets/logos/radio-yan-plus.svg";
      if (nameLow.includes("hip hop") || nameLow.includes("soul")) return "assets/logos/hip-hop-soul-maroc.svg";
      return "assets/logos/maroc-radio-badge.svg";
    }

    const isTunisie = (st.code === "🇹🇳") || (st.country && st.country.toLowerCase().includes("tunis")) ||
      stState.includes("tunis") || stState.includes("sfax") || stState.includes("sousse") || stState.includes("kairouan") || stState.includes("bizerte") || stState.includes("monastir") || stState.includes("gafsa") || stState.includes("tataouine") || stState.includes("kef") ||
      nameLow.includes("tunis") || nameLow.includes("sfax") || nameLow.includes("sousse") || nameLow.includes("kairouan") || nameLow.includes("bizerte") || nameLow.includes("monastir");
    if (isTunisie) {
      if (nameLow.includes("mosaique") || nameLow.includes("mosaïque") || nameLow.includes("mosalive") || nameLow.includes("mosat")) return "assets/logos/mosaique-fm-tunisie.svg";
      if (nameLow.includes("jawhara")) return "assets/logos/jawhara-fm-tunisie.svg";
      if (nameLow.includes("diwan")) return "assets/logos/diwan-fm-tunisie.svg";
      if (nameLow.includes("express")) return "assets/logos/express-fm-tunisie.svg";
      if (nameLow.includes("nationale")) return "assets/logos/radio-nationale-tunisie.svg";
      if (nameLow.includes("jeunes") || nameLow.includes("jeune")) return "assets/logos/radio-jeunes-tunisie.svg";
      if (nameLow.includes("rtci")) return "assets/logos/rtci-radio-tunisie.svg";
      if (nameLow.includes("sabra")) return "assets/logos/sabra-fm-tunisie.svg";
      if (nameLow.includes("zitouna") || nameLow.includes("zaitouna")) return "assets/logos/zitouna-fm-tunisie.svg";
      if (nameLow.includes("knooz")) return "assets/logos/knooz-fm-tunisie.svg";
      if (nameLow.includes("oxygene") || nameLow.includes("oxygène")) return "assets/logos/oxygene-fm-tunisie.svg";
      if (nameLow.includes("misk")) return "assets/logos/radio-misk-tunisie.svg";
      if (nameLow.includes("sfax")) return "assets/logos/radio-sfax-tunisie.svg";
      if (nameLow.includes("monastir")) return "assets/logos/radio-monastir-tunisie.svg";
      if (nameLow.includes("hayet") || nameLow.includes("alhayet")) return "assets/logos/alhayet-fm-tunisie.svg";
      if (nameLow.includes("babnet")) return "assets/logos/babnet-tunisie.svg";
      return "assets/logos/tunisie-radio-badge.svg";
    }

    const isAlgerie = (cCode === "DZ") || (st.code === "🇩🇿") || (st.country && st.country.toLowerCase().includes("alg")) ||
      stState.includes("alger") || stState.includes("oran") || stState.includes("constantine") || stState.includes("tizi") || stState.includes("setif") || stState.includes("annaba") || stState.includes("tlemcen") || stState.includes("batna") || stState.includes("bejaia") || stState.includes("biskra") ||
      nameLow.includes("algerie") || nameLow.includes("algérie") || nameLow.includes("algeria") || nameLow.includes("alger") || (!nameLow.includes("coran") && (nameLow.includes(" oran") || nameLow.includes("oran ") || nameLow.includes("radio oran"))) || nameLow.includes("constantine") || nameLow.includes("tizi ouzou") || nameLow.includes("beur fm") || nameLow.includes("france maghreb") || nameLow.includes("hits 1");
    if (isAlgerie) {
      if (nameLow.includes("chaine 3") || nameLow.includes("chaîne 3") || nameLow.includes("ch-3") || nameLow.includes("ch3")) return "assets/logos/algerie-chaine-3.svg";
      if (nameLow.includes("chaine 1") || nameLow.includes("chaîne 1") || nameLow.includes("ch-1") || nameLow.includes("ch1") || nameLow.includes("الأولى")) return "assets/logos/algerie-chaine-1.svg";
      if (nameLow.includes("chaine 2") || nameLow.includes("chaîne 2") || nameLow.includes("ch-2") || nameLow.includes("ch2") || nameLow.includes("الثانية") || nameLow.includes("tamazi")) return "assets/logos/algerie-chaine-2.svg";
      if (nameLow.includes("internationale") || nameLow.includes("rai") || nameLow.includes("الدولية")) return "assets/logos/algerie-internationale.svg";
      if (nameLow.includes("coran") || nameLow.includes("القرآن") || nameLow.includes("quran") || nameLow.includes("sahabah") || nameLow.includes("siyra") || nameLow.includes("recitation")) return "assets/logos/algerie-coran.svg";
      if (nameLow.includes("culture") || nameLow.includes("الثقافة")) return "assets/logos/algerie-culture.svg";
      if (nameLow.includes("jil fm") || nameLow.includes("jil") || nameLow.includes("jeunesse")) return "assets/logos/jil-fm-algerie.svg";
      if (nameLow.includes("bahdja") || nameLow.includes("البهجة")) return "assets/logos/el-bahdja-alger.svg";
      if (nameLow.includes("zaman") || nameLow.includes("zmen") || nameLow.includes("زمان")) return "assets/logos/zaman-fm-algerie.svg";
      if (nameLow.includes("france maghreb") || nameLow.includes("maghreb 2")) return "assets/logos/france-maghreb-2.svg";
      if (nameLow.includes("beur fm") || nameLow.includes("beur")) return "assets/logos/beur-fm-algerie.svg";
      if (nameLow.includes("hits 1") || nameLow.includes("hits1")) return "assets/logos/hits1-algerie.svg";
      if (nameLow.includes("antinea")) return "assets/logos/antinea-radio.svg";
      if ((!nameLow.includes("coran") && (nameLow.includes("oran") || nameLow.includes("وهران")))) return "assets/logos/radio-oran-algerie.svg";
      if (nameLow.includes("constantine") || nameLow.includes("قسنطينة") || nameLow.includes("cirta")) return "assets/logos/radio-constantine.svg";
      if (nameLow.includes("tizi") || nameLow.includes("تيزي")) return "assets/logos/radio-tizi-ouzou.svg";
      if (nameLow.includes("annaba") || nameLow.includes("عنابة")) return "assets/logos/radio-annaba.svg";
      if (nameLow.includes("setif") || nameLow.includes("سطيف")) return "assets/logos/radio-setif.svg";
      return "assets/logos/algerie-radio-badge.svg";
    }

    const isSouthAfrica = (cCode === "ZA") || (st.code === "🇿🇦") || (st.country && (st.country.toLowerCase().includes("south africa") || st.country.toLowerCase().includes("afrique du sud"))) ||
      stState.includes("gauteng") || stState.includes("western cape") || stState.includes("kwazulu") || stState.includes("durban") || stState.includes("johannesburg") || stState.includes("cape") ||
      nameLow.includes("south africa") || nameLow.includes("afrique du sud") || nameLow.includes("jacaranda") || nameLow.includes("metro fm") || nameLow.includes("ukhozi") || nameLow.includes("5fm") || nameLow.includes("kaya") || nameLow.includes("east coast") || nameLow.includes("jozi") || nameLow.includes("hot 102") || nameLow.includes("amapiano") || nameLow.includes("helderberg") || nameLow.includes("bok radio");
    if (isSouthAfrica) {
      if (nameLow.includes("jacaranda") || nameLow.includes("jakaranda")) return "assets/logos/jacaranda-fm-sa.svg";
      if (nameLow.includes("metro fm") || nameLow.includes("metrofm") || nameLow.includes("metro")) return "assets/logos/metro-fm-sa.svg";
      if (nameLow.includes("ukhozi")) return "assets/logos/ukhozi-fm-sa.svg";
      if (nameLow.includes("5fm") || nameLow.includes("5 fm")) return "assets/logos/5fm-radio-sa.svg";
      if (nameLow.includes("kaya")) return "assets/logos/kaya-fm-sa.svg";
      if (nameLow.includes("east coast") || nameLow.includes("ecr")) return "assets/logos/east-coast-radio-sa.svg";
      if (nameLow.includes("kfm")) return "assets/logos/kfm-cape-town-sa.svg";
      if (nameLow.includes("jozi")) return "assets/logos/jozi-fm-sa.svg";
      if (nameLow.includes("hot 102") || nameLow.includes("hot102")) return "assets/logos/hot-1027-fm-sa.svg";
      if (nameLow.includes("joy gospel") || nameLow.includes("joy")) return "assets/logos/joy-gospel-radio-sa.svg";
      if (nameLow.includes("amapiano")) return "assets/logos/amapiano-fm-sa.svg";
      if (nameLow.includes("702")) return "assets/logos/radio-702-sa.svg";
      if (nameLow.includes("power") || nameLow.includes("98.7")) return "assets/logos/power-fm-sa.svg";
      if (nameLow.includes("capetalk") || nameLow.includes("cape talk")) return "assets/logos/capetalk-sa.svg";
      if (nameLow.includes("helderberg")) return "assets/logos/helderberg-fm-sa.svg";
      if (nameLow.includes("bok radio") || nameLow.includes("bok")) return "assets/logos/bok-radio-sa.svg";
      if (nameLow.includes("mix fm") || nameLow.includes("mix 93")) return "assets/logos/mix-fm-sa.svg";
      if (nameLow.includes("good hope") || nameLow.includes("goodhope")) return "assets/logos/good-hope-fm-sa.svg";
      return "assets/logos/south-africa-radio-badge.svg";
    }

    const isMalawi = (cCode === "MW") || (st.code === "🇲🇼") || (st.country && st.country.toLowerCase().includes("malawi")) ||
      stState.includes("lilongwe") || stState.includes("blantyre") || stState.includes("zomba") || stState.includes("mzuzu") ||
      nameLow.includes("malawi") || nameLow.includes("zodiak") || nameLow.includes("times radio") || nameLow.includes("radio islam") || nameLow.includes("groove 100") || nameLow.includes("groove100") || nameLow.includes("kuwala") || nameLow.includes("mzati") || nameLow.includes("twr") || nameLow.includes("amaryllis") || nameLow.includes("kasupe") || nameLow.includes("chanco");
    if (isMalawi) {
      if (nameLow.includes("times")) return "assets/logos/times-radio-malawi.svg";
      if (nameLow.includes("zodiak") || nameLow.includes("zbs")) return "assets/logos/zbs-zodiak-malawi.svg";
      if (nameLow.includes("islam")) return "assets/logos/radio-islam-malawi.svg";
      if (nameLow.includes("groove")) return "assets/logos/groove100-malawi.svg";
      if (nameLow.includes("kuwala")) return "assets/logos/kuwala-fm-malawi.svg";
      if (nameLow.includes("mzati")) return "assets/logos/mzati-radio-malawi.svg";
      if (nameLow.includes("twr") || nameLow.includes("trans world")) return "assets/logos/twr-malawi.svg";
      if (nameLow.includes("amaryllis")) return "assets/logos/amaryllis-radio-malawi.svg";
      if (nameLow.includes("kasupe")) return "assets/logos/kasupe-radio-malawi.svg";
      if (nameLow.includes("chanco")) return "assets/logos/chanco-radio-malawi.svg";
      return "assets/logos/malawi-radio-badge.svg";
    }

    const isMauritanie = (cCode === "MR") || (st.code === "🇲🇷") || (st.country && (st.country.toLowerCase().includes("mauritani") || st.country.toLowerCase().includes("mouritani"))) ||
      stState.includes("nouakchott") || stState.includes("nouadhibou") || stState.includes("zouerat") || stState.includes("tiris") ||
      nameLow.includes("mauritani") || nameLow.includes("mouritani") || nameLow.includes("nouakchott") || nameLow.includes("nouadhibou") || nameLow.includes("zouerate") || nameLow.includes("موريتانيا") || nameLow.includes("القرآن الكريم");
    if (isMauritanie) {
      if (nameLow.includes("coran") || nameLow.includes("quran") || nameLow.includes("قرآن") || nameLow.includes("alkran")) return "assets/logos/radio-coran-mauritanie.svg";
      if (nameLow.includes("nouadhibou") || nameLow.includes("نواذيبو")) return "assets/logos/radio-nouadhibou-mr.svg";
      if (nameLow.includes("zouerat") || nameLow.includes("zouerate") || nameLow.includes("ازويرات")) return "assets/logos/radio-zouerate-mr.svg";
      if (nameLow.includes("mauritanie") || nameLow.includes("mauritania") || nameLow.includes("موريتانيا") || nameLow.includes("radioma")) return "assets/logos/radio-mauritanie.svg";
      return "assets/logos/mauritanie-radio-badge.svg";
    }

    const isSierraLeone = (cCode === "SL") || (st.code === "🇸🇱") || (st.country && (st.country.toLowerCase().includes("sierra leone") || st.country.toLowerCase().includes("serra leone"))) ||
      stState.includes("freetown") || stState.includes("koidu") || stState.includes("bo") || stState.includes("kenema") || stState.includes("makeni") ||
      nameLow.includes("sierra leone") || nameLow.includes("serra leone") || nameLow.includes("capital radio") || nameLow.includes("star radio") || nameLow.includes("fop radio") || nameLow.includes("binkongoh") || nameLow.includes("fusionsound");
    if (isSierraLeone) {
      if (nameLow.includes("capital")) return "assets/logos/capital-radio-sierra-leone.svg";
      if (nameLow.includes("star")) return "assets/logos/star-radio-sierra-leone.svg";
      if (nameLow.includes("fop")) return "assets/logos/fop-radio-sierra-leone.svg";
      if (nameLow.includes("binkongoh")) return "assets/logos/radio-binkongoh-sl.svg";
      if (nameLow.includes("fusion")) return "assets/logos/fusionsound-radio-sl.svg";
      return "assets/logos/sierra-leone-radio-badge.svg";
    }

    const isGambia = (cCode === "GM") || (st.code === "🇬🇲") || (st.country && (st.country.toLowerCase().includes("gambia") || st.country.toLowerCase().includes("gambie"))) ||
      stState.includes("banjul") || stState.includes("serrekunda") || stState.includes("brikama") || stState.includes("kotu") ||
      nameLow.includes("gambia") || nameLow.includes("gambie") || nameLow.includes("west coast radio") || nameLow.includes("star fm") || nameLow.includes("gam express");
    if (isGambia) {
      if (nameLow.includes("west coast") && (nameLow.includes("2") || nameLow.includes("95.3"))) return "assets/logos/west-coast-radio-2.svg";
      if (nameLow.includes("west coast")) return "assets/logos/west-coast-radio-1.svg";
      if (nameLow.includes("star")) return "assets/logos/star-fm-gambia.svg";
      if (nameLow.includes("gam express")) return "assets/logos/gam-express-gambia.png";
      return "assets/logos/gambia-radio-badge.svg";
    }

    const isFrance = (cCode === "FR" || st.code === "🇫🇷" || (st.country && st.country.toLowerCase().includes("france")));
    if (isFrance) {
      if (nameLow.includes("musique")) return "assets/logos/france-musique.svg";
      if (nameLow.includes("mouv")) return "assets/logos/mouv-radio.svg";
      if (nameLow.includes("culture")) return "assets/logos/france-culture.svg";
      if (nameLow.includes("fip")) return "assets/logos/fip-radio.svg";
      if (nameLow.includes("ici paris") || (nameLow.includes("bleu") && nameLow.includes("paris"))) return "assets/logos/ici-paris.svg";
      if (nameLow.includes("nrj") && !nameLow.includes("uganda")) return "assets/logos/nrj-radio.svg";
      if (nameLow.includes("nostalgie")) return "assets/logos/nostalgie-france.svg";
      if (nameLow.includes("cherie") || nameLow.includes("chérie")) return "assets/logos/cherie-fm.svg";
      if (nameLow.includes("rtl 2") || nameLow.includes("rtl2")) return "assets/logos/rtl2-france.svg";
      if (nameLow.includes("rtl") && !nameLow.includes("italie") && !nameLow.includes("102.5")) return "assets/logos/rtl-france.svg";
      if (nameLow.includes("nova")) return "assets/logos/radio-nova.svg";
      if (nameLow.includes("fg")) return "assets/logos/radio-fg.svg";
      if (nameLow.includes("sud radio")) return "assets/logos/sud-radio.svg";
      if (nameLow.includes("m radio") || (nameLow.includes("mfm") && !nameLow.includes("maroc"))) return "assets/logos/m-radio-france.svg";
      if (nameLow.includes("chante france")) return "assets/logos/chante-france.svg";
      if (nameLow.includes("beur fm")) return "assets/logos/beur-fm.svg";
      if (nameLow.includes("radio orient")) return "assets/logos/radio-orient.svg";
      if (nameLow.includes("107.7") || nameLow.includes("vinci") || nameLow.includes("autoroute")) return "assets/logos/radio-1077.svg";
      if (nameLow.includes("aligre")) return "assets/logos/aligre-fm.svg";
      if (nameLow.includes("campus paris")) return "assets/logos/radio-campus-paris.svg";
      if (nameLow.includes("radio j") || nameLow.includes("radio-j")) return "assets/logos/radio-j.svg";
      if (nameLow.includes("courtoisie")) return "assets/logos/radio-courtoisie.svg";
      if (nameLow.includes("maghreb 2")) return "assets/logos/france-maghreb-2.svg";
      if (nameLow.includes("notre-dame") || nameLow.includes("notre dame")) return "assets/logos/radio-notre-dame.svg";
      if (nameLow.includes("fpp") || nameLow.includes("plurielle")) return "assets/logos/frequence-paris-plurielle.svg";
    }

    const isBretagne = (cCode === "FR" || st.code === "🇫🇷" || (st.country && st.country.toLowerCase().includes("france"))) && (
      stState.includes("bretagne") || stState.includes("brittany") || stState.includes("finistere") || stState.includes("finistère") ||
      stState.includes("morbihan") || stState.includes("ille-et-vilaine") || stState.includes("cotes-d'armor") ||
      stState.includes("rennes") || stState.includes("brest") || stState.includes("quimper") || stState.includes("lorient") ||
      stState.includes("vannes") || stState.includes("pontivy") || stState.includes("landerneau") ||
      nameLow.includes("breizh") || nameLow.includes("bretagne") || nameLow.includes("armorique") || nameLow.includes("hit west") ||
      nameLow.includes("oceane") || nameLow.includes("océane") || nameLow.includes("mutine") || nameLow.includes("radio u") || nameLow.includes("neptune") ||
      nameLow.includes("radio rennes") || nameLow.includes("rcf alpha") || nameLow.includes("bro gwened") || nameLow.includes("arvorig") ||
      nameLow.includes("rcf sud bretagne")
    );
    if (isBretagne) {
      if (nameLow.includes("breizh")) return "assets/logos/ici-breizh-izel.svg";
      if (nameLow.includes("armorique")) return "assets/logos/ici-armorique.svg";
      if (nameLow.includes("hit west")) return "assets/logos/hit-west.svg";
      if (nameLow.includes("oceane") || nameLow.includes("océane")) return "assets/logos/oceane-fm.svg";
      if (nameLow.includes("mutine")) return "assets/logos/frequence-mutine.svg";
      if (nameLow.includes("radio u") || (nameLow.includes("radiou"))) return "assets/logos/radio-u-brest.svg";
      if (nameLow.includes("neptune")) return "assets/logos/radio-neptune.svg";
      if (nameLow.includes("radio rennes")) return "assets/logos/radio-rennes.svg";
      if (nameLow.includes("alpha")) return "assets/logos/rcf-alpha-rennes.svg";
      if (nameLow.includes("bro gwened") || nameLow.includes("rbg")) return "assets/logos/radio-bro-gwened.svg";
      if (nameLow.includes("arvorig")) return "assets/logos/arvorig-fm.svg";
      if (nameLow.includes("rcf") && (nameLow.includes("sud") || nameLow.includes("vannes") || nameLow.includes("morbihan"))) return "assets/logos/rcf-sud-bretagne.svg";
      if (nameLow.includes("canal b")) return "assets/logos/canal-b-rennes.svg";
      if (nameLow.includes("laser")) return "assets/logos/radio-laser-guichen.svg";
      if (nameLow.includes("parole de vie")) return "assets/logos/radio-parole-de-vie.svg";
      return "assets/logos/bretagne-radio-badge.svg";
    }

    const isZambia = (cCode === "ZM") || (st.code === "🇿🇲") || (st.country && (st.country.toLowerCase().includes("zambia") || st.country.toLowerCase().includes("zambie"))) ||
      stState.includes("lusaka") || stState.includes("ndola") || stState.includes("kitwe") || stState.includes("livingstone") ||
      nameLow.includes("zambia") || nameLow.includes("zambie") || nameLow.includes("phoenix") || nameLow.includes("hot fm") || nameLow.includes("rock fm") || nameLow.includes("5fm") || nameLow.includes("zamcom") || nameLow.includes("christian voice");
    if (isZambia) {
      if (nameLow.includes("phoenix")) return "assets/logos/radio-phoenix-zambia.svg";
      if (nameLow.includes("hot")) return "assets/logos/hot-fm-zambia.svg";
      if (nameLow.includes("christian voice")) return "assets/logos/radio-christian-voice-zm.svg";
      if (nameLow.includes("metro")) return "assets/logos/metro-fm-zambia.svg";
      if (nameLow.includes("5fm")) return "assets/logos/5fm-radio-zambia.svg";
      if (nameLow.includes("rock")) return "assets/logos/rock-fm-zambia.svg";
      if (nameLow.includes("parliament")) return "assets/logos/parliament-radio-zambia.svg";
      if (nameLow.includes("maria")) return "assets/logos/radio-maria-zambia.svg";
      return "assets/logos/zambia-radio-badge.svg";
    }

    const domain = st.homepage ? getDomainFromUrl(st.homepage) : "";
    if (domain && !isSocialOrGenericLogo(domain)) {
      return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=http://${domain}&size=128`;
    }
    if (isCanada) return "assets/logos/canada-radio-badge.svg";
    if (isMichigan) return "assets/logos/michigan-radio-badge.svg";
    if (isTexas) return "assets/logos/texas-radio-badge.svg";
    if (isHawaii) return "assets/logos/hawaii-radio-badge.svg";
    if (isFlorida) return "assets/logos/florida-radio-badge.svg";
    if (isChicago) return "assets/logos/chicago-radio-badge.svg";
    if (isPennsylvania) return "assets/logos/pennsylvania-radio-badge.svg";
    if (isTennessee) return "assets/logos/tennessee-radio-badge.svg";
    if (isLouisiana) return "assets/logos/louisiana-radio-badge.svg";
    if (isGeorgia) return "assets/logos/georgia-radio-badge.svg";
    if (isMassachusetts) return "assets/logos/massachusetts-radio-badge.svg";
    if (isColorado) return "assets/logos/colorado-radio-badge.svg";
    if (isMinnesota) return "assets/logos/minnesota-radio-badge.svg";
    if (isNevada) return "assets/logos/nevada-radio-badge.svg";
    if (isDC) return "assets/logos/dc-radio-badge.svg";
    if (isOhio) return "assets/logos/ohio-radio-badge.svg";
    if (isPortugal) return "assets/logos/portugal-radio-badge.svg";
    if (isPaysBas) return "assets/logos/pays-bas-radio-badge.svg";
    if (isSuisse) return "assets/logos/suisse-radio-badge.svg";
    if (isIrlande) return "assets/logos/irlande-radio-badge.svg";
    if (isPologne) return "assets/logos/pologne-radio-badge.svg";
    if (isAutriche) return "assets/logos/autriche-radio-badge.svg";
    if (isUK) return "assets/logos/uk-radio-badge.svg";
    if (isItalie) return "assets/logos/italie-radio-badge.svg";
    if (isEspagne) return "assets/logos/espagne-radio-badge.svg";
    if (isAllemagne) return "assets/logos/allemagne-radio-badge.svg";
    if (isVietnam) return "assets/logos/vietnam-radio-badge.svg";
    if (isChine) return "assets/logos/china-radio-badge.svg";
    if (isIndia) return "assets/logos/india-radio-badge.svg";
    if (isNigeria) return "assets/logos/nigeria-radio-badge.svg";
    if (isCameroon) return "assets/logos/cameroon-radio-badge.svg";
    if (isSenegal) return "assets/logos/senegal-radio-badge.svg";
    if (isBenin) return "assets/logos/benin-radio-badge.svg";
    if (isCoteIvoire) return "assets/logos/cote-divoire-radio-badge.svg";
    if (isGhana) return "assets/logos/ghana-radio-badge.svg";
    if (isMali) return "assets/logos/mali-radio-badge.svg";
    if (isNiger) return "assets/logos/niger-radio-badge.svg";
    if (isBurkina) return "assets/logos/burkina-faso-radio-badge.svg";
    if (isGuinee) return "assets/logos/guinee-radio-badge.svg";
    if (isGuineeBissau) return "assets/logos/guinee-bissau-radio-badge.svg";
    if (isGuineeEquatoriale) return "assets/logos/guinee-equatoriale-badge.svg";
    if (isMaroc) return "assets/logos/maroc-radio-badge.svg";
    if (isTunisie) return "assets/logos/tunisie-radio-badge.svg";
    if (isAlgerie) return "assets/logos/algerie-radio-badge.svg";
    if (isSouthAfrica) return "assets/logos/south-africa-radio-badge.svg";
    if (isMalawi) return "assets/logos/malawi-radio-badge.svg";
    if (isMauritanie) return "assets/logos/mauritanie-radio-badge.svg";
    if (isSierraLeone) return "assets/logos/sierra-leone-radio-badge.svg";
    if (isGambia) return "assets/logos/gambia-radio-badge.svg";
    if (isZambia) return "assets/logos/zambia-radio-badge.svg";
    if (isBretagne) return "assets/logos/bretagne-radio-badge.svg";
    return getFlagFallback(st.code);
  }

  // Load and merge Pioneer's saved favorite stations with CDN catalog
  function loadSavedStations() {
    try {
      const saved = JSON.parse(localStorage.getItem("radiora_saved_stations") || "[]");
      const existingIds = new Set(state.catalogStations.map(s => s.id));
      const extra = saved.filter(s => !existingIds.has(s.id));
      state.stations = [...state.catalogStations, ...extra];
    } catch (e) {
      state.stations = [...state.catalogStations];
    }
  }

  // Automatic client-side retry helper (3x) for critical Pi & server API calls
  async function fetchWithRetry(url, options = {}, maxAttempts = 3) {
    let lastErr = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, options);
        if (res.ok || (res.status < 500 && res.status !== 429)) {
          return res;
        }
        lastErr = new Error(`HTTP ${res.status}`);
      } catch (err) {
        lastErr = err;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
      }
    }
    throw lastErr || new Error("Network request failed");
  }

  function getAuthHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (state.sessionToken) {
      headers.Authorization = `Bearer ${state.sessionToken}`;
    }
    return headers;
  }

  // Fetch public catalog from Edge CDN (/api/stations) and refresh localStorage cache
  async function loadStationsCatalog() {
    try {
      const res = await fetchWithRetry("/api/stations", { method: "GET" }, 2);
      if (!res.ok) throw new Error("Stations endpoint unavailable");
      const data = await res.json();
      if (data && Array.isArray(data.stations)) {
        state.catalogStations = data.stations;
        if (data.pinetSubdomain) {
          state.pinetSubdomain = data.pinetSubdomain;
          localStorage.setItem("radiora_pinet_subdomain", data.pinetSubdomain);
          updatePiBrowserDeepLink();
        }
        // SoloHost support: on 127.0.0.1 / localhost, align Pi SDK sandbox flag with container PI_NETWORK
        if (
          window.Pi &&
          (hostname === "127.0.0.1" || hostname === "localhost") &&
          !forceSandbox &&
          !forceMainnet &&
          typeof data.network === "string"
        ) {
          const targetSandbox = data.network.toLowerCase() !== "mainnet";
          if (targetSandbox !== isSandbox) {
            try {
              window.Pi.init({ version: "2.0", sandbox: targetSandbox });
              console.log(`[Radiora SoloHost] Pi SDK aligned to ${targetSandbox ? "Testnet" : "Mainnet"}.`);
            } catch {}
          }
        }
        writeCachedCatalog(data.stations);
      }
    } catch (err) {
      console.warn("[Radiora] Catalog refresh note:", err.message);
    } finally {
      state.catalogLoading = false;
      loadSavedStations();
      populateCountryDropdown();
      renderStations();
    }
  }

  // Save or remove a station from favorites
  function toggleFavorite(st) {
    const idx = state.favorites.indexOf(st.id);
    let saved = JSON.parse(localStorage.getItem("radiora_saved_stations") || "[]");

    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      saved = saved.filter(s => s.id !== st.id);
    } else {
      state.favorites.push(st.id);
      const isCatalog = state.catalogStations.some(s => s.id === st.id);
      if (!isCatalog && !saved.some(s => s.id === st.id)) {
        saved.push(st);
      }
    }

    localStorage.setItem("radiora_favs", JSON.stringify(state.favorites));
    localStorage.setItem("radiora_saved_stations", JSON.stringify(saved));
    loadSavedStations();
    populateCountryDropdown();
    renderStations();

    showToast(idx >= 0 ? tStr("favRemoved") : `⭐ ${tStr("favAdded")}`);
  }

  // ============================================================
  // AXE 3 : EXPÉRIENCE AUDIO, MEDIASESSION, BOOST & PARTAGE
  // ============================================================
  let toastTimer = null;
  function showToast(msg) {
    if (!toastNotification) return;
    toastNotification.textContent = msg;
    toastNotification.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastNotification.classList.remove("show");
    }, 2800);
  }

  // Contrôles Écran de verrouillage / Bluetooth (MediaSession API)
  function updateMediaSession(station) {
    if (!('mediaSession' in navigator) || !station) return;
    try {
      const logo = resolveStationLogo(station);
      const artwork = [
        { src: logo, sizes: '96x96', type: 'image/png' },
        { src: logo, sizes: '128x128', type: 'image/png' },
        { src: logo, sizes: '256x256', type: 'image/png' },
        { src: logo, sizes: '512x512', type: 'image/png' }
      ];

      navigator.mediaSession.metadata = new MediaMetadata({
        title: station.name,
        artist: `${station.country} • ${station.frequency ? station.frequency + ' FM' : station.band}`,
        album: "Radiora",
        artwork: artwork
      });

      navigator.mediaSession.playbackState = state.isPlaying ? "playing" : "paused";

      navigator.mediaSession.setActionHandler('play', () => togglePlayback());
      navigator.mediaSession.setActionHandler('pause', () => togglePlayback());
      navigator.mediaSession.setActionHandler('stop', () => togglePlayback());
      navigator.mediaSession.setActionHandler('previoustrack', () => playAdjacentStation(-1));
      navigator.mediaSession.setActionHandler('nexttrack', () => playAdjacentStation(1));
    } catch (e) {
      console.warn("MediaSession non supporté:", e);
    }
  }

  // Passer à la station précédente / suivante
  function playAdjacentStation(direction) {
    const list = getFilteredList();
    if (!list || list.length === 0) return;
    if (!state.currentStation) {
      startPlayback(list[0], false);
      return;
    }
    const currentIndex = list.findIndex(s => s.id === state.currentStation.id);
    let nextIndex = 0;
    if (currentIndex !== -1) {
      nextIndex = (currentIndex + direction + list.length) % list.length;
    }
    startPlayback(list[nextIndex], false);
  }

  // Application intelligente du volume (Normalisation & Boost)
  function applyVolumeSettings() {
    let baseVol = volumeSlider ? parseFloat(volumeSlider.value) : 0.8;
    
    // Si Boost sonore actif : amplifie au maximum sans saturation
    if (state.isBoosted) {
      state.audio.volume = 1.0;
      if (volumeBoostBtn) volumeBoostBtn.classList.add("active");
    } else {
      // Normalisation active : égalisation automatique
      if (state.isNormalizerOn && baseVol < 0.9) {
        state.audio.volume = Math.min(1.0, baseVol * 1.15);
      } else {
        state.audio.volume = baseVol;
      }
      if (volumeBoostBtn) volumeBoostBtn.classList.remove("active");
    }
  }

  // ============================================================
  // AXE 2 : ALIMENTATION DYNAMIQUE DU MENU DÉROULANT DES PAYS
  // ============================================================
  function populateCountryDropdown() {
    if (!countrySelect) return;
    const countriesMap = new Map();
    state.stations.forEach(st => {
      if (st.country && !countriesMap.has(st.country)) {
        countriesMap.set(st.country, st.code || "🌐");
      }
    });

    const sortedCountries = Array.from(countriesMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    
    // Keep first option "All Countries"
    countrySelect.innerHTML = `<option value="all" data-i18n="allCountries">🌍 ${tStr("allCountries")}</option>`;
    
    sortedCountries.forEach(([country, code]) => {
      const opt = document.createElement("option");
      opt.value = country;
      opt.textContent = `${code} ${country}`;
      countrySelect.appendChild(opt);
    });
  }

  // ============================================================
  // AXE 2 : PUCE DE FRÉQUENCES DYNAMIQUES SELON LA BANDE CHOISIE
  // ============================================================
  function updateFrequencyChips() {
    if (!freqChipLabel || !chipsContainer) return;
    const t = TRANSLATIONS[state.lang] || TRANSLATIONS.fr;
    let chips = [];

    if (state.selectedBand === "AM") {
      freqChipLabel.textContent = tStr("freqLabelAM");
      chips = [
        { label: "540 AM", val: "540" },
        { label: "640 AM", val: "640" },
        { label: "740 AM", val: "740" },
        { label: "820 AM", val: "820" },
        { label: "1010 AM", val: "1010" },
        { label: "1130 AM", val: "1130" },
        { label: "1530 AM", val: "1530" }
      ];
    } else if (state.selectedBand === "FM") {
      freqChipLabel.textContent = tStr("freqLabelFM");
      chips = [
        { label: "89.5 FM", val: "89.5" },
        { label: "92.9 FM", val: "92.9" },
        { label: "93.9 FM", val: "93.9" },
        { label: "94.3 FM", val: "94.3" },
        { label: "97.7 FM", val: "97.7" },
        { label: "98.4 FM", val: "98.4" },
        { label: "104.3 FM", val: "104.3" },
        { label: "105.5 FM", val: "105.5" }
      ];
    } else if (state.selectedBand === "WEB") {
      freqChipLabel.textContent = tStr("freqLabelWEB");
      chips = [
        { label: "News 24", val: "News" },
        { label: "Jazz", val: "Jazz" },
        { label: "Chillout", val: "Chill" },
        { label: "Sport", val: "Sport" },
        { label: "Culture", val: "Culture" }
      ];
    } else {
      freqChipLabel.textContent = tStr("freqLabelAll");
      chips = [
        { label: "89.5 FM", val: "89.5" },
        { label: "93.9 FM", val: "93.9" },
        { label: "94.3 FM", val: "94.3" },
        { label: "97.7 FM", val: "97.7" },
        { label: "105.5 FM", val: "105.5" },
        { label: "640 AM", val: "640" },
        { label: "1010 AM", val: "1010" }
      ];
    }

    chipsContainer.innerHTML = chips.map(c => 
      `<button class="freq-chip ${state.searchQuery.trim() === c.val ? 'active' : ''}" data-freq="${c.val}">${c.label}</button>`
    ).join("");
  }

  // ============================================================
  // 1. BILINGUAL i18n ENGINE (EN | FR ONLY, EN DEFAULT)
  // ============================================================
  function applyLanguage(langCode) {
    const safeLang = (langCode === "fr" || langCode === "en") ? langCode : "en";
    state.lang = safeLang;
    localStorage.setItem("radiora_lang", safeLang);

    if (langSelectSetting) langSelectSetting.value = safeLang;
    langSwitchButtons.forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-lang-btn") === safeLang);
    });

    document.documentElement.setAttribute("dir", "ltr");
    document.documentElement.lang = safeLang;

    const t = TRANSLATIONS[safeLang] || TRANSLATIONS.en;
    document.title = t.pageTitle;

    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (t[key]) el.textContent = t[key];
    });

    if (searchInput) searchInput.placeholder = t.searchPlaceholder;
    if (clearSearchBtn) clearSearchBtn.title = t.clearSearchTitle;
    if (livechatInput) livechatInput.placeholder = "";
    if (prevStationBtn) prevStationBtn.title = t.prevStationTitle;
    if (nextStationBtn) nextStationBtn.title = t.nextStationTitle;
    if (masterPlayBtn) masterPlayBtn.title = t.playPauseTitle;
    if (volumeBoostBtn) volumeBoostBtn.title = t.boostTitle;
    if (pingFriendBtn) pingFriendBtn.title = t.pingBtnTitle;
    if (stopStationBtn) stopStationBtn.title = t.stopStationTitle;
    if (minimizePlayerBtn) minimizePlayerBtn.title = t.minimizePlayerTitle;
    if (miniExpandBtn) miniExpandBtn.title = t.expandPlayerTitle;
    if (miniStopBtn) miniStopBtn.title = t.stopStationTitle;
    if (heroPassBadge) heroPassBadge.title = t.trialUnlockNowTitle;
    if (trialCountdownBadge) trialCountdownBadge.title = t.trialUnlockNowTitle;
    if (pingUsernameInput) pingUsernameInput.placeholder = t.pingUsernamePlaceholder;
    if (countrySelect && countrySelect.options[0]) {
      countrySelect.options[0].textContent = `🌍 ${t.allCountries}`;
    }

    selectSubscriptionPlan(state.selectedPlanId || "plan_1y");
    updateFrequencyChips();
    updatePlayerStatusUI();
    updateAuthUI();
    updateReceiverLicenseUI();
    renderView();
  }

  // ============================================================
  // 2. GESTION DES 6 ONGLETS DE NAVIGATION
  // ============================================================
    navTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      navTabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      state.activeTab = tab.getAttribute("data-tab");
      state.searchQuery = "";
      state.visibleCount = 36;
      if (searchInput) {
        searchInput.value = "";
        clearSearchBtn.style.display = "none";
      }
      document.querySelectorAll(".freq-chip").forEach(c => c.classList.remove("active"));
      renderView();
      if (state.activeTab === "livechat") {
        fetchLiveChatFromServer();
      }
    });
  });

  function updateSectionTitle() {
    const t = TRANSLATIONS[state.lang] || TRANSLATIONS.en;
    const isSearching = state.searchQuery.trim() !== "";
    const isFiltered = (state.selectedBand && state.selectedBand !== "all") || (state.selectedCountry && state.selectedCountry !== "all");

    if (sectionBackBtn) {
      if (isSearching || isFiltered || state.activeTab !== "home") {
        sectionBackBtn.style.display = "inline-flex";
        if (sectionBackBtnText) {
          sectionBackBtnText.textContent = t.backToHome;
        }
      } else {
        sectionBackBtn.style.display = "none";
      }
    }

    if (isSearching) {
      sectionTitleText.textContent = `${t.searchResultsFor} "${state.searchQuery}"`;
    } else if (state.selectedBand === "FAV") {
      sectionTitleText.textContent = `⭐ ${t.myFavorites}`;
    } else if (state.activeTab === "explore") {
      sectionTitleText.textContent = t.navExplore;
    } else if (state.activeTab === "home") {
      if (state.favorites.length > 0 && !isFiltered) {
        sectionTitleText.textContent = `📻 ${t.allGlobalStations}`;
      } else {
        sectionTitleText.textContent = t.featuredNews;
      }
    } else if (state.activeTab === "news") {
      sectionTitleText.textContent = t.catNews;
    } else if (state.activeTab === "culture") {
      sectionTitleText.textContent = t.catCulture;
    } else if (state.activeTab === "sports") {
      sectionTitleText.textContent = `${t.catSports} • ${t.catComedy}`;
    }
  }

  function renderView() {
    if (state.activeTab === "settings") {
      document.body.classList.remove("chat-mode");
      heroSection.style.display = "none";
      searchSection.style.display = "none";
      mainContentArea.style.display = "none";
      if (favoritesSection) favoritesSection.style.display = "none";
      if (livechatPanel) livechatPanel.classList.remove("active");
      settingsPanel.classList.add("active");
      return;
    }

    if (state.activeTab === "livechat") {
      heroSection.style.display = "none";
      searchSection.style.display = "none";
      mainContentArea.style.display = "none";
      if (favoritesSection) favoritesSection.style.display = "none";
      settingsPanel.classList.remove("active");
      if (livechatPanel) livechatPanel.classList.add("active");
      document.body.classList.add("chat-mode");
      updateLiveChatListeningStation();
      renderLiveChatMessages(true);
      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
        fitChatPanelHeight();
        if (livechatFeed) livechatFeed.scrollTop = livechatFeed.scrollHeight;
      });
      return;
    }

    document.body.classList.remove("chat-mode");
    if (livechatPanel) livechatPanel.classList.remove("active");
    settingsPanel.classList.remove("active");
    mainContentArea.style.display = "block";
    heroSection.style.display = "block";
    searchSection.style.display = "block";

    if (state.searchQuery.trim() !== "") {
      continentPills.style.display = "none";
    } else if (state.activeTab === "explore") {
      continentPills.style.display = "flex";
    } else {
      continentPills.style.display = "none";
    }

    updateSectionTitle();
    renderStations();
  }

  // ============================================================
  // 3. FILTRAGE ET RECHERCHE AVANCÉE (AXE 2 : FM, AM, PAYS, MOT-CLÉ)
  // ============================================================
  // Normalisation intelligente pour la déduplication sans faille
  function normalizeForDedup(name) {
    return (name || "").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[\(\)\[\]\-–—•\.\,\/\\]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\b(la nationale|nationale|radio|fm|am|station|live|officiel|official|web)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getCleanStreamUrl(url) {
    if (!url) return "";
    return url.trim().toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\?.*$/, "")
      .replace(/\/+$/, "");
  }

  function deduplicateStationList(curatedList, dynamicList) {
    const seenIds = new Set();
    const seenUrls = new Set();
    const seenItems = [];
    const result = [];

    // Priorité absolue aux stations officielles vérifiées (curated)
    for (const st of (curatedList || [])) {
      seenIds.add(st.id);
      const url = getCleanStreamUrl(st.streamUrl);
      if (url) seenUrls.add(url);
      const norm = normalizeForDedup(st.name);
      const country = (st.country || "").toLowerCase().trim();
      if (norm) seenItems.push({ norm, country, id: st.id });
      result.push(st);
    }

    // Ajout des stations dynamiques uniquement si elles ne doublent pas une station officielle
    for (const st of (dynamicList || [])) {
      if (seenIds.has(st.id)) continue;
      const url = getCleanStreamUrl(st.streamUrl);
      if (url && seenUrls.has(url)) continue;

      const norm = normalizeForDedup(st.name);
      const country = (st.country || "").toLowerCase().trim();

      // Vérification de collision de nom dans le même pays
      let isDuplicateName = false;
      if (norm && norm.length >= 4) {
        for (const item of seenItems) {
          const sameCountry = !item.country || !country || item.country === country;
          if (sameCountry) {
            if (item.norm === norm || (item.norm.length >= 6 && norm.length >= 6 && (item.norm.includes(norm) || norm.includes(item.norm)))) {
              isDuplicateName = true;
              break;
            }
          }
        }
      }
      if (isDuplicateName) continue;

      seenIds.add(st.id);
      if (url) seenUrls.add(url);
      if (norm) seenItems.push({ norm, country, id: st.id });
      result.push(st);
    }
    return result;
  }

  function getFilteredList() {
    let list = deduplicateStationList(state.stations, state.apiStations);
    const isSearching = state.searchQuery.trim() !== "";

    // 1. Filtrage par onglet actif (UNIQUEMENT quand aucune recherche n'est en cours)
    if (!isSearching) {
      if (state.activeTab === "home") {
        list = list.filter(st => st.featured || state.favorites.includes(st.id));
      } else if (state.activeTab === "news") {
        list = list.filter(st => st.category === "news");
      } else if (state.activeTab === "culture") {
        list = list.filter(st => st.category === "culture" || st.category === "quran");
      } else if (state.activeTab === "sports") {
        list = list.filter(st => st.category === "sports" || st.category === "comedy");
      } else if (state.activeTab === "explore") {
        if (state.activeContinent !== "all") {
          list = list.filter(st => st.continent === state.activeContinent);
        }
      }
    }

    // 2. Filtrage par Bande d'ondes (FM, AM, WEB, Favoris)
    if (state.selectedBand !== "all") {
      list = list.filter(st => {
        if (state.selectedBand === "FAV") {
          return state.favorites.includes(st.id);
        }
        const band = (st.band || "").toUpperCase();
        const freqNum = st.frequency ? parseFloat(st.frequency) : null;
        if (state.selectedBand === "FM") {
          return band === "FM" || (freqNum !== null && freqNum >= 87 && freqNum <= 108);
        }
        if (state.selectedBand === "AM") {
          return band === "AM" || (freqNum !== null && (freqNum < 87 || freqNum > 108));
        }
        if (state.selectedBand === "WEB") {
          return band === "WEB" || (!st.frequency && band !== "FM" && band !== "AM");
        }
        return true;
      });
    }

    // 3. Filtrage par Pays sélectionné dans le menu déroulant
    if (state.selectedCountry !== "all") {
      const countryFiltered = list.filter(st => (st.country || "").toLowerCase() === state.selectedCountry.toLowerCase());
      // Si une recherche textuelle/fréquence est en cours et que ce pays n'a pas cette station, afficher les résultats mondiaux
      if (isSearching && countryFiltered.length === 0) {
        // conserver list globale
      } else {
        list = countryFiltered;
      }
    }

    // 4. Recherche textuelle, par ville/état/pays/continent et par fréquence FM/AM
    if (isSearching) {
      const q = state.searchQuery.toLowerCase().trim();
      const qClean = q.replace(/['"`]/g, "");
      const loc = (typeof GLOBAL_LOCATION_SYNONYMS !== "undefined" && GLOBAL_LOCATION_SYNONYMS[qClean]) 
        ? GLOBAL_LOCATION_SYNONYMS[qClean] 
        : null;
      const qCorrected = q.replace(/aeokuta/g, "abeokuta").replace(/ketou/g, "kétou").replace(/alaketu/g, "alakétu");
      const qNum = q.replace(',', '.');

      list = list.filter(st => {
        const nameMatch = (st.name || "").toLowerCase().includes(q) || 
                          (st.name || "").toLowerCase().includes(qCorrected) || 
                          (loc && loc.en && (st.name || "").toLowerCase().includes(loc.en.toLowerCase())) ||
                          (loc && loc.fr && (st.name || "").toLowerCase().includes(loc.fr.toLowerCase())) ||
                          (st.name || "").toLowerCase().includes(qNum);
        const cityMatch = (st.city || "").toLowerCase().includes(q) || 
                          (st.city || "").toLowerCase().includes(qCorrected) ||
                          (loc && loc.state && (st.city || "").toLowerCase().includes(loc.state.toLowerCase()));
        const stateMatch = (st.state || "").toLowerCase().includes(q) || 
                           (st.state || "").toLowerCase().includes(qCorrected) ||
                           (loc && loc.state && (st.state || "").toLowerCase().includes(loc.state.toLowerCase()));
        const countryMatch = (st.country || "").toLowerCase().includes(q) || 
                             (st.country || "").toLowerCase().includes(qCorrected) ||
                             (loc && loc.en && (st.country || "").toLowerCase().includes(loc.en.toLowerCase())) ||
                             (loc && loc.fr && (st.country || "").toLowerCase().includes(loc.fr.toLowerCase())) ||
                             (loc && loc.code && (st.code === loc.code || (st.code && st.code.includes(loc.code))));
        const continentMatch = (loc && loc.type === "continent" && loc.continent && st.continent === loc.continent) ||
                               ((qClean === "afrique" || qClean === "africa") && st.continent === "africa") ||
                               ((qClean === "europe") && st.continent === "europe") ||
                               ((qClean === "asie" || qClean === "azie" || qClean === "asia") && st.continent === "asia") ||
                               ((qClean === "amerique" || qClean === "ameriques" || qClean === "america") && st.continent === "americas") ||
                               ((qClean === "oceanie" || qClean === "océanie" || qClean === "oceania") && st.continent === "oceania");
        const genreMatch = (st.genre || "").toLowerCase().includes(q) || 
                           (st.genre || "").toLowerCase().includes(qCorrected);
        const langMatch = (st.language || "").toLowerCase().includes(q);
        // Correspondance numérique directe sur le champ frequency (ex: 95.8, 89.5, 93.9, 94.3, 105.5)
        const freqDirectMatch = st.frequency && (st.frequency.includes(qNum) || qNum.includes(st.frequency));
        // Correspondance sur les chiffres du nom
        const numbersInName = (st.name || "").match(/\d+([.,]\d+)?/g);
        const freqNameMatch = numbersInName && numbersInName.some(num => num.replace(',', '.').includes(qNum));

        return nameMatch || cityMatch || stateMatch || countryMatch || continentMatch || genreMatch || langMatch || freqDirectMatch || freqNameMatch;
      });
    }

    return list;
  }

  function createStationCard(st) {
    const isCurrent = state.currentStation && state.currentStation.id === st.id;
    const isCardPlaying = isCurrent && state.isPlaying;
    const isFav = state.favorites.includes(st.id);
    const fallbackLogo = getRegionalFallbackBadge(st);
    const resolvedLogo = resolveStationLogo(st);
    
    const badgeHtml = st.frequency 
      ? `<span class="card-freq-badge">${st.frequency} ${st.band || 'FM'}</span>` 
      : (st.band ? `<span class="card-band-badge">${st.band}</span>` : '');

    const lockedForUser = isStationLocked(st);
    let trialTagHtml = "";
    const t = TRANSLATIONS[state.lang] || TRANSLATIONS.en;
    if (lockedForUser) {
      const remaining = getStationRemainingSeconds(st.id);
      if (remaining <= 0) {
        trialTagHtml = `<span class="card-trial-badge" style="border-color: #ff5252; color: #ff5252; background: rgba(255, 82, 82, 0.15);">🔒 ${t.trialCardExpired}</span>`;
      } else {
        trialTagHtml = `<span class="card-trial-badge">🔒 ${t.trialCardBadge}</span>`;
      }
    } else if (isSubscriptionActive() && (st.locked || st.id.startsWith("rb_"))) {
      trialTagHtml = `<span class="card-unlocked-badge">📻 ${t.trialUnlocked}</span>`;
    }

    const card = document.createElement("div");
    card.className = `station-card ${isCardPlaying ? "playing" : ""}`;
    const flagFallbackUrl = getFlagFallback(st.code || '📻');
    card.innerHTML = `
      <img class="station-logo" src="${resolvedLogo}" alt="${st.name}" loading="lazy" onerror="this.onerror=null;this.src='${fallbackLogo}';this.onerror=function(){this.src='${flagFallbackUrl}';};"/>
      <div class="station-info">
        <div class="station-name">${st.name}</div>
        <div class="station-origin">
          <span>${st.code}</span>
          <span>${st.country}</span>
        </div>
        <div class="station-tag">${badgeHtml ? badgeHtml + ' • ' : ''}${trialTagHtml ? trialTagHtml + ' • ' : ''}${st.genre} • ${st.language}</div>
      </div>
      <div class="sound-wave">
        <div class="sound-wave-bar"></div>
        <div class="sound-wave-bar"></div>
        <div class="sound-wave-bar"></div>
        <div class="sound-wave-bar"></div>
      </div>
      <div class="card-actions">
        <button class="card-fav-btn ${isFav ? 'active' : ''}" data-id="${st.id}" title="${isFav ? t.favRemoveTitle : t.favAddTitle}" aria-label="${t.favorites}">
          ${isFav ? '★' : '☆'}
        </button>
        <button class="card-play-action" aria-label="Play">
          ${isCardPlaying ? "⏸" : "▶"}
        </button>
      </div>
    `;

    const logoImg = card.querySelector(".station-logo");
    if (logoImg) {
      const handleImgError = function() {
        const flagFallback = getFlagFallback(st.code || '📻');
        if (fallbackLogo && !logoImg.src.endsWith(fallbackLogo)) {
          logoImg.src = fallbackLogo;
          logoImg.addEventListener("error", function() {
            logoImg.src = flagFallback;
          }, { once: true });
        } else {
          logoImg.src = flagFallback;
        }
      };
      logoImg.addEventListener("error", handleImgError, { once: true });
      if (logoImg.complete && logoImg.naturalWidth === 0) {
        handleImgError();
      }
    }

    const favBtn = card.querySelector(".card-fav-btn");
    if (favBtn) {
      favBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavorite(st);
      });
    }

    card.addEventListener("click", () => {
      if (isCurrent) {
        togglePlayback();
      } else {
        startPlayback(st, false);
      }
    });

    return card;
  }

  function renderFavoritesSection() {
    if (!favoritesSection || !favoritesGrid) return;
    const isHome = state.activeTab === "home";
    const noSearch = state.searchQuery.trim() === "";
    const noBand = state.selectedBand === "all";
    const noCountry = state.selectedCountry === "all";

    // Affichage dédié et proéminent en haut de l'accueil dès que le Pionnier a des favoris
    if (isHome && noSearch && noBand && noCountry && state.favorites.length > 0) {
      favoritesSection.style.display = "block";
      favoritesGrid.innerHTML = "";

      const allStations = [...state.stations, ...state.apiStations];
      const favList = [];
      state.favorites.forEach(favId => {
        const found = allStations.find(s => s.id === favId);
        if (found && !favList.some(x => x.id === found.id)) {
          favList.push(found);
        }
      });

      if (favoritesCountBadge) {
        const unit = favList.length > 1 ? tStr("favCountPlural") : tStr("favCountSingle");
        favoritesCountBadge.textContent = `${favList.length} ${unit}`;
      }

      favList.forEach(st => {
        favoritesGrid.appendChild(createStationCard(st));
      });
    } else {
      favoritesSection.style.display = "none";
    }
  }

  function renderStations() {
    updateSectionTitle();
    renderFavoritesSection();
    const list = getFilteredList();
    stationsGrid.innerHTML = "";
    const t = TRANSLATIONS[state.lang] || TRANSLATIONS.en;

    // Cold 1st visit before Edge CDN catalog arrives: show discreet dark shimmer skeletons (zero spinner/flash)
    if (state.catalogLoading && list.length === 0) {
      totalCountEl.textContent = "";
      if (showMoreCatalogBtn) showMoreCatalogBtn.style.display = "none";
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 6; i++) {
        const sk = document.createElement("div");
        sk.className = "station-skeleton-card";
        frag.appendChild(sk);
      }
      stationsGrid.appendChild(frag);
      return;
    }

    totalCountEl.textContent = `${list.length} ${t.onlineCount}`;

    if (list.length === 0) {
      if (showMoreCatalogBtn) showMoreCatalogBtn.style.display = "none";
      const isFavMode = state.selectedBand === "FAV";
      stationsGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 50px 20px; color: var(--text-muted);">
          <div style="font-size: 48px; margin-bottom: 12px;">${isFavMode ? "⭐" : "📻"}</div>
          <p style="font-size: 1.1rem;">${isFavMode ? t.noFavoritesYet : t.noResults}</p>
        </div>
      `;
      return;
    }

    // Windowed DOM rendering for instant mobile paint
    const toDisplay = list.slice(0, state.visibleCount);
    const frag = document.createDocumentFragment();
    toDisplay.forEach(st => {
      frag.appendChild(createStationCard(st));
    });
    stationsGrid.appendChild(frag);

    if (showMoreCatalogBtn) {
      const remaining = list.length - toDisplay.length;
      if (remaining > 0) {
        showMoreCatalogBtn.style.display = "inline-flex";
        showMoreCatalogBtn.textContent = tStr("showMoreStations", { count: remaining });
      } else {
        showMoreCatalogBtn.style.display = "none";
      }
    }
  }

  if (showMoreCatalogBtn) {
    showMoreCatalogBtn.addEventListener("click", () => {
      state.visibleCount += 36;
      renderStations();
    });
  }

  // ============================================================
  // RADIORA PREMIUM ACCESS PASS & 3-MINUTE PREVIEW MANAGEMENT
  // ============================================================
  function isStationLocked(station) {
    if (!station) return false;
    if (isSubscriptionActive()) return false;
    return station.locked === true || station.id.startsWith("rb_");
  }

  function getStationRemainingSeconds(stId) {
    if (isSubscriptionActive()) return 999999;
    if (!stId) return 180;
    if (state.stationTrials[stId] === undefined) {
      return 180;
    }
    return Math.max(0, state.stationTrials[stId]);
  }

  function formatTrialTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  function startTrialCountdown(station) {
    stopTrialCountdown();
    if (isSubscriptionActive()) {
      if (trialCountdownBadge) {
        trialCountdownBadge.style.display = "inline-flex";
        trialCountdownBadge.style.color = "var(--pi-gold)";
        trialCountdownBadge.style.borderColor = "var(--pi-gold)";
        trialCountdownBadge.style.background = "rgba(230, 184, 76, 0.15)";
        const remDays = getSubscriptionRemainingDays();
        trialCountdownBadge.textContent = remDays === Infinity
          ? `👑 ${tStr("vipLifetimeBadge")}`
          : `📻 ${tStr("unlockedDaysShort", { days: remDays })}`;
      }
      return;
    }

    if (!isStationLocked(station)) {
      if (trialCountdownBadge) trialCountdownBadge.style.display = "none";
      return;
    }

    const stId = station.id;
    let remaining = getStationRemainingSeconds(stId);

    if (trialCountdownBadge) {
      trialCountdownBadge.style.display = "inline-flex";
      trialCountdownBadge.style.color = "var(--pi-gold)";
      trialCountdownBadge.style.borderColor = "var(--pi-gold)";
      trialCountdownBadge.style.background = "rgba(243, 180, 63, 0.18)";
      trialCountdownBadge.textContent = `⏳ ${tStr("trialBadge")}: ${formatTrialTime(remaining)}`;
    }

    state.trialHeartbeatSeconds = 0;
    state.trialTimerInterval = setInterval(() => {
      if (!state.isPlaying || state.audio.paused || state.audio.ended) return;

      remaining--;
      state.trialHeartbeatSeconds++;
      state.stationTrials[stId] = remaining;
      localStorage.setItem("radiora_station_trials", JSON.stringify(state.stationTrials));

      if (trialCountdownBadge) {
        trialCountdownBadge.textContent = `⏳ ${tStr("trialBadge")}: ${formatTrialTime(remaining)}`;
      }

      // Sync elapsed preview time with server every 15s (or on expiration)
      if (state.sessionToken && (state.trialHeartbeatSeconds >= 15 || remaining <= 0)) {
        const delta = state.trialHeartbeatSeconds;
        state.trialHeartbeatSeconds = 0;
        fetch("/api/stream-access", {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ stationId: stId, action: "heartbeat", elapsedSeconds: delta })
        }).catch(() => {});
      }

      if (remaining <= 0) {
        stopTrialCountdown();
        handleTrialExpiration(station);
      }
    }, 1000);
  }

  function stopTrialCountdown() {
    if (state.trialTimerInterval) {
      clearInterval(state.trialTimerInterval);
      state.trialTimerInterval = null;
    }
  }

  function handleTrialExpiration(station) {
    state.audio.pause();
    state.isPlaying = false;
    masterPlayIcon.textContent = "▶";
    updatePlayerStatusUI();
    if (trialCountdownBadge) {
      trialCountdownBadge.textContent = `🔒 ${tStr("trialExpired")}`;
    }
    showToast(tStr("trialExpiredToast"));
    openReceiverModal();
  }

  function isSubscriptionActive() {
    if (state.subscription) {
      if (state.subscription.planId === "plan_vip") return true;
      if (state.subscription.expiresAt) {
        return Date.now() < state.subscription.expiresAt;
      }
    }
    return Boolean(
      state.isReceiverActivated &&
      localStorage.getItem("radiora_receiver_txid") &&
      !localStorage.getItem("radiora_receiver_txid").startsWith("sim_")
    );
  }

  function getSubscriptionRemainingDays() {
    if (!isSubscriptionActive()) return 0;
    if (state.subscription && state.subscription.planId === "plan_vip") return Infinity;
    if (state.subscription && state.subscription.expiresAt) {
      const diff = state.subscription.expiresAt - Date.now();
      return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }
    return Infinity;
  }

  function selectSubscriptionPlan(planId) {
    if (!SUBSCRIPTION_PLANS[planId]) return;
    state.selectedPlanId = planId;
    const plan = SUBSCRIPTION_PLANS[planId];

    if (subscriptionPlansGrid) {
      const cards = subscriptionPlansGrid.querySelectorAll(".sub-plan-card");
      cards.forEach(c => {
        if (c.getAttribute("data-plan") === planId) {
          c.classList.add("selected");
        } else {
          c.classList.remove("selected");
        }
      });
    }

    if (payBtnLabel) {
      payBtnLabel.textContent = tStr(plan.btnKey);
    }
  }

  if (subscriptionPlansGrid) {
    subscriptionPlansGrid.addEventListener("click", (e) => {
      const card = e.target.closest(".sub-plan-card");
      if (card) {
        const pId = card.getAttribute("data-plan");
        if (pId) selectSubscriptionPlan(pId);
      }
    });
  }

  function openReceiverModal() {
    if (state.subscription && state.subscription.planId === "plan_vip") {
      showToast(`👑 ${tStr("vipAlreadyActiveToast")}`);
      return;
    }
    selectSubscriptionPlan(state.selectedPlanId || "plan_1y");
    if (receiverModal) receiverModal.classList.add("active");
  }

  function closeReceiverModal() {
    if (receiverModal) receiverModal.classList.remove("active");
  }

  function updateReceiverLicenseUI() {
    const active = isSubscriptionActive();
    const remainingDays = getSubscriptionRemainingDays();

    if (headerReceiverBadge) {
      if (active) {
        headerReceiverBadge.style.display = "inline-flex";
        if (remainingDays === Infinity) {
          headerReceiverBadge.innerHTML = `<span>👑</span> <span>${escapeHtml(tStr("vipLifetimeBadge"))}</span>`;
          headerReceiverBadge.style.borderColor = "var(--pi-gold)";
        } else {
          headerReceiverBadge.innerHTML = `<span>⚡</span> <span>${escapeHtml(tStr("passDaysShort", { days: remainingDays }))}</span>`;
          headerReceiverBadge.style.borderColor = "var(--pi-gold)";
        }
      } else {
        headerReceiverBadge.style.display = "none";
      }
    }

    if (receiverSettingStatusText) {
      if (active) {
        if (remainingDays === Infinity) {
          receiverSettingStatusText.textContent = `👑 ${tStr("vipActiveSetting")}`;
        } else {
          receiverSettingStatusText.textContent = `✅ ${tStr("passActiveSetting", { days: remainingDays })}`;
        }
      } else {
        receiverSettingStatusText.textContent = tStr("receiverActivateBtn");
      }
    }

    if (active && trialCountdownBadge) {
      trialCountdownBadge.style.display = "inline-flex";
      trialCountdownBadge.style.color = "var(--pi-gold)";
      trialCountdownBadge.style.borderColor = "var(--pi-gold)";
      trialCountdownBadge.style.background = "rgba(230, 184, 76, 0.15)";
      trialCountdownBadge.textContent = remainingDays === Infinity
        ? `👑 ${tStr("vipLifetimeBadge")}`
        : `📻 ${tStr("unlockedDaysShort", { days: remainingDays })}`;
    }
  }

  function completeReceiverActivation(txid, planId) {
    const chosenPlan = SUBSCRIPTION_PLANS[planId || state.selectedPlanId] || SUBSCRIPTION_PLANS.plan_1y;
    const now = Date.now();
    let expiresAt = null;

    if (chosenPlan.durationDays > 0) {
      const currentExpiry = (state.subscription && state.subscription.expiresAt && state.subscription.expiresAt > now)
        ? state.subscription.expiresAt
        : now;
      expiresAt = currentExpiry + (chosenPlan.durationDays * 24 * 60 * 60 * 1000);
    }

    const planDisplayName = state.lang === "fr" ? chosenPlan.nameFr : chosenPlan.nameEn;
    const subData = {
      planId: chosenPlan.id,
      planName: planDisplayName,
      pricePi: chosenPlan.pricePi,
      txid: txid,
      activatedAt: now,
      expiresAt: expiresAt
    };

    state.subscription = subData;
    state.isReceiverActivated = true;
    localStorage.setItem("radiora_subscription", JSON.stringify(subData));
    localStorage.setItem("radiora_receiver_activated", "true");
    if (txid) {
      localStorage.setItem("radiora_receiver_txid", txid);
    }

    stopTrialCountdown();
    closeReceiverModal();
    updateReceiverLicenseUI();
    renderStations();

    const successMsg = chosenPlan.durationDays === 0
      ? `👑 ${tStr("passActivatedVip")}`
      : `📻 ${tStr("passActivatedDays", { plan: planDisplayName, days: chosenPlan.durationDays })}`;
    showToast(successMsg);

    if (state.currentStation && !state.isPlaying) {
      startPlayback(state.currentStation, false);
    }
  }

  function handleReceiverPayment() {
    const chosenPlan = SUBSCRIPTION_PLANS[state.selectedPlanId || "plan_1y"];

    if (state.subscription && state.subscription.planId === "plan_vip") {
      showToast(`👑 ${tStr("vipAlreadyActiveToast")}`);
      closeReceiverModal();
      return;
    }

    if (!window.Pi) {
      closeReceiverModal();
      openAuthGateModal();
      showToast(tStr("openInPiBrowserPay"), "error");
      return;
    }

    if (!state.pioneerUser) {
      if (state.authInFlight) return;
      handlePiLogin(() => executePiPayment(chosenPlan));
      return;
    }

    executePiPayment(chosenPlan);
  }

  function executePiPayment(plan) {
    if (!window.Pi || !window.Pi.createPayment) {
      showToast(tStr("openInPiBrowserPay"), "error");
      return;
    }

    const currentPlan = plan || SUBSCRIPTION_PLANS[state.selectedPlanId || "plan_1y"];
    showToast(tStr("paymentOpeningWallet", { amount: currentPlan.pricePi }));

    try {
      window.Pi.createPayment({
        amount: currentPlan.pricePi,
        memo: currentPlan.memo,
        metadata: {
          type: "radiora_subscription",
          plan_id: currentPlan.id,
          plan_name: currentPlan.nameEn,
          amount_pi: currentPlan.pricePi,
          duration_days: currentPlan.durationDays,
          app: "Radiora",
          user_uid: state.pioneerUser ? state.pioneerUser.uid : "pioneer"
        }
      }, {
        onReadyForServerApproval: function(paymentId) {
          console.log(`[Radiora Payment] Approving (3x retry): ${paymentId}`);
          fetchWithRetry("/api/pi/approve", {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ paymentId: paymentId, planId: currentPlan.id })
          }, 3)
          .then(function(res) { return res.json().then(function(d) { return { ok: res.ok, status: res.status, data: d }; }); })
          .then(function(r) {
            if (!r.ok || (r.data && r.data.error)) {
              console.warn("[Radiora Payment] Approval failed:", r.status, r.data);
              const code = r.data && r.data.code ? ` ${r.data.code}` : "";
              showToast(`${tStr("paymentApprovalFailed")} (${r.status}${code})`, "error");
            }
          })
          .catch(function(err) {
            console.error("[Radiora Payment] Approval network error:", err);
            showToast(tStr("paymentApprovalFailed"), "error");
          });
        },
        onReadyForServerCompletion: function(paymentId, txid) {
          console.log(`[Radiora Payment] Completing (3x retry): ${paymentId}`);
          fetchWithRetry("/api/pi/complete", {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({ paymentId: paymentId, txid: txid, planId: currentPlan.id })
          }, 3)
          .then(function(res) {
            if (!res.ok) throw new Error("Server completion failed");
            return res.json();
          })
          .then(function(data) {
            if (data && data.entitlement) {
              syncServerEntitlement(data.entitlement);
            }
            completeReceiverActivation(txid, currentPlan.id);
            fetchNotifications();
          })
          .catch(function(err) {
            console.error("[Radiora Payment] Completion verification error:", err);
            showToast(tStr("paymentServerError"), "error");
          });
        },
        onCancel: function(paymentId) {
          console.log("[Radiora Payment] Cancelled by user:", paymentId);
          showToast(tStr("paymentCancelled"));
        },
        onError: function(error) {
          console.error("[Radiora Payment] Pi SDK error:", error);
          showToast(`${tStr("paymentErrorPrefix")} ${error ? (error.message || "Transaction failed") : "Transaction failed"}`, "error");
        }
      });
    } catch (err) {
      console.error("[Radiora Payment] createPayment exception:", err);
      showToast(`${tStr("paymentErrorPrefix")} ${err.message || err}`, "error");
    }
  }

  function syncServerEntitlement(ent) {
    if (!ent || !ent.active) return;
    const plan = SUBSCRIPTION_PLANS[ent.planId] || SUBSCRIPTION_PLANS.plan_1y;
    const subData = {
      planId: plan.id,
      planName: state.lang === "fr" ? plan.nameFr : plan.nameEn,
      pricePi: plan.pricePi,
      txid: ent.txid || localStorage.getItem("radiora_receiver_txid") || "verified",
      activatedAt: Date.now(),
      expiresAt: ent.isLifetime ? null : ent.expiresAt
    };
    state.subscription = subData;
    state.isReceiverActivated = true;
    localStorage.setItem("radiora_subscription", JSON.stringify(subData));
    localStorage.setItem("radiora_receiver_activated", "true");
    if (subData.txid) localStorage.setItem("radiora_receiver_txid", subData.txid);
    updateReceiverLicenseUI();
    renderStations();
    if (typeof renderFavoritesSection === "function") renderFavoritesSection();
  }

  // ============================================================
  // 4. DUAL-STREAM AUDIO ENGINE & SERVER-VERIFIED STREAM ACCESS
  // ============================================================
  async function startPlayback(station, useFallback = false) {
    if (!state.pioneerUser) {
      state.pendingStationToPlay = station;
      openAuthGateModal();
      return;
    }

    let resolvedStreamUrl = useFallback && station.fallbackUrl ? station.fallbackUrl : station.streamUrl;

    // Server-side verification for premium locked stations (or when public payload omits streamUrl)
    if (station.locked || !resolvedStreamUrl || station.id.startsWith("rb_")) {
      if (!state.sessionToken && isStationLocked(station) && getStationRemainingSeconds(station.id) <= 0) {
        handleTrialExpiration(station);
        return;
      }

      if (state.sessionToken) {
        if (playerBar) playerBar.classList.remove("hidden");
        playerStationTitle.textContent = station.name;
        playerStatusText.textContent = tStr("verifyingStream");
        playerStatusIndicator.className = "player-status-indicator buffering";

        try {
          const accessRes = await fetchWithRetry("/api/stream-access", {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({
              stationId: station.id,
              action: "resolve",
              externalStreamUrl: station.streamUrl || ""
            })
          }, 2);

          const accessData = await accessRes.json();
          if (!accessRes.ok || !accessData.allowed) {
            if (!state.currentStation && playerBar) playerBar.classList.add("hidden");
            if (accessData && accessData.code === "PASS_REQUIRED") {
              state.stationTrials[station.id] = 0;
              localStorage.setItem("radiora_station_trials", JSON.stringify(state.stationTrials));
              handleTrialExpiration(station);
              return;
            }
            if (accessRes.status === 401) {
              state.pendingStationToPlay = station;
              openAuthGateModal();
              return;
            }
          } else {
            if (accessData.entitlement && accessData.entitlement.active) {
              syncServerEntitlement(accessData.entitlement);
            }
            if (typeof accessData.remainingSeconds === "number") {
              state.stationTrials[station.id] = accessData.remainingSeconds;
              localStorage.setItem("radiora_station_trials", JSON.stringify(state.stationTrials));
            }
            station.streamUrl = accessData.streamUrl || station.streamUrl;
            station.fallbackUrl = accessData.fallbackUrl || station.fallbackUrl || station.streamUrl;
            resolvedStreamUrl = useFallback && station.fallbackUrl ? station.fallbackUrl : station.streamUrl;
          }
        } catch (err) {
          console.warn("[Radiora] Stream access check warning:", err.message);
        }
      }
    }

    if (isStationLocked(station)) {
      const remaining = getStationRemainingSeconds(station.id);
      if (!isSubscriptionActive() && remaining <= 0) {
        handleTrialExpiration(station);
        return;
      }
      startTrialCountdown(station);
    } else {
      stopTrialCountdown();
      if (trialCountdownBadge) trialCountdownBadge.style.display = "none";
    }

    if (!resolvedStreamUrl) {
      if (!state.currentStation && playerBar) playerBar.classList.add("hidden");
      showToast(tStr("streamDeniedPass"), "error");
      openReceiverModal();
      return;
    }

    state.currentStation = station;
    state.isFallback = useFallback;
    state.isPlaying = true;
    state.retryCount = 0;
    syncPlayerBarVisibility();

    const streamToLoad = resolvedStreamUrl;
    const fallbackLogo = getRegionalFallbackBadge(station);
    const resolvedLogo = resolveStationLogo(station);

    playerStationTitle.textContent = station.name;
    playerThumb.src = resolvedLogo;
    playerThumb.onerror = () => { playerThumb.src = fallbackLogo; playerThumb.onerror = null; };
    playerStatusText.textContent = TRANSLATIONS[state.lang].buffering;
    playerStatusIndicator.className = "player-status-indicator buffering";
    masterPlayIcon.textContent = "⏸";

    if (state.hls) {
      state.hls.destroy();
      state.hls = null;
    }

    const isHls = streamToLoad.includes(".m3u8");

    if (isHls && window.Hls && Hls.isSupported()) {
      state.hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      state.hls.loadSource(streamToLoad);
      state.hls.attachMedia(state.audio);
      state.hls.on(Hls.Events.MANIFEST_PARSED, () => {
        state.audio.play().catch(triggerFallbackOrRetry);
      });
      state.hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) triggerFallbackOrRetry();
      });
    } else {
      state.audio.src = streamToLoad;
      state.audio.load();
      state.audio.play().catch(triggerFallbackOrRetry);
    }

    startWatchdog();
    applyVolumeSettings();
    updateMediaSession(station);
    updateLiveChatListeningStation();
    if (state.activeTab === "livechat" && (state.chatScope === "station" || state.chatScope === "region")) {
      fetchLiveChatFromServer();
    }
    renderStations();
  }

  function syncPlayerBarVisibility() {
    const hasStation = Boolean(state.currentStation);
    const minimized = hasStation && state.playerMinimized;
    if (playerBar) {
      playerBar.classList.toggle("hidden", !hasStation || minimized);
    }
    if (miniAudioStrip) {
      miniAudioStrip.style.display = minimized ? "flex" : "none";
      if (miniAudioTitle && state.currentStation) {
        const freq = state.currentStation.frequency ? ` (${state.currentStation.frequency})` : "";
        miniAudioTitle.textContent = `${state.currentStation.code || "📻"} ${state.currentStation.name}${freq}`;
      }
      if (miniPlayBtn) miniPlayBtn.textContent = state.isPlaying ? "⏸" : "▶";
      if (miniAudioDot) miniAudioDot.classList.toggle("paused", !state.isPlaying);
    }
    requestAnimationFrame(fitChatPanelHeight);
  }

  function stopAndCloseStation(silent = false) {
    clearInterval(state.watchdogInterval);
    clearTimeout(state.retryTimeout);
    stopTrialCountdown();

    if (state.hls) {
      try { state.hls.destroy(); } catch {}
      state.hls = null;
    }

    try {
      state.audio.pause();
      state.audio.removeAttribute("src");
      state.audio.load();
    } catch {}

    state.currentStation = null;
    state.isPlaying = false;
    state.isFallback = false;
    state.retryCount = 0;
    state.playerMinimized = false;

    if (masterPlayIcon) masterPlayIcon.textContent = "▶";
    if (playerStationTitle) playerStationTitle.textContent = "Radiora";
    if (playerThumb) playerThumb.src = "icon-192.png";
    if (trialCountdownBadge) trialCountdownBadge.style.display = "none";
    syncPlayerBarVisibility();

    if ("mediaSession" in navigator) {
      try { navigator.mediaSession.playbackState = "none"; } catch {}
    }

    updatePlayerStatusUI();
    renderStations();
    if (state.activeTab === "livechat" && (state.chatScope === "station" || state.chatScope === "region")) {
      renderLiveChatMessages();
    }
    if (!silent) {
      showToast(tStr("stationClosedToast"));
    }
  }

  function togglePlayback() {
    if (!state.pioneerUser) {
      if (!state.currentStation) {
        const list = getFilteredList();
        if (list.length > 0) state.pendingStationToPlay = list[0];
      } else {
        state.pendingStationToPlay = state.currentStation;
      }
      openAuthGateModal();
      return;
    }

    if (!state.currentStation) {
      const list = getFilteredList();
      if (list.length > 0) startPlayback(list[0], false);
      return;
    }

    if (isStationLocked(state.currentStation)) {
      const remaining = getStationRemainingSeconds(state.currentStation.id);
      if (!isSubscriptionActive() && remaining <= 0) {
        handleTrialExpiration(state.currentStation);
        return;
      }
    }

    if (state.isPlaying) {
      state.audio.pause();
      state.isPlaying = false;
      masterPlayIcon.textContent = "▶";
      updatePlayerStatusUI();
      stopTrialCountdown();
    } else {
      state.audio.play().then(() => {
        state.isPlaying = true;
        masterPlayIcon.textContent = "⏸";
        updatePlayerStatusUI();
        if (isStationLocked(state.currentStation)) {
          startTrialCountdown(state.currentStation);
        }
      }).catch(triggerFallbackOrRetry);
    }
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = state.isPlaying ? "playing" : "paused";
    }
    renderStations();
  }

  function triggerFallbackOrRetry() {
    if (!state.currentStation) return;
    console.warn("Échec du flux actuel:", state.currentStation.name);

    if (!state.isFallback && state.currentStation && state.currentStation.fallbackUrl && state.currentStation.fallbackUrl !== state.currentStation.streamUrl) {
      console.log("Basculement automatique sur le flux miroir de secours...");
      playerStatusText.textContent = TRANSLATIONS[state.lang].streamError;
      startPlayback(state.currentStation, true);
      return;
    }

    if (state.retryCount < 3) {
      state.retryCount++;
      playerStatusText.textContent = `${TRANSLATIONS[state.lang].reconnecting} (${state.retryCount}/3)`;
      playerStatusIndicator.className = "player-status-indicator buffering";
      
      clearTimeout(state.retryTimeout);
      state.retryTimeout = setTimeout(() => {
        startPlayback(state.currentStation, state.isFallback);
      }, 1500 * state.retryCount);
    } else {
      state.isPlaying = false;
      masterPlayIcon.textContent = "▶";
      playerStatusText.textContent = "⚠️ " + TRANSLATIONS[state.lang].streamError;
      playerStatusIndicator.className = "player-status-indicator stopped";
      renderStations();
    }
  }

  function startWatchdog() {
    clearInterval(state.watchdogInterval);
    state.watchdogInterval = setInterval(() => {
      if (state.isPlaying && state.audio.paused && !state.audio.ended && state.audio.readyState > 0) {
        console.log("Watchdog: reprise automatique...");
        state.audio.play().catch(() => {});
      }
    }, 4000);
  }

  state.audio.addEventListener("playing", () => {
    state.isPlaying = true;
    state.retryCount = 0;
    masterPlayIcon.textContent = "⏸";
    updatePlayerStatusUI();
    renderStations();
  });

  state.audio.addEventListener("pause", () => {
    if (!state.isPlaying) {
      masterPlayIcon.textContent = "▶";
      updatePlayerStatusUI();
      renderStations();
    }
  });

  state.audio.addEventListener("waiting", () => {
    playerStatusText.textContent = TRANSLATIONS[state.lang].buffering;
    playerStatusIndicator.className = "player-status-indicator buffering";
  });

  function updatePlayerStatusUI() {
    const t = TRANSLATIONS[state.lang];
    if (!state.currentStation) {
      playerStatusText.textContent = t.selectStation;
      playerStatusIndicator.className = "player-status-indicator stopped";
    } else if (state.isPlaying) {
      playerStatusText.textContent = `${t.nowPlaying} • ${state.currentStation.country}`;
      playerStatusIndicator.className = "player-status-indicator";
    } else {
      playerStatusText.textContent = t.stopped;
      playerStatusIndicator.className = "player-status-indicator stopped";
    }
    updateLiveChatListeningStation();
    syncPlayerBarVisibility();
  }

  // ============================================================
  // 5. MINUTEUR DE SOMMEIL (SLEEP TIMER)
  // ============================================================
  timerButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      timerButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const minutes = parseInt(btn.getAttribute("data-minutes"), 10);
      setSleepTimer(minutes);
    });
  });

  function setSleepTimer(minutes) {
    clearInterval(state.sleepTimerInterval);
    if (minutes === 0) {
      state.sleepTimerSeconds = 0;
      timerCountdownBadge.textContent = "";
      return;
    }

    state.sleepTimerSeconds = minutes * 60;
    updateTimerBadge();

    state.sleepTimerInterval = setInterval(() => {
      state.sleepTimerSeconds--;
      if (state.sleepTimerSeconds <= 0) {
        clearInterval(state.sleepTimerInterval);
        if (state.isPlaying) togglePlayback();
        timerCountdownBadge.textContent = "";
        timerButtons.forEach(b => b.classList.remove("active"));
        document.querySelector('.timer-btn[data-minutes="0"]').classList.add("active");
      } else {
        updateTimerBadge();
      }
    }, 1000);
  }

  function updateTimerBadge() {
    const mins = Math.floor(state.sleepTimerSeconds / 60);
    const secs = state.sleepTimerSeconds % 60;
    timerCountdownBadge.textContent = `⏱️ ${mins}m ${secs < 10 ? "0" : ""}${secs}s`;
  }

  // ============================================================
  // 6. PI AUTH (authInFlight + SPINNER + AVATAR + pi:// LINK + NOTIF BELL)
  // ============================================================
  function getUserInitials(username) {
    const clean = String(username || "PI").replace(/^@/, "").trim();
    if (!clean) return "PI";
    const parts = clean.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }

  function renderAvatarInto(container, user) {
    if (!container || !user) return;
    if (user.avatarDataUrl && typeof user.avatarDataUrl === "string" && user.avatarDataUrl.startsWith("data:image/")) {
      container.innerHTML = `<img src="${user.avatarDataUrl}" alt="${escapeHtml(user.username || 'Pioneer')}" />`;
    } else {
      container.textContent = getUserInitials(user.username);
    }
  }

  function isInsidePiBrowser() {
    return /PiBrowser/i.test(navigator.userAgent || "") ||
      window.location.hostname.endsWith(".pinet.com") ||
      window.location.hostname.includes("sandbox.minepi.com");
  }

  function updatePiBrowserDeepLink() {
    const sub = (state.pinetSubdomain || "radiora").replace(/[^a-z0-9-]/gi, "") || "radiora";
    const piDeepLink = `pi://${sub}.pinet.com`;
    if (openPiBrowserLink) {
      openPiBrowserLink.href = piDeepLink;
    }
    const outsidePi = !isInsidePiBrowser();
    if (openPiBrowserLink) openPiBrowserLink.style.display = outsidePi ? "flex" : "none";
    if (openPiBrowserNote) openPiBrowserNote.style.display = outsidePi ? "block" : "none";
    // Outside Pi Browser (PC / Pi Desktop SoloHost): show QR code, hide the native sign-in button
    if (authQrBlock) authQrBlock.style.display = outsidePi ? "block" : "none";
    if (authGateConnectBtn) authGateConnectBtn.style.display = outsidePi ? "none" : "flex";
    if (outsidePi && authQrImg) {
      const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&data=${encodeURIComponent(piDeepLink)}`;
      if (authQrImg.getAttribute("src") !== qrSrc) authQrImg.setAttribute("src", qrSrc);
    }
  }

  function updateAuthUI() {
    document.body.classList.toggle("user-signed-in", Boolean(state.pioneerUser));
    if (state.pioneerUser) {
      authBtn.className = "auth-btn connected";
      if (authLiveDot) authLiveDot.style.display = "none";
      if (authSpinner) authSpinner.style.display = "none";
      if (authAvatar) {
        authAvatar.style.display = "inline-flex";
        renderAvatarInto(authAvatar, state.pioneerUser);
      }
      authBtnText.textContent = `@${state.pioneerUser.username || "Pioneer"}`;
      disconnectBtn.style.display = "inline-flex";
      if (notifBellWrapper) notifBellWrapper.style.display = "inline-flex";
    } else {
      authBtn.className = "auth-btn disconnected";
      if (authLiveDot) authLiveDot.style.display = state.authInFlight ? "none" : "inline-block";
      if (authSpinner) authSpinner.style.display = state.authInFlight ? "inline-block" : "none";
      if (authAvatar) authAvatar.style.display = "none";
      authBtnText.textContent = state.authInFlight ? tStr("connectingPi") : tStr("connectPi");
      disconnectBtn.style.display = "none";
      if (notifBellWrapper) notifBellWrapper.style.display = "none";
      if (notifDropdown) notifDropdown.classList.remove("open");
    }
    updatePiBrowserDeepLink();
  }

  function setAuthLoadingState(isLoading) {
    state.authInFlight = isLoading;
    if (authBtn) {
      authBtn.classList.toggle("loading", isLoading);
      authBtn.disabled = isLoading;
    }
    if (authLiveDot) authLiveDot.style.display = isLoading ? "none" : (state.pioneerUser ? "none" : "inline-block");
    if (authSpinner) authSpinner.style.display = isLoading ? "inline-block" : "none";
    if (authBtnText && isLoading) authBtnText.textContent = tStr("connectingPi");

    if (authGateConnectBtn) {
      authGateConnectBtn.classList.toggle("loading", isLoading);
      authGateConnectBtn.disabled = isLoading;
    }
    if (authGateSpinner) authGateSpinner.style.display = isLoading ? "inline-block" : "none";
    if (authGateIcon) authGateIcon.style.display = isLoading ? "none" : "inline";
    if (authGateBtnLabel) {
      authGateBtnLabel.textContent = isLoading ? tStr("connectingPi") : tStr("authGateBtn");
    }
    if (!isLoading) {
      updateAuthUI();
    }
  }

  function openAuthGateModal() {
    updatePiBrowserDeepLink();
    if (authGateModal) authGateModal.style.display = "flex";
  }

  function closeAuthGateModal() {
    if (authGateModal) authGateModal.style.display = "none";
  }

  function openProfileModal() {
    if (!state.pioneerUser || !profileModal) return;
    if (profileUsernameDisplay) {
      profileUsernameDisplay.textContent = `@${state.pioneerUser.username || "Pioneer"}`;
    }
    renderAvatarInto(profileAvatarPreview, state.pioneerUser);
    if (removeAvatarBtn) {
      removeAvatarBtn.style.display = state.pioneerUser.avatarDataUrl ? "flex" : "none";
    }
    profileModal.style.display = "flex";
  }

  function closeProfileModal() {
    if (profileModal) profileModal.style.display = "none";
  }

  async function saveProfileAvatar(avatarDataUrl) {
    if (!state.pioneerUser) return;
    try {
      if (state.sessionToken) {
        const res = await fetchWithRetry("/api/profile", {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ avatarDataUrl })
        }, 2);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Upload failed");
        }
      }
      state.pioneerUser.avatarDataUrl = avatarDataUrl;
      localStorage.setItem("radiora_user", JSON.stringify(state.pioneerUser));
      updateAuthUI();
      renderAvatarInto(profileAvatarPreview, state.pioneerUser);
      if (removeAvatarBtn) {
        removeAvatarBtn.style.display = avatarDataUrl ? "flex" : "none";
      }
      showToast(avatarDataUrl ? tStr("profileSaved") : tStr("profileRemoved"));
    } catch (err) {
      console.warn("[Radiora Profile] Avatar update error:", err.message);
      showToast(tStr("profileUploadError"), "error");
    }
  }

  function resizeImageToAvatarDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(png|jpeg|webp)$/i.test(file.type)) {
        reject(new Error("Unsupported image type"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image"));
        img.onload = () => {
          const size = 160;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // Personal Notification Bell (strictly isolated per pioneer_uid)
  async function fetchNotifications() {
    if (!state.pioneerUser || !state.sessionToken) return;
    try {
      const res = await fetch("/api/notifications", {
        method: "GET",
        headers: getAuthHeaders()
      });
      if (!res.ok) return;
      const data = await res.json();
      state.notifications = Array.isArray(data.notifications) ? data.notifications : [];
      state.unreadNotifications = Number(data.unreadCount || 0);
      renderNotificationsUI();
    } catch {
      // Non-blocking
    }
  }

  function renderNotificationsUI() {
    if (notifBadge) {
      if (state.unreadNotifications > 0) {
        notifBadge.style.display = "inline-flex";
        notifBadge.textContent = state.unreadNotifications > 9 ? "9+" : String(state.unreadNotifications);
      } else {
        notifBadge.style.display = "none";
      }
    }

    if (!notifList) return;
    if (!state.notifications.length) {
      notifList.innerHTML = `<div class="notif-empty">${escapeHtml(tStr("notifEmpty"))}</div>`;
      return;
    }

    notifList.innerHTML = state.notifications.map((n) => {
      const timeStr = n.created_at ? new Date(n.created_at).toLocaleString(state.lang === "fr" ? "fr-FR" : "en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }) : "";
      return `
        <div class="notif-item ${n.read_at ? "" : "unread"}">
          <div class="notif-item-title">${escapeHtml(n.title)}</div>
          <div class="notif-item-body">${escapeHtml(n.body)}</div>
          ${timeStr ? `<div class="notif-item-time">${escapeHtml(timeStr)}</div>` : ""}
        </div>
      `;
    }).join("");
  }

  async function markAllNotificationsRead() {
    if (!state.sessionToken) return;
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: "mark_read" })
      });
      const nowIso = new Date().toISOString();
      state.notifications = state.notifications.map((n) => ({ ...n, read_at: n.read_at || nowIso }));
      state.unreadNotifications = 0;
      renderNotificationsUI();
      showToast(tStr("notifAllReadToast"));
    } catch {
      // Ignore
    }
  }

  async function authenticateWithPiSdk() {
    const onIncompletePaymentFound = function(payment) {
      console.log("[Radiora] Incomplete payment found:", payment && payment.identifier);
      if (!payment || !payment.identifier) return;
      if (payment.transaction && payment.transaction.txid) {
        // Paid on-chain but not completed server-side -> finish it and unlock the Pass
        fetchWithRetry("/api/pi/complete", {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            paymentId: payment.identifier,
            txid: payment.transaction.txid,
            planId: payment.metadata && payment.metadata.plan_id
          })
        }, 3).then(function(res) { return res.ok ? res.json() : null; })
          .then(function(data) {
            if (data && data.entitlement) {
              syncServerEntitlement(data.entitlement);
              showToast(`📻 ${tStr("paymentRecovered")}`);
            }
          }).catch(function(err) {
            console.error("[Radiora] Incomplete payment recovery error:", err);
          });
      } else {
        // Stuck without a transaction: cancel it so a new payment can start (otherwise Pi blocks new payments)
        fetchWithRetry("/api/pi/complete", {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ paymentId: payment.identifier, action: "cancel" })
        }, 2).catch(function(err) {
          console.error("[Radiora] Stuck payment cancel error:", err);
        });
      }
    };

    try {
      return await window.Pi.authenticate(["username", "payments", "in_app_notifications"], onIncompletePaymentFound);
    } catch (scopeErr) {
      // Fallback if environment does not support in_app_notifications scope yet
      if (scopeErr && /scope/i.test(String(scopeErr.message || scopeErr))) {
        return await window.Pi.authenticate(["username", "payments"], onIncompletePaymentFound);
      }
      throw scopeErr;
    }
  }

  async function handlePiLogin(onSuccessCallback) {
    if (state.pioneerUser) {
      openProfileModal();
      return;
    }

    // Strict anti-double-click lock
    if (state.authInFlight) return;

    // Outside Pi Browser (PC / Pi Desktop SoloHost): show QR code instead of an endless spinner
    if (!isInsidePiBrowser() || !window.Pi || !window.Pi.authenticate) {
      openAuthGateModal();
      return;
    }

    setAuthLoadingState(true);

    let authTimedOut = false;
    const timer = setTimeout(() => {
      authTimedOut = true;
      setAuthLoadingState(false);
      showToast(tStr("authTimeout"), "error");
    }, 15000);

    try {
      const auth = await authenticateWithPiSdk();
      if (authTimedOut) return;
      clearTimeout(timer);

      let resolvedUser = {
        uid: auth.user.uid,
        username: auth.user.username,
        avatarDataUrl: null
      };

      // Verify accessToken server-side & fetch entitlements, avatar, and isolated notifications
      if (auth.accessToken) {
        try {
          const verifyRes = await fetchWithRetry("/api/pi/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accessToken: auth.accessToken, lang: state.lang })
          }, 3);
          if (verifyRes.ok) {
            const serverData = await verifyRes.json();
            if (serverData.sessionToken) {
              state.sessionToken = serverData.sessionToken;
              localStorage.setItem("radiora_session_token", serverData.sessionToken);
            }
            if (serverData.user) {
              resolvedUser = { ...resolvedUser, ...serverData.user };
            }
            if (serverData.entitlement && serverData.entitlement.active) {
              syncServerEntitlement(serverData.entitlement);
            }
            if (serverData.trials && typeof serverData.trials === "object") {
              state.stationTrials = { ...state.stationTrials, ...serverData.trials };
              localStorage.setItem("radiora_station_trials", JSON.stringify(state.stationTrials));
            }
            if (typeof serverData.unreadNotifications === "number") {
              state.unreadNotifications = serverData.unreadNotifications;
            }
          }
        } catch (verifyErr) {
          console.warn("[Radiora] Backend auth sync note:", verifyErr.message);
        }
      }

      state.pioneerUser = resolvedUser;
      localStorage.setItem("radiora_user", JSON.stringify(resolvedUser));
      setAuthLoadingState(false);
      closeAuthGateModal();
      showToast(tStr("welcomePioneer", { username: resolvedUser.username }));
      fetchNotifications();
      startPresenceHeartbeat();

      if (typeof onSuccessCallback === "function") {
        onSuccessCallback();
      } else if (state.pendingStationToPlay) {
        const st = state.pendingStationToPlay;
        state.pendingStationToPlay = null;
        startPlayback(st, false);
      }
    } catch (err) {
      if (authTimedOut) return;
      clearTimeout(timer);
      console.warn("[Radiora] Pi.authenticate error:", err);
      showToast(`${tStr("authError")} ${err && err.message ? err.message : err}`, "error");
      setAuthLoadingState(false);
    }
  }

  authBtn.addEventListener("click", () => handlePiLogin());

  if (authGateConnectBtn) {
    authGateConnectBtn.addEventListener("click", () => handlePiLogin());
  }
  if (closeAuthGateBtn) {
    closeAuthGateBtn.addEventListener("click", closeAuthGateModal);
  }
  if (authCopyLinkBtn) {
    authCopyLinkBtn.addEventListener("click", async () => {
      const sub = (state.pinetSubdomain || "radiora").replace(/[^a-z0-9-]/gi, "") || "radiora";
      const link = `pi://${sub}.pinet.com`;
      try {
        await navigator.clipboard.writeText(link);
        showToast(tStr("authLinkCopied"));
      } catch {
        showToast(link);
      }
    });
  }
  if (authGateModal) {
    authGateModal.addEventListener("click", (e) => {
      if (e.target === authGateModal) closeAuthGateModal();
    });
  }

  // Profile & Avatar Upload Modal Listeners
  if (uploadAvatarBtn && avatarFileInput) {
    uploadAvatarBtn.addEventListener("click", () => avatarFileInput.click());
    avatarFileInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      avatarFileInput.value = "";
      if (!file) return;
      try {
        const dataUrl = await resizeImageToAvatarDataUrl(file);
        await saveProfileAvatar(dataUrl);
      } catch {
        showToast(tStr("profileUploadError"), "error");
      }
    });
  }
  if (removeAvatarBtn) {
    removeAvatarBtn.addEventListener("click", () => saveProfileAvatar(null));
  }
  if (closeProfileModalBtn) {
    closeProfileModalBtn.addEventListener("click", closeProfileModal);
  }
  if (profileModal) {
    profileModal.addEventListener("click", (e) => {
      if (e.target === profileModal) closeProfileModal();
    });
  }

  // Personal Notification Bell Listeners
  if (notifBellBtn && notifDropdown) {
    notifBellBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !notifDropdown.classList.contains("open");
      notifDropdown.classList.toggle("open", willOpen);
      if (willOpen) {
        renderNotificationsUI();
        fetchNotifications();
      }
    });
    document.addEventListener("click", (e) => {
      if (notifBellWrapper && !notifBellWrapper.contains(e.target)) {
        notifDropdown.classList.remove("open");
      }
    });
  }
  if (notifMarkAllReadBtn) {
    notifMarkAllReadBtn.addEventListener("click", markAllNotificationsRead);
  }
  if (notifCloseBtn && notifDropdown) {
    notifCloseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      notifDropdown.classList.remove("open");
    });
  }

  disconnectBtn.addEventListener("click", () => {
    state.pioneerUser = null;
    state.sessionToken = null;
    state.notifications = [];
    state.unreadNotifications = 0;
    clearInterval(state.presenceInterval);
    state.presenceInterval = null;
    localStorage.removeItem("radiora_user");
    localStorage.removeItem("radiora_session_token");
    if (state.currentStation || state.isPlaying) {
      stopAndCloseStation(true);
    }
    updateAuthUI();
    renderNotificationsUI();
    showToast(tStr("signedOutToast"));
  });

  // Radiora Access Passes Modal Listeners
  if (activateReceiverBtn) {
    activateReceiverBtn.addEventListener("click", handleReceiverPayment);
  }
  if (closeReceiverBtn) {
    closeReceiverBtn.addEventListener("click", closeReceiverModal);
  }
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-close-modal");
      if (target === "receiver") closeReceiverModal();
      if (target === "auth") closeAuthGateModal();
      if (target === "profile") closeProfileModal();
      if (target === "ping") closePingModal();
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeReceiverModal();
      closeAuthGateModal();
      closeProfileModal();
      closePingModal();
    }
  });
  if (receiverModal) {
    receiverModal.addEventListener("click", (e) => {
      if (e.target === receiverModal) closeReceiverModal();
    });
  }
  if (openReceiverModalFromSettingsBtn) {
    openReceiverModalFromSettingsBtn.addEventListener("click", openReceiverModal);
  }
  if (heroPassBadge) {
    heroPassBadge.addEventListener("click", openReceiverModal);
    heroPassBadge.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openReceiverModal();
      }
    });
  }
  if (trialCountdownBadge) {
    trialCountdownBadge.addEventListener("click", (e) => {
      e.stopPropagation();
      openReceiverModal();
    });
    trialCountdownBadge.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openReceiverModal();
      }
    });
  }

  // ============================================================
  // 7. ÉCOUTEURS D'ÉVÉNEMENTS (AXE 2 & AXE 3 : AUDIO, BOOST, PARTAGE)
  // ============================================================
  masterPlayBtn.addEventListener("click", togglePlayback);

  // Navigation stations (Axe 3)
  if (prevStationBtn) {
    prevStationBtn.addEventListener("click", () => playAdjacentStation(-1));
  }
  if (nextStationBtn) {
    nextStationBtn.addEventListener("click", () => playAdjacentStation(1));
  }
  if (stopStationBtn) {
    stopStationBtn.addEventListener("click", () => stopAndCloseStation(false));
  }
  if (minimizePlayerBtn) {
    minimizePlayerBtn.addEventListener("click", () => {
      if (!state.currentStation) return;
      state.playerMinimized = true;
      syncPlayerBarVisibility();
    });
  }
  if (miniExpandBtn) {
    miniExpandBtn.addEventListener("click", () => {
      state.playerMinimized = false;
      syncPlayerBarVisibility();
    });
  }
  if (miniPlayBtn) {
    miniPlayBtn.addEventListener("click", togglePlayback);
  }
  if (miniStopBtn) {
    miniStopBtn.addEventListener("click", () => stopAndCloseStation(false));
  }

  // Pure-Text Tune-In Ping Modal (zero links)
  function openPingModal() {
    if (!state.pioneerUser) {
      openAuthGateModal();
      return;
    }
    if (!state.currentStation) {
      showToast(tStr("pingNeedStationToast"));
      return;
    }
    if (pingStationLabel) {
      pingStationLabel.textContent = `📻 ${state.currentStation.name}`;
    }
    if (pingUsernameInput) {
      pingUsernameInput.value = "";
    }
    if (pingModal) {
      pingModal.style.display = "flex";
    }
  }

  function closePingModal() {
    if (pingModal) pingModal.style.display = "none";
  }

  if (pingFriendBtn) {
    pingFriendBtn.addEventListener("click", openPingModal);
  }
  if (closePingModalBtn) {
    closePingModalBtn.addEventListener("click", closePingModal);
  }
  if (pingModal) {
    pingModal.addEventListener("click", (e) => {
      if (e.target === pingModal) closePingModal();
    });
  }
  if (sendPingBtn) {
    sendPingBtn.addEventListener("click", async () => {
      if (!state.pioneerUser || !state.sessionToken) {
        closePingModal();
        openAuthGateModal();
        return;
      }
      if (!state.currentStation) {
        showToast(tStr("pingNeedStationToast"));
        return;
      }
      const rawTarget = (pingUsernameInput ? pingUsernameInput.value : "").trim().replace(/^@+/, "");
      if (!rawTarget || rawTarget.length < 2) {
        showToast(tStr("pingUsernamePlaceholder"));
        return;
      }
      if (rawTarget.toLowerCase() === String(state.pioneerUser.username || "").toLowerCase()) {
        showToast(tStr("pingSelfToast"));
        return;
      }

      sendPingBtn.disabled = true;
      const originalHtml = sendPingBtn.innerHTML;
      sendPingBtn.innerHTML = `<span class="btn-spinner"></span> <span>${escapeHtml(tStr("pingSending"))}</span>`;

      try {
        const res = await fetch("/api/ping", {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            targetUsername: rawTarget,
            stationName: state.currentStation.name
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          closePingModal();
          showToast(`🔔 ${tStr("pingSentToast", { user: data.recipient || `@${rawTarget}` })}`);
        } else if (data.code === "USER_NOT_FOUND") {
          showToast(tStr("pingNotFoundToast"), "error");
        } else if (data.code === "RATE_LIMIT") {
          showToast(tStr("pingRateLimitToast"), "error");
        } else if (data.code === "SELF_PING") {
          showToast(tStr("pingSelfToast"), "error");
        } else {
          showToast(tStr("pingErrorToast"), "error");
        }
      } catch {
        showToast(tStr("pingErrorToast"), "error");
      } finally {
        sendPingBtn.disabled = false;
        sendPingBtn.innerHTML = originalHtml;
      }
    });
  }

  // Volume Boost (+50%)
  if (volumeBoostBtn) {
    volumeBoostBtn.addEventListener("click", () => {
      state.isBoosted = !state.isBoosted;
      applyVolumeSettings();
      showToast(state.isBoosted ? `⚡ ${tStr("boostOn")}` : tStr("boostOff"));
    });
  }

  // Audio Normalization setting
  if (normalizerToggle) {
    normalizerToggle.checked = state.isNormalizerOn;
    normalizerToggle.addEventListener("change", (e) => {
      state.isNormalizerOn = e.target.checked;
      localStorage.setItem("radiora_normalizer", state.isNormalizerOn);
      applyVolumeSettings();
      showToast(state.isNormalizerOn ? `🔊 ${tStr("normalizerEnabledToast")}` : tStr("normalizerDisabledToast"));
    });
  }

  if (volumeSlider) {
    volumeSlider.addEventListener("input", (e) => {
      state.isBoosted = false;
      applyVolumeSettings();
    });
  }

  // Moteur de recherche mondiale Radio Browser en direct (avec debounce)
  async function triggerLiveSearch(rawQuery) {
    const q = (rawQuery || "").trim();
    if (q.length < 2) {
      if (searchApiStatus) searchApiStatus.style.display = "none";
      return;
    }

    if (searchApiStatus) {
      searchApiStatus.style.display = "flex";
      if (searchApiStatusText) searchApiStatusText.textContent = `🌐 ${tStr("searchingGlobal")}`;
    }

    try {
      const qNormalized = q.replace(',', '.').replace(/aeokuta/gi, "abeokuta").replace(/ketou/gi, "kétou");
      const countryParam = state.selectedCountry !== "all" ? state.selectedCountry : "";
      
      const results = await searchRadioBrowserAPI(qNormalized, countryParam, 25);
      if (results && results.length > 0) {
        const combined = deduplicateStationList([...state.stations, ...state.apiStations], results);
        const existingMap = new Set([...state.stations.map(s => s.id), ...state.apiStations.map(s => s.id)]);
        const fresh = combined.filter(s => !existingMap.has(s.id));
        if (fresh.length > 0) {
          state.apiStations = [...state.apiStations, ...fresh];
          populateCountryDropdown();
        }
      }
    } catch (err) {
      console.warn("Live API Search error:", err);
    } finally {
      if (searchApiStatus) searchApiStatus.style.display = "none";
      renderStations();
    }
  }

  // Écouteur pour la saisie dans la barre de recherche (instantanée + API en arrière-plan)
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      if (clearSearchBtn) {
        clearSearchBtn.style.display = state.searchQuery.trim() !== "" ? "inline-block" : "none";
      }
      // Désactiver/Activer la puce si l'utilisateur saisit une fréquence connue
      document.querySelectorAll(".freq-chip").forEach(chip => {
        chip.classList.toggle("active", chip.getAttribute("data-freq") === state.searchQuery.trim());
      });

      // Rendu immédiat des correspondances déjà en mémoire
      renderStations();

      // Déclenchement automatique de la recherche mondiale en arrière-plan (debounce 350ms)
      clearTimeout(state.searchDebounceTimer);
      state.searchDebounceTimer = setTimeout(() => {
        triggerLiveSearch(state.searchQuery);
      }, 350);
    });
  }

  // Écouteur pour effacer la recherche en 1 clic
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
      clearTimeout(state.searchDebounceTimer);
      if (searchApiStatus) searchApiStatus.style.display = "none";
      searchInput.value = "";
      state.searchQuery = "";
      clearSearchBtn.style.display = "none";
      document.querySelectorAll(".freq-chip").forEach(c => c.classList.remove("active"));
      renderStations();
    });
  }

  // Écouteur pour le filtre de bandes d'ondes (FM, AM, WEB, Toutes)
  if (bandSelect) {
    bandSelect.addEventListener("change", (e) => {
      state.selectedBand = e.target.value;
      updateFrequencyChips();
      renderStations();
      if (state.searchQuery.trim().length >= 2) {
        triggerLiveSearch(state.searchQuery);
      }
    });
  }

  // Écouteur pour le sélecteur de pays avec drapeaux
  if (countrySelect) {
    countrySelect.addEventListener("change", (e) => {
      state.selectedCountry = e.target.value;
      renderStations();
      if (state.searchQuery.trim().length >= 2) {
        triggerLiveSearch(state.searchQuery);
      }
    });
  }

  // Écouteur pour les puces de Fréquences FM (94.3, 97.7, etc.)
  if (frequencyChips) {
    frequencyChips.addEventListener("click", (e) => {
      const chip = e.target.closest(".freq-chip");
      if (!chip) return;
      const freq = chip.getAttribute("data-freq");
      
      // Si déjà active, désactiver et réinitialiser
      if (chip.classList.contains("active")) {
        chip.classList.remove("active");
        searchInput.value = "";
        state.searchQuery = "";
        clearSearchBtn.style.display = "none";
        renderStations();
      } else {
        document.querySelectorAll(".freq-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        searchInput.value = freq;
        state.searchQuery = freq;
        clearSearchBtn.style.display = "inline-block";
        renderStations();
        triggerLiveSearch(freq);
      }
    });
  }

  if (continentPills) {
    continentPills.addEventListener("click", (e) => {
      const btn = e.target.closest(".pill-btn");
      if (!btn) return;
      document.querySelectorAll(".pill-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.activeContinent = btn.getAttribute("data-continent");
      renderStations();
    });
  }

  // Header FR | EN language toggle
  langSwitchButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const targetLang = btn.getAttribute("data-lang-btn");
      if (targetLang) applyLanguage(targetLang);
    });
  });

  if (langSelectSetting) {
    langSelectSetting.addEventListener("change", (e) => {
      applyLanguage(e.target.value);
    });
  }

  if (dataSaverToggle) {
    dataSaverToggle.checked = state.dataSaver;
    dataSaverToggle.addEventListener("change", (e) => {
      state.dataSaver = e.target.checked;
      localStorage.setItem("radiora_datasaver", state.dataSaver);
    });
  }

  if (clearCacheBtn) {
    clearCacheBtn.addEventListener("click", () => {
      localStorage.clear();
      if ('caches' in window) {
        caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
      }
      alert(TRANSLATIONS[state.lang].cacheCleared);
      location.reload();
    });
  }

  // ============================================================
  // AXE 4 : INSTALLATION PWA & GESTION HORS-LIGNE (APPLICATION MOBILE)
  // ============================================================
  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (pwaInstallBtn) pwaInstallBtn.style.display = "inline-flex";
    console.log("[Radiora PWA] Install prompt available.");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (pwaInstallBtn) pwaInstallBtn.style.display = "none";
    if (pwaInstalledNotice) pwaInstalledNotice.style.display = "block";
    showToast(tStr("pwaAlreadyInstalled"));
    console.log("[Radiora PWA] App installed.");
  });

  function triggerPwaInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choiceResult) => {
        console.log("[Radiora PWA] Install choice:", choiceResult.outcome);
        deferredInstallPrompt = null;
      });
    } else {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
      if (isIOS) {
        alert(tStr("pwaIosGuide"));
      } else {
        showToast(tStr("pwaAlreadyInstalled"));
      }
    }
  }

  if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener("click", triggerPwaInstall);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js")
        .then((reg) => {
          console.log("[Radiora SW] Service Worker active:", reg.scope);
        })
        .catch((err) => {
          console.warn("[Radiora SW] Service Worker registration skipped/error:", err);
        });
    });
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", async () => {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = tStr("loadingMore");
      try {
        const results = await searchRadioBrowserAPI(state.searchQuery || "news", "", 24);
        if (results && results.length > 0) {
          const combined = deduplicateStationList([...state.stations, ...state.apiStations], results);
          const existingMap = new Set([...state.stations.map(s => s.id), ...state.apiStations.map(s => s.id)]);
          const fresh = combined.filter(s => !existingMap.has(s.id));
          if (fresh.length > 0) {
            state.apiStations = [...state.apiStations, ...fresh];
            populateCountryDropdown();
          }
        }
      } catch (err) {
        console.warn("[Radiora] API search error:", err);
      } finally {
        loadMoreBtn.disabled = false;
        loadMoreBtn.textContent = tStr("loadMore");
        renderStations();
      }
    });
  }

  // Flèche de retour depuis la page des Paramètres vers la radio
  if (backFromSettingsBtn) {
    backFromSettingsBtn.addEventListener("click", () => {
      state.activeTab = "home";
      navTabs.forEach(t => {
        t.classList.toggle("active", t.getAttribute("data-tab") === "home");
      });
      renderView();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ============================================================
  // REAL ONLINE PRESENCE & WHATSAPP-STYLE ON-AIR DEBATES (100% FREE, ZERO CARDS)
  // ============================================================
  let lastLiveChatPostTime = 0;

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function updateOnlineIndicatorUI() {
    if (!livechatOnlinePill || !livechatOnlineCount) return;
    const count = Number(state.onlineCount || 0);
    if (count > 0) {
      livechatOnlineCount.textContent = String(count);
      livechatOnlinePill.style.display = "inline-flex";
    } else {
      livechatOnlinePill.style.display = "none";
    }
  }

  async function sendPresenceHeartbeat() {
    if (!state.pioneerUser || !state.sessionToken) return;
    if (document.visibilityState === "hidden") return;
    try {
      const res = await fetch("/api/presence", {
        method: "POST",
        headers: getAuthHeaders()
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data.onlineCount === "number") {
        state.onlineCount = data.onlineCount;
        updateOnlineIndicatorUI();
      }
    } catch {
      // Non-blocking heartbeat
    }
  }

  function startPresenceHeartbeat() {
    clearInterval(state.presenceInterval);
    if (!state.pioneerUser || !state.sessionToken) return;
    sendPresenceHeartbeat();
    state.presenceInterval = setInterval(() => {
      if (document.visibilityState === "visible" && state.pioneerUser && state.sessionToken) {
        sendPresenceHeartbeat();
      }
    }, 60000);
  }

  function formatLiveChatRow(row) {
    const dt = row.created_at ? new Date(row.created_at) : new Date();
    const hh = String(dt.getHours()).padStart(2, "0");
    const mm = String(dt.getMinutes()).padStart(2, "0");
    return {
      id: String(row.id || `local_${Date.now()}`),
      pioneerUid: row.pioneer_uid || row.pioneerUid || null,
      user: row.username || row.user || "@Pioneer",
      flag: row.flag || "🌍",
      country: row.country || "Global",
      stationId: row.station_id || row.stationId || "",
      station: row.station_name || row.station || "",
      time: row.time || `${hh}:${mm}`,
      text: row.body || row.text || "",
      replyToId: row.reply_to_id || row.replyToId || null,
      replyToUser: row.reply_to_user || row.replyToUser || null,
      replyToExcerpt: row.reply_to_excerpt || row.replyToExcerpt || null,
      isOnline: Boolean(row.is_online || row.isOnline),
      avatarDataUrl: row.avatar_data_url || row.avatarDataUrl || null
    };
  }

  // A message is "unconfirmed" while it only exists on this device (sending or failed)
  function isUnconfirmed(msg) {
    return Boolean(msg && (msg.status === "sending" || msg.status === "failed"));
  }

  function isStickerOnly(text) {
    const t = String(text || "").trim();
    if (!t || t.length > 16 || /[0-9#*A-Za-z]/.test(t)) return false;
    try {
      return /\p{Extended_Pictographic}/u.test(t) &&
        /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u.test(t);
    } catch {
      return false;
    }
  }

  function formatMessageText(text) {
    return escapeHtml(text).replace(
      /(^|\s)(@[a-zA-Z0-9_.-]{2,32})/g,
      (_, space, handle) => `${space}<span class="chat-mention">${handle}</span>`
    );
  }

  function getActiveRegionCountry() {
    if (state.currentStation && state.currentStation.country) {
      return String(state.currentStation.country).trim();
    }
    if (state.selectedCountry && state.selectedCountry !== "all") {
      return String(state.selectedCountry).trim();
    }
    return "";
  }

  async function fetchLiveChatFromServer() {
    try {
      const scope = state.chatScope;
      const regionCountry = getActiveRegionCountry();
      if ((scope === "station" && !state.currentStation) || (scope === "region" && !regionCountry)) {
        state.livechatMessages = (state.livechatMessages || []).filter(isUnconfirmed);
        if (state.activeTab === "livechat") renderLiveChatMessages();
        return;
      }

      let url = "/api/livechat";
      if (scope === "station" && state.currentStation) {
        url = `/api/livechat?stationId=${encodeURIComponent(state.currentStation.id)}`;
      } else if (scope === "region" && regionCountry) {
        url = `/api/livechat?country=${encodeURIComponent(regionCountry)}`;
      }

      const res = await fetch(url, { method: "GET", cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.onlineCount === "number") {
        state.onlineCount = data.onlineCount;
        updateOnlineIndicatorUI();
      }
      if (data && Array.isArray(data.messages)) {
        const serverMsgs = data.messages.map(formatLiveChatRow);
        const serverIds = new Set(serverMsgs.map(m => String(m.id)));
        // Merge (never overwrite): keep this device's pending/failed messages at the end
        const localPending = (state.livechatMessages || []).filter(m => isUnconfirmed(m) && !serverIds.has(String(m.id)));
        state.livechatMessages = [...serverMsgs, ...localPending];
        if (scope === "global") saveLiveChatMessages(state.livechatMessages);
        if (state.activeTab === "livechat") renderLiveChatMessages();
      }
    } catch {
      // Keep current list silently
    }
  }

  function getLiveChatMessages() {
    if (state.chatScope === "station") {
      if (!state.currentStation) return (state.livechatMessages || []).filter(isUnconfirmed);
      return Array.isArray(state.livechatMessages) ? state.livechatMessages : [];
    }
    if (state.chatScope === "region") {
      if (!getActiveRegionCountry()) return (state.livechatMessages || []).filter(isUnconfirmed);
      return Array.isArray(state.livechatMessages) ? state.livechatMessages : [];
    }
    if (state.livechatMessages && state.livechatMessages.length > 0) {
      return state.livechatMessages;
    }
    try {
      const stored = localStorage.getItem("radiora_livechat_messages");
      if (stored) {
        const parsed = JSON.parse(stored);
        // Only server-confirmed messages are ever cached (no local-only copies)
        if (Array.isArray(parsed)) return parsed.filter(m => m && m.id && !isUnconfirmed(m) && !/^(msg_|local_)/.test(String(m.id)));
      }
    } catch (e) {
      console.warn("[Radiora] Error reading livechat messages:", e);
    }
    return [];
  }

  function saveLiveChatMessages(messages) {
    try {
      const confirmed = (messages || []).filter(m => !isUnconfirmed(m) && !/^(msg_|local_)/.test(String(m.id))).slice(-60);
      localStorage.setItem("radiora_livechat_messages", JSON.stringify(confirmed));
    } catch (e) {
      console.warn("[Radiora] Error saving livechat messages:", e);
    }
  }

  function updateLiveChatListeningStation() {
    if (!livechatStationName) return;
    if (state.chatScope === "region") {
      const country = getActiveRegionCountry();
      if (country) {
        const flag = (state.currentStation && state.currentStation.code) ? `${state.currentStation.code} ` : "📍 ";
        livechatStationName.textContent = `${flag}${country}`;
      } else {
        livechatStationName.textContent = tStr("liveChatNoRegion");
      }
      return;
    }
    if (state.currentStation) {
      const flag = state.currentStation.code || "📻";
      const freq = state.currentStation.frequency ? ` (${state.currentStation.frequency})` : "";
      livechatStationName.textContent = `${flag} ${state.currentStation.name}${freq}`;
    } else {
      livechatStationName.textContent = tStr("liveChatNoStation");
    }
  }

  // Full-height chat: feed fills the screen, composer pinned just above the radio player
  function fitChatPanelHeight() {
    if (!livechatPanel || !livechatPanel.classList.contains("active")) return;
    const playerH = (playerBar && !playerBar.classList.contains("hidden")) ? playerBar.offsetHeight : 0;
    const viewportH = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    const top = livechatPanel.getBoundingClientRect().top;
    const h = Math.max(340, Math.floor(viewportH - Math.max(top, 0) - playerH - 6));
    livechatPanel.style.height = `${h}px`;
  }
  window.addEventListener("resize", fitChatPanelHeight);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", fitChatPanelHeight);

  function setReplyTarget(msg) {
    if (!msg || isUnconfirmed(msg)) return;
    state.replyTarget = {
      id: msg.id,
      user: msg.user || "@Pioneer",
      excerpt: isStickerOnly(msg.text) ? msg.text.trim() : String(msg.text || "").slice(0, 72)
    };
    if (replyQuoteUser) replyQuoteUser.textContent = state.replyTarget.user;
    if (replyQuoteExcerpt) replyQuoteExcerpt.textContent = state.replyTarget.excerpt;
    if (replyQuoteBar) replyQuoteBar.style.display = "flex";
    if (livechatInput) livechatInput.focus();
    if (navigator.vibrate) {
      try { navigator.vibrate(12); } catch {}
    }
  }

  function clearReplyTarget() {
    state.replyTarget = null;
    if (replyQuoteBar) replyQuoteBar.style.display = "none";
    if (replyQuoteUser) replyQuoteUser.textContent = "";
    if (replyQuoteExcerpt) replyQuoteExcerpt.textContent = "";
  }

  function closeAllChatPopovers() {
    if (!livechatFeed) return;
    livechatFeed.querySelectorAll(".chat-msg-popover.open").forEach(p => p.classList.remove("open"));
  }

  function jumpToMessage(msgId) {
    if (!livechatFeed || !msgId) return;
    const target = livechatFeed.querySelector(`.chat-msg-row[data-msg-id="${CSS.escape(String(msgId))}"]`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.remove("chat-msg-highlight");
    void target.offsetWidth;
    target.classList.add("chat-msg-highlight");
    setTimeout(() => target.classList.remove("chat-msg-highlight"), 1600);
  }

  function hideMessageLocally(msgId) {
    const cleanId = String(msgId || "");
    if (!cleanId) return;
    if (!state.hiddenMsgIds.includes(cleanId)) {
      state.hiddenMsgIds.push(cleanId);
      try {
        localStorage.setItem("radiora_hidden_msgs", JSON.stringify(state.hiddenMsgIds.slice(-300)));
      } catch {}
    }
    if (state.replyTarget && String(state.replyTarget.id) === cleanId) clearReplyTarget();
    renderLiveChatMessages();
    showToast(tStr("liveChatHiddenToast"));
  }

  async function deleteMessagePermanently(msgId) {
    const cleanId = String(msgId || "");
    if (!cleanId) return;
    const msg = (state.livechatMessages || []).find(m => String(m.id) === cleanId);
    try {
      if (!(msg && isUnconfirmed(msg))) {
        if (!state.sessionToken) {
          showToast(tStr("liveChatDeleteError"), "error");
          return;
        }
        const res = await fetch("/api/livechat", {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ action: "delete", id: cleanId })
        });
        if (!res.ok) {
          showToast(tStr("liveChatDeleteError"), "error");
          return;
        }
      }
      state.livechatMessages = (state.livechatMessages || []).filter(m => String(m.id) !== cleanId);
      if (state.chatScope === "global") saveLiveChatMessages(state.livechatMessages);
      if (state.replyTarget && String(state.replyTarget.id) === cleanId) clearReplyTarget();
      renderLiveChatMessages();
      showToast(tStr("liveChatDeletedToast"));
    } catch {
      showToast(tStr("liveChatDeleteError"), "error");
    }
  }

  function maybeShowSwipeHint(hasMessages) {
    if (!hasMessages || state.activeTab !== "livechat") return;
    if (localStorage.getItem("radiora_swipe_hint_seen") === "1") return;
    localStorage.setItem("radiora_swipe_hint_seen", "1");
    setTimeout(() => showToast(`↩ ${tStr("liveChatSwipeHint")}`), 600);
  }

  function renderLiveChatMessages(forceScroll = false) {
    if (!livechatFeed) return;
    const hiddenSet = new Set((state.hiddenMsgIds || []).map(String));
    const messages = getLiveChatMessages().filter(m => !hiddenSet.has(String(m.id)));
    const nearBottom = (livechatFeed.scrollHeight - livechatFeed.scrollTop - livechatFeed.clientHeight) < 140;

    if (messages.length === 0) {
      livechatFeed.innerHTML = `
        <div class="livechat-empty-state">
          <div class="empty-icon">💬</div>
          <div class="empty-title">${escapeHtml(tStr("liveChatEmptyTitle"))}</div>
          <div class="empty-desc">${escapeHtml(tStr("liveChatEmptyDesc"))}</div>
        </div>
      `;
      return;
    }

    const myUid = state.pioneerUser ? state.pioneerUser.uid : null;
    const myUsername = state.pioneerUser && state.pioneerUser.username
      ? `@${state.pioneerUser.username.toLowerCase()}`
      : null;
    const replyLabel = tStr("liveChatReply");
    const hideLabel = tStr("liveChatHideForMe");
    const deleteLabel = tStr("liveChatDeleteForever");

    livechatFeed.innerHTML = messages.map(msg => {
      const isOwn = Boolean(
        (myUid && msg.pioneerUid && msg.pioneerUid === myUid) ||
        (myUsername && String(msg.user || "").toLowerCase() === myUsername)
      );
      const sticker = isStickerOnly(msg.text);
      const unconfirmed = isUnconfirmed(msg);
      const safeId = escapeHtml(msg.id);
      const avatarHtml = (msg.avatarDataUrl && typeof msg.avatarDataUrl === "string" && msg.avatarDataUrl.startsWith("data:image/"))
        ? `<img src="${msg.avatarDataUrl}" alt="${escapeHtml(msg.user)}" />`
        : escapeHtml(getUserInitials(msg.user));
      const onlineDotHtml = (msg.isOnline || isOwn) ? `<span class="chat-online-dot"></span>` : "";
      const stationBadgeHtml = (state.chatScope === "global" && msg.station)
        ? `<span class="chat-msg-station-badge">📻 ${escapeHtml(msg.station)}</span>`
        : "";
      const replySnippetHtml = msg.replyToUser
        ? `<div class="chat-reply-snippet" data-reply-id="${escapeHtml(msg.replyToId || "")}"><strong>${escapeHtml(msg.replyToUser)}</strong><span>${escapeHtml(msg.replyToExcerpt || "")}</span></div>`
        : "";
      let statusHtml = "";
      if (msg.status === "sending") {
        statusHtml = `<div class="chat-msg-status sending">${escapeHtml(tStr("liveChatSending"))}</div>`;
      } else if (msg.status === "failed") {
        statusHtml = `<button type="button" class="chat-msg-status failed" data-retry-id="${safeId}">⚠ ${escapeHtml(tStr("liveChatNotSent"))}</button>`;
      }

      const menuHtml = unconfirmed
        ? (msg.status === "failed" ? `
          <div class="chat-msg-menu-wrap">
            <button type="button" class="chat-msg-menu-btn" aria-label="Options">⋮</button>
            <div class="chat-msg-popover">
              <button type="button" class="chat-popover-item danger" data-action="delete" data-msg-id="${safeId}"><span>🗑️</span><span>${escapeHtml(deleteLabel)}</span></button>
            </div>
          </div>` : "")
        : `
          <div class="chat-msg-menu-wrap">
            <button type="button" class="chat-msg-menu-btn" aria-label="Options">⋮</button>
            <div class="chat-msg-popover">
              <button type="button" class="chat-popover-item" data-action="reply" data-msg-id="${safeId}"><span>↩</span><span>${escapeHtml(replyLabel)}</span></button>
              <button type="button" class="chat-popover-item" data-action="hide" data-msg-id="${safeId}"><span>🙈</span><span>${escapeHtml(hideLabel)}</span></button>
              ${isOwn ? `<button type="button" class="chat-popover-item danger" data-action="delete" data-msg-id="${safeId}"><span>🗑️</span><span>${escapeHtml(deleteLabel)}</span></button>` : ""}
            </div>
          </div>`;

      return `
        <div class="chat-msg-row ${isOwn ? "own-msg" : ""} ${sticker ? "is-sticker" : ""} ${unconfirmed ? "is-pending" : ""}" data-msg-id="${safeId}">
          <span class="chat-swipe-reply" aria-hidden="true">↩</span>
          ${isOwn ? "" : `<div class="chat-avatar-wrap"><div class="chat-avatar">${avatarHtml}</div>${onlineDotHtml}</div>`}
          <div class="chat-msg-body-col">
            <div class="chat-msg-header">
              ${isOwn ? "" : `<span class="chat-msg-user">${escapeHtml(msg.user)}</span>`}
              ${stationBadgeHtml}
              <span class="chat-msg-time">${escapeHtml(msg.time)}</span>
            </div>
            ${replySnippetHtml}
            <div class="chat-msg-text ${sticker ? "sticker" : ""}">${sticker ? escapeHtml(msg.text.trim()) : formatMessageText(msg.text)}</div>
            ${statusHtml}
          </div>
          ${menuHtml}
        </div>
      `;
    }).join("");

    if (forceScroll || nearBottom) {
      livechatFeed.scrollTop = livechatFeed.scrollHeight;
    }
    maybeShowSwipeHint(messages.some(m => !isUnconfirmed(m)));
  }

  // Feed interactions: ⋮ menu (Reply / Hide / Delete), retry failed sends, tap a quote to jump to original
  if (livechatFeed) {
    livechatFeed.addEventListener("click", (e) => {
      const menuBtn = e.target.closest(".chat-msg-menu-btn");
      if (menuBtn) {
        e.stopPropagation();
        const popover = menuBtn.parentElement && menuBtn.parentElement.querySelector(".chat-msg-popover");
        const willOpen = popover && !popover.classList.contains("open");
        closeAllChatPopovers();
        if (popover && willOpen) popover.classList.add("open");
        return;
      }

      const actionBtn = e.target.closest(".chat-popover-item");
      if (actionBtn) {
        e.stopPropagation();
        const action = actionBtn.getAttribute("data-action");
        const msgId = actionBtn.getAttribute("data-msg-id");
        closeAllChatPopovers();
        if (action === "reply") {
          const msg = getLiveChatMessages().find(m => String(m.id) === String(msgId));
          if (msg) setReplyTarget(msg);
        }
        if (action === "hide") hideMessageLocally(msgId);
        if (action === "delete") deleteMessagePermanently(msgId);
        return;
      }

      const retryBtn = e.target.closest("[data-retry-id]");
      if (retryBtn) {
        e.stopPropagation();
        retryFailedMessage(retryBtn.getAttribute("data-retry-id"));
        return;
      }

      const quote = e.target.closest(".chat-reply-snippet");
      if (quote) {
        jumpToMessage(quote.getAttribute("data-reply-id"));
        return;
      }

      closeAllChatPopovers();
    });

    // WhatsApp-style swipe (left or right) with a visible gold ↩ indicator
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipeRow = null;
    let swipeDx = 0;

    livechatFeed.addEventListener("touchstart", (e) => {
      if (e.target.closest(".chat-msg-menu-wrap") || e.target.closest("[data-retry-id]")) return;
      const row = e.target.closest(".chat-msg-row");
      if (!row || row.classList.contains("is-pending") || !e.touches || !e.touches[0]) return;
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
      swipeRow = row;
      swipeDx = 0;
    }, { passive: true });

    livechatFeed.addEventListener("touchmove", (e) => {
      if (!swipeRow || !e.touches || !e.touches[0]) return;
      const dx = e.touches[0].clientX - swipeStartX;
      const dy = e.touches[0].clientY - swipeStartY;
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        swipeDx = Math.max(-64, Math.min(64, dx));
        swipeRow.style.transform = `translateX(${swipeDx}px)`;
        const indicator = swipeRow.querySelector(".chat-swipe-reply");
        if (indicator) {
          indicator.style.opacity = String(Math.min(1, Math.abs(swipeDx) / 42));
          indicator.classList.toggle("from-right", swipeDx < 0);
          indicator.classList.toggle("ready", Math.abs(swipeDx) >= 42);
        }
      }
    }, { passive: true });

    livechatFeed.addEventListener("touchend", () => {
      if (!swipeRow) return;
      const triggered = Math.abs(swipeDx) >= 42;
      const targetRow = swipeRow;
      targetRow.style.transform = "";
      const indicator = targetRow.querySelector(".chat-swipe-reply");
      if (indicator) {
        indicator.style.opacity = "0";
        indicator.classList.remove("ready");
      }
      swipeRow = null;
      swipeDx = 0;
      if (triggered) {
        const msgId = targetRow.getAttribute("data-msg-id");
        const msg = getLiveChatMessages().find(m => String(m.id) === String(msgId));
        if (msg) setReplyTarget(msg);
      }
    }, { passive: true });
  }

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".chat-msg-menu-wrap")) closeAllChatPopovers();
    if (stickerTray && stickerToggleBtn && !e.target.closest("#stickerTray") && !e.target.closest("#stickerToggleBtn")) {
      stickerTray.style.display = "none";
    }
  });

  if (cancelReplyBtn) {
    cancelReplyBtn.addEventListener("click", clearReplyTarget);
  }

  // Scope Switcher: Global | This Station
  scopeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const nextScope = btn.getAttribute("data-chat-scope") || "global";
      if (nextScope === state.chatScope) return;
      state.chatScope = nextScope;
      scopeButtons.forEach(b => b.classList.toggle("active", b.getAttribute("data-chat-scope") === nextScope));
      clearReplyTarget();
      updateLiveChatListeningStation();
      state.livechatMessages = [];
      renderLiveChatMessages(true);
      fetchLiveChatFromServer();
    });
  });

  if (backFromLivechatBtn) {
    backFromLivechatBtn.addEventListener("click", () => {
      state.activeTab = "home";
      navTabs.forEach(t => {
        t.classList.toggle("active", t.getAttribute("data-tab") === "home");
      });
      renderView();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function autoGrowChatInput() {
    if (!livechatInput) return;
    livechatInput.style.height = "auto";
    livechatInput.style.height = `${Math.min(livechatInput.scrollHeight, 110)}px`;
  }

  if (livechatInput) {
    livechatInput.addEventListener("input", () => {
      if (livechatCharCounter) livechatCharCounter.textContent = String(livechatInput.value.length);
      autoGrowChatInput();
    });
  }

  function hasExternalLink(text) {
    return /(https?:\/\/|www\.|\bt\.me\/|\bwa\.me\/|\bbit\.ly\/|\btinyurl\.com\/|\bdiscord\.gg\/|\b[a-z0-9-]+\.(?:com|net|org|io|xyz|app|site|online|click|link|vip|top|cc|co|ru|cn|tk|ml|ga|cf)\b)/i.test(text || "");
  }

  function forceReSignIn() {
    state.pioneerUser = null;
    state.sessionToken = null;
    localStorage.removeItem("radiora_user");
    localStorage.removeItem("radiora_session_token");
    clearInterval(state.presenceInterval);
    updateAuthUI();
    showToast(tStr("liveChatSessionExpired"), "error");
    openAuthGateModal();
  }

  // Real send: message shows "Sending…" and is only confirmed once Supabase stores it (zero fake local copies)
  async function postChatMessage(localMsg) {
    try {
      const res = await fetch("/api/livechat", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          text: localMsg.text,
          stationId: localMsg.stationId,
          stationName: localMsg.station,
          flag: localMsg.flag,
          country: localMsg.country,
          replyToId: localMsg.replyToId,
          replyToUser: localMsg.replyToUser,
          replyToExcerpt: localMsg.replyToExcerpt
        })
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data && data.message) {
        const confirmed = formatLiveChatRow({
          ...data.message,
          avatar_data_url: state.pioneerUser ? (state.pioneerUser.avatarDataUrl || null) : null
        });
        state.livechatMessages = (state.livechatMessages || []).map(m => String(m.id) === String(localMsg.id) ? confirmed : m);
        if (state.chatScope === "global") saveLiveChatMessages(state.livechatMessages);
        renderLiveChatMessages(true);
        return;
      }

      let reason = tStr("liveChatSendError");
      if (res.status === 401) {
        markMessageFailed(localMsg.id);
        forceReSignIn();
        return;
      }
      if (res.status === 400 && data.code === "LINK_BLOCKED") {
        reason = `🛡️ ${tStr("linkBlockedToast")}`;
      } else if (res.status === 429) {
        reason = tStr("liveChatRateLimit", { sec: data.retryAfterSeconds || 10 });
      } else if (data.code === "SCHEMA_OUTDATED") {
        reason = tStr("liveChatSchemaError");
      } else if (data.detail || data.code) {
        reason = `${reason} (${res.status}${data.code ? ` ${data.code}` : ""}${data.detail ? `: ${data.detail}` : ""})`;
      } else {
        reason = `${reason} (HTTP ${res.status})`;
      }
      console.warn("[Radiora Chat] Send failed:", res.status, data);
      markMessageFailed(localMsg.id);
      showToast(reason, "error");
    } catch (err) {
      console.warn("[Radiora Chat] Network error:", err && err.message);
      markMessageFailed(localMsg.id);
      showToast(`${tStr("liveChatSendError")}${err && err.message ? ` (${err.message})` : ""}`, "error");
    }
  }

  function markMessageFailed(msgId) {
    state.livechatMessages = (state.livechatMessages || []).map(m => String(m.id) === String(msgId) ? { ...m, status: "failed" } : m);
    renderLiveChatMessages();
  }

  function retryFailedMessage(msgId) {
    const msg = (state.livechatMessages || []).find(m => String(m.id) === String(msgId));
    if (!msg || msg.status !== "failed") return;
    if (!state.pioneerUser || !state.sessionToken) {
      forceReSignIn();
      return;
    }
    const elapsed = Math.floor((Date.now() - lastLiveChatPostTime) / 1000);
    if (lastLiveChatPostTime > 0 && elapsed < 10) {
      showToast(tStr("liveChatRateLimit", { sec: 10 - elapsed }));
      return;
    }
    lastLiveChatPostTime = Date.now();
    state.livechatMessages = state.livechatMessages.map(m => String(m.id) === String(msgId) ? { ...m, status: "sending" } : m);
    renderLiveChatMessages(true);
    postChatMessage({ ...msg, status: "sending" });
  }

  function sendChatMessage(rawText) {
    if (!state.pioneerUser) {
      openAuthGateModal();
      return false;
    }
    if (!state.sessionToken) {
      forceReSignIn();
      return false;
    }

    const text = String(rawText || "").trim().slice(0, 280);
    if (!text) {
      showToast(tStr("liveChatEnterMessage"));
      return false;
    }
    if (hasExternalLink(text)) {
      showToast(`🛡️ ${tStr("linkBlockedToast")}`, "error");
      return false;
    }

    const now = Date.now();
    const elapsed = Math.floor((now - lastLiveChatPostTime) / 1000);
    if (lastLiveChatPostTime > 0 && elapsed < 10) {
      showToast(tStr("liveChatRateLimit", { sec: 10 - elapsed }));
      return false;
    }
    lastLiveChatPostTime = now;

    const nowTime = new Date();
    const replyRef = state.replyTarget ? { ...state.replyTarget } : null;
    const localMsg = {
      id: `local_${now}`,
      status: "sending",
      pioneerUid: state.pioneerUser.uid,
      user: state.pioneerUser.username ? `@${state.pioneerUser.username}` : "@Pioneer",
      flag: state.currentStation ? (state.currentStation.code || "🌍") : "🌍",
      country: getActiveRegionCountry() || "Global",
      stationId: state.currentStation ? String(state.currentStation.id || "") : "",
      station: state.currentStation ? `${state.currentStation.name} (${state.currentStation.frequency || "LIVE"})` : "",
      time: `${String(nowTime.getHours()).padStart(2, "0")}:${String(nowTime.getMinutes()).padStart(2, "0")}`,
      text,
      replyToId: replyRef ? replyRef.id : null,
      replyToUser: replyRef ? replyRef.user : null,
      replyToExcerpt: replyRef ? replyRef.excerpt : null,
      isOnline: true,
      avatarDataUrl: state.pioneerUser.avatarDataUrl || null
    };

    state.livechatMessages = [...getLiveChatMessages(), localMsg];
    clearReplyTarget();
    renderLiveChatMessages(true);
    postChatMessage(localMsg);
    return true;
  }

  if (sendFreeMessageBtn) {
    sendFreeMessageBtn.addEventListener("click", () => {
      if (!livechatInput) return;
      const ok = sendChatMessage(livechatInput.value);
      if (ok) {
        livechatInput.value = "";
        if (livechatCharCounter) livechatCharCounter.textContent = "0";
        autoGrowChatInput();
        livechatInput.focus();
      }
    });
  }

  // Isolated stickers: tapping one sends it immediately as its own large message (never inserted in the text field)
  if (stickerToggleBtn && stickerTray) {
    stickerToggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = stickerTray.style.display === "grid";
      stickerTray.style.display = isOpen ? "none" : "grid";
    });
    stickerTray.addEventListener("click", (e) => {
      const btn = e.target.closest(".sticker-btn");
      if (!btn) return;
      const sticker = btn.getAttribute("data-sticker") || "";
      if (!sticker) return;
      if (sendChatMessage(sticker)) {
        stickerTray.style.display = "none";
      }
    });
  }

  // Enter sends (Shift+Enter = new line)
  if (livechatInput) {
    livechatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (sendFreeMessageBtn) sendFreeMessageBtn.click();
      }
    });
  }

  // Fast 4s live refresh while On-Air & Debates tab is visible (merged, never overwrites pending messages)
  state.chatPollInterval = setInterval(() => {
    if (state.activeTab === "livechat" && document.visibilityState === "visible") {
      fetchLiveChatFromServer();
    }
  }, 4000);

  // Flèche de retour depuis une recherche, un filtre ou une sous-section vers l'accueil
  if (sectionBackBtn) {
    sectionBackBtn.addEventListener("click", () => {
      state.activeTab = "home";
      state.searchQuery = "";
      state.selectedBand = "all";
      state.selectedCountry = "all";
      state.activeContinent = "all";
      if (searchInput) {
        searchInput.value = "";
        clearSearchBtn.style.display = "none";
      }
      if (bandSelect) bandSelect.value = "all";
      if (countrySelect) countrySelect.value = "all";
      navTabs.forEach(t => {
        t.classList.toggle("active", t.getAttribute("data-tab") === "home");
      });
      document.querySelectorAll(".freq-chip").forEach(c => c.classList.remove("active"));
      renderView();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // --- INITIALIZATION (INSTANT PAINT FROM CACHE + EDGE CDN REFRESH, ZERO SILENT AUTO-LOGIN) ---
  loadSavedStations();
  populateCountryDropdown();
  updateFrequencyChips();
  applyLanguage(state.lang);
  loadStationsCatalog();
  fetchLiveChatFromServer();
  if (state.pioneerUser && state.sessionToken) {
    fetchNotifications();
    startPresenceHeartbeat();
  }
});
