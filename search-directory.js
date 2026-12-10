// Radiora v1.0 - Lightweight Live Radio Directory Search Helper
function getCountryFlagEmoji(code) {
  if (!code || code.length !== 2) return "🌐";
  try {
    const codePoints = code.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  } catch (e) {
    return "🌐";
  }
}

// Helper extraction domaine propre pour Google Favicon Service
function getDomainFromUrl(urlStr) {
  if (!urlStr || typeof urlStr !== "string") return "";
  try {
    let clean = urlStr.trim();
    if (!clean.startsWith("http")) clean = "https://" + clean;
    const hostname = new URL(clean).hostname;
    return hostname.replace(/^www\./, "");
  } catch (e) {
    return "";
  }
}

// ============================================================
// DICTIONNAIRE MONDIAL DES SYNONYMES, PAYS, ÉTATS & CONTINENTS
// Supporte le Français, l'Anglais, les fautes courantes et phonétiques
// Ex: "Vietname", "Korré du Sude", "Azie", "Goergie", "Californie", "Allemagne"...
// ============================================================
const GLOBAL_LOCATION_SYNONYMS = {
  // --- ASIE & OCÉANIE ---
  "vietname": { code: "VN", en: "Vietnam", fr: "Vietnam", continent: "asia", type: "country" },
  "vietnam": { code: "VN", en: "Vietnam", fr: "Vietnam", continent: "asia", type: "country" },
  "viêt nam": { code: "VN", en: "Vietnam", fr: "Vietnam", continent: "asia", type: "country" },
  "viet nam": { code: "VN", en: "Vietnam", fr: "Vietnam", continent: "asia", type: "country" },
  "hanoi": { code: "VN", en: "Vietnam", fr: "Hanoï", continent: "asia", type: "country" },
  "saigon": { code: "VN", en: "Vietnam", fr: "Saïgon", continent: "asia", type: "country" },

  "korré du sude": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "korre du sude": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "corée du sud": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "coree du sud": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "corée": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "coree": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "korea": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "south korea": { code: "KR", en: "South Korea", fr: "Corée du Sud", continent: "asia", type: "country" },
  "seoul": { code: "KR", en: "South Korea", fr: "Séoul", continent: "asia", type: "country" },
  "séoul": { code: "KR", en: "South Korea", fr: "Séoul", continent: "asia", type: "country" },

  "japon": { code: "JP", en: "Japan", fr: "Japon", continent: "asia", type: "country" },
  "japan": { code: "JP", en: "Japan", fr: "Japon", continent: "asia", type: "country" },
  "tokyo": { code: "JP", en: "Japan", fr: "Tokyo", continent: "asia", type: "country" },

  "chine": { code: "CN", en: "China", fr: "Chine", continent: "asia", type: "country" },
  "china": { code: "CN", en: "China", fr: "Chine", continent: "asia", type: "country" },
  "beijing": { code: "CN", en: "China", fr: "Pékin", continent: "asia", type: "country" },

  "inde": { code: "IN", en: "India", fr: "Inde", continent: "asia", type: "country" },
  "india": { code: "IN", en: "India", fr: "Inde", continent: "asia", type: "country" },
  "delhi": { code: "IN", en: "India", fr: "Delhi", continent: "asia", type: "country" },

  "indonesie": { code: "ID", en: "Indonesia", fr: "Indonésie", continent: "asia", type: "country" },
  "indonésie": { code: "ID", en: "Indonesia", fr: "Indonésie", continent: "asia", type: "country" },
  "indonesia": { code: "ID", en: "Indonesia", fr: "Indonésie", continent: "asia", type: "country" },

  "thailande": { code: "TH", en: "Thailand", fr: "Thaïlande", continent: "asia", type: "country" },
  "thaïlande": { code: "TH", en: "Thailand", fr: "Thaïlande", continent: "asia", type: "country" },
  "thailand": { code: "TH", en: "Thailand", fr: "Thaïlande", continent: "asia", type: "country" },

  "philippines": { code: "PH", en: "Philippines", fr: "Philippines", continent: "asia", type: "country" },
  "malaisie": { code: "MY", en: "Malaysia", fr: "Malaisie", continent: "asia", type: "country" },
  "malaysia": { code: "MY", en: "Malaysia", fr: "Malaisie", continent: "asia", type: "country" },

  "australie": { code: "AU", en: "Australia", fr: "Australie", continent: "oceania", type: "country" },
  "australia": { code: "AU", en: "Australia", fr: "Australie", continent: "oceania", type: "country" },
  "nouvelle-zelande": { code: "NZ", en: "New Zealand", fr: "Nouvelle-Zélande", continent: "oceania", type: "country" },
  "nouvelle-zélande": { code: "NZ", en: "New Zealand", fr: "Nouvelle-Zélande", continent: "oceania", type: "country" },
  "new zealand": { code: "NZ", en: "New Zealand", fr: "Nouvelle-Zélande", continent: "oceania", type: "country" },

  "arabie saoudite": { code: "SA", en: "Saudi Arabia", fr: "Arabie Saoudite", continent: "asia", type: "country" },
  "saudi arabia": { code: "SA", en: "Saudi Arabia", fr: "Arabie Saoudite", continent: "asia", type: "country" },
  "emirats": { code: "AE", en: "United Arab Emirates", fr: "Émirats Arabes Unis", continent: "asia", type: "country" },
  "émirats": { code: "AE", en: "United Arab Emirates", fr: "Émirats Arabes Unis", continent: "asia", type: "country" },
  "dubai": { code: "AE", en: "United Arab Emirates", fr: "Dubaï", continent: "asia", type: "country" },
  "dubaï": { code: "AE", en: "United Arab Emirates", fr: "Dubaï", continent: "asia", type: "country" },
  "turquie": { code: "TR", en: "Turkey", fr: "Turquie", continent: "asia", type: "country" },
  "turkey": { code: "TR", en: "Turkey", fr: "Turquie", continent: "asia", type: "country" },

  // --- EUROPE ---
  "france": { code: "FR", en: "France", fr: "France", continent: "europe", type: "country" },
  "paris": { code: "FR", en: "France", fr: "Paris", continent: "europe", type: "country" },
  "île-de-france": { code: "FR", en: "Paris Region", fr: "Île-de-France", continent: "europe", type: "region" },
  "ile-de-france": { code: "FR", en: "Paris Region", fr: "Île-de-France", continent: "europe", type: "region" },
  "idf": { code: "FR", en: "Paris Region", fr: "Île-de-France", continent: "europe", type: "region" },
  "guichen": { code: "FR", en: "Guichen", fr: "Guichen", continent: "europe", type: "city" },

  // Bretagne & Villes Bretonnes 🇫🇷
  "bretagne": { code: "FR", en: "Brittany", fr: "Bretagne", continent: "europe", type: "region" },
  "brittany": { code: "FR", en: "Brittany", fr: "Bretagne", continent: "europe", type: "region" },
  "breizh": { code: "FR", en: "Brittany", fr: "Bretagne", continent: "europe", type: "region" },
  "rennes": { code: "FR", en: "Rennes", fr: "Rennes", continent: "europe", type: "city" },
  "brest": { code: "FR", en: "Brest", fr: "Brest", continent: "europe", type: "city" },
  "quimper": { code: "FR", en: "Quimper", fr: "Quimper", continent: "europe", type: "city" },
  "lorient": { code: "FR", en: "Lorient", fr: "Lorient", continent: "europe", type: "city" },
  "vannes": { code: "FR", en: "Vannes", fr: "Vannes", continent: "europe", type: "city" },
  "saint-brieuc": { code: "FR", en: "Saint-Brieuc", fr: "Saint-Brieuc", continent: "europe", type: "city" },
  "saint brieuc": { code: "FR", en: "Saint-Brieuc", fr: "Saint-Brieuc", continent: "europe", type: "city" },
  "saint-malo": { code: "FR", en: "Saint-Malo", fr: "Saint-Malo", continent: "europe", type: "city" },
  "saint malo": { code: "FR", en: "Saint-Malo", fr: "Saint-Malo", continent: "europe", type: "city" },
  "lannion": { code: "FR", en: "Lannion", fr: "Lannion", continent: "europe", type: "city" },
  "concarneau": { code: "FR", en: "Concarneau", fr: "Concarneau", continent: "europe", type: "city" },
  "pontivy": { code: "FR", en: "Pontivy", fr: "Pontivy", continent: "europe", type: "city" },
  "landerneau": { code: "FR", en: "Landerneau", fr: "Landerneau", continent: "europe", type: "city" },
  "morbihan": { code: "FR", en: "Morbihan", fr: "Morbihan", continent: "europe", type: "region" },
  "finistere": { code: "FR", en: "Finistère", fr: "Finistère", continent: "europe", type: "region" },
  "finistère": { code: "FR", en: "Finistère", fr: "Finistère", continent: "europe", type: "region" },
  "ille-et-vilaine": { code: "FR", en: "Ille-et-Vilaine", fr: "Ille-et-Vilaine", continent: "europe", type: "region" },
  "cotes-d-armor": { code: "FR", en: "Côtes-d'Armor", fr: "Côtes-d'Armor", continent: "europe", type: "region" },

  "allemagne": { code: "DE", en: "Germany", fr: "Allemagne", continent: "europe", type: "country" },
  "germany": { code: "DE", en: "Germany", fr: "Allemagne", continent: "europe", type: "country" },
  "deutschland": { code: "DE", en: "Germany", fr: "Allemagne", continent: "europe", type: "country" },
  "berlin": { code: "DE", en: "Germany", fr: "Berlin", continent: "europe", type: "country" },

  "espagne": { code: "ES", en: "Spain", fr: "Espagne", continent: "europe", type: "country" },
  "spain": { code: "ES", en: "Spain", fr: "Espagne", continent: "europe", type: "country" },
  "españa": { code: "ES", en: "Spain", fr: "Espagne", continent: "europe", type: "country" },
  "madrid": { code: "ES", en: "Spain", fr: "Madrid", continent: "europe", type: "country" },

  "angleterre": { code: "GB", en: "United Kingdom", fr: "Angleterre", continent: "europe", type: "country" },
  "royaume-uni": { code: "GB", en: "United Kingdom", fr: "Royaume-Uni", continent: "europe", type: "country" },
  "royaume uni": { code: "GB", en: "United Kingdom", fr: "Royaume-Uni", continent: "europe", type: "country" },
  "uk": { code: "GB", en: "United Kingdom", fr: "Royaume-Uni", continent: "europe", type: "country" },
  "united kingdom": { code: "GB", en: "United Kingdom", fr: "Royaume-Uni", continent: "europe", type: "country" },
  "londres": { code: "GB", en: "United Kingdom", fr: "Londres", continent: "europe", type: "country" },
  "london": { code: "GB", en: "United Kingdom", fr: "Londres", continent: "europe", type: "country" },

  "italie": { code: "IT", en: "Italy", fr: "Italie", continent: "europe", type: "country" },
  "italy": { code: "IT", en: "Italy", fr: "Italie", continent: "europe", type: "country" },
  "italia": { code: "IT", en: "Italy", fr: "Italie", continent: "europe", type: "country" },

  "portugal": { code: "PT", en: "Portugal", fr: "Portugal", continent: "europe", type: "country" },
  "lisbonne": { code: "PT", en: "Lisbon", fr: "Lisbonne", continent: "europe", type: "city" },
  "lisbon": { code: "PT", en: "Lisbon", fr: "Lisbonne", continent: "europe", type: "city" },
  "porto": { code: "PT", en: "Porto", fr: "Porto", continent: "europe", type: "city" },

  "belgique": { code: "BE", en: "Belgium", fr: "Belgique", continent: "europe", type: "country" },
  "belgium": { code: "BE", en: "Belgium", fr: "Belgique", continent: "europe", type: "country" },
  "bruxelles": { code: "BE", en: "Brussels", fr: "Bruxelles", continent: "europe", type: "city" },
  "brussels": { code: "BE", en: "Brussels", fr: "Bruxelles", continent: "europe", type: "city" },

  "suisse": { code: "CH", en: "Switzerland", fr: "Suisse", continent: "europe", type: "country" },
  "switzerland": { code: "CH", en: "Switzerland", fr: "Suisse", continent: "europe", type: "country" },
  "schweiz": { code: "CH", en: "Switzerland", fr: "Suisse", continent: "europe", type: "country" },
  "svizzera": { code: "CH", en: "Switzerland", fr: "Suisse", continent: "europe", type: "country" },
  "geneve": { code: "CH", en: "Geneva", fr: "Genève", continent: "europe", type: "city" },
  "genève": { code: "CH", en: "Geneva", fr: "Genève", continent: "europe", type: "city" },
  "lausanne": { code: "CH", en: "Lausanne", fr: "Lausanne", continent: "europe", type: "city" },
  "zurich": { code: "CH", en: "Zurich", fr: "Zurich", continent: "europe", type: "city" },
  "zürich": { code: "CH", en: "Zurich", fr: "Zurich", continent: "europe", type: "city" },

  "pays-bas": { code: "NL", en: "Netherlands", fr: "Pays-Bas", continent: "europe", type: "country" },
  "pays bas": { code: "NL", en: "Netherlands", fr: "Pays-Bas", continent: "europe", type: "country" },
  "hollande": { code: "NL", en: "Netherlands", fr: "Hollande", continent: "europe", type: "country" },
  "netherlands": { code: "NL", en: "Netherlands", fr: "Pays-Bas", continent: "europe", type: "country" },
  "nederland": { code: "NL", en: "Netherlands", fr: "Pays-Bas", continent: "europe", type: "country" },
  "amsterdam": { code: "NL", en: "Amsterdam", fr: "Amsterdam", continent: "europe", type: "city" },
  "rotterdam": { code: "NL", en: "Rotterdam", fr: "Rotterdam", continent: "europe", type: "city" },

  "irlande": { code: "IE", en: "Ireland", fr: "Irlande", continent: "europe", type: "country" },
  "ireland": { code: "IE", en: "Ireland", fr: "Irlande", continent: "europe", type: "country" },
  "éire": { code: "IE", en: "Ireland", fr: "Irlande", continent: "europe", type: "country" },
  "dublin": { code: "IE", en: "Dublin", fr: "Dublin", continent: "europe", type: "city" },

  "autriche": { code: "AT", en: "Austria", fr: "Autriche", continent: "europe", type: "country" },
  "austria": { code: "AT", en: "Austria", fr: "Autriche", continent: "europe", type: "country" },
  "österreich": { code: "AT", en: "Austria", fr: "Autriche", continent: "europe", type: "country" },
  "vienne": { code: "AT", en: "Vienna", fr: "Vienne", continent: "europe", type: "city" },
  "wien": { code: "AT", en: "Vienna", fr: "Vienne", continent: "europe", type: "city" },

  "pologne": { code: "PL", en: "Poland", fr: "Pologne", continent: "europe", type: "country" },
  "poland": { code: "PL", en: "Poland", fr: "Pologne", continent: "europe", type: "country" },
  "polska": { code: "PL", en: "Poland", fr: "Pologne", continent: "europe", type: "country" },
  "varsovie": { code: "PL", en: "Warsaw", fr: "Varsovie", continent: "europe", type: "city" },
  "warsaw": { code: "PL", en: "Warsaw", fr: "Varsovie", continent: "europe", type: "city" },
  "cracovie": { code: "PL", en: "Krakow", fr: "Cracovie", continent: "europe", type: "city" },
  "krakow": { code: "PL", en: "Krakow", fr: "Cracovie", continent: "europe", type: "city" },

  "milan": { code: "IT", en: "Milan", fr: "Milan", continent: "europe", type: "city" },
  "milano": { code: "IT", en: "Milan", fr: "Milan", continent: "europe", type: "city" },
  "rome": { code: "IT", en: "Rome", fr: "Rome", continent: "europe", type: "city" },
  "roma": { code: "IT", en: "Rome", fr: "Rome", continent: "europe", type: "city" },

  "russie": { code: "RU", en: "Russia", fr: "Russie", continent: "europe", type: "country" },
  "russia": { code: "RU", en: "Russia", fr: "Russie", continent: "europe", type: "country" },
  "grece": { code: "GR", en: "Greece", fr: "Grèce", continent: "europe", type: "country" },
  "grèce": { code: "GR", en: "Greece", fr: "Grèce", continent: "europe", type: "country" },

  // --- AFRIQUE ---
  "bj": { code: "BJ", en: "Benin", fr: "Bénin", continent: "africa", type: "country" },
  "benin": { code: "BJ", en: "Benin", fr: "Bénin", continent: "africa", type: "country" },
  "bénin": { code: "BJ", en: "Benin", fr: "Bénin", continent: "africa", type: "country" },
  "cotonou": { code: "BJ", en: "Benin", fr: "Cotonou", continent: "africa", type: "country" },
  "parakou": { code: "BJ", en: "Benin", fr: "Parakou", continent: "africa", type: "country" },
  "porto-novo": { code: "BJ", en: "Benin", fr: "Porto-Novo", continent: "africa", type: "country" },
  "porto novo": { code: "BJ", en: "Benin", fr: "Porto-Novo", continent: "africa", type: "country" },
  "portonovo": { code: "BJ", en: "Benin", fr: "Porto-Novo", continent: "africa", type: "country" },
  "oueme": { code: "BJ", en: "Benin", fr: "Ouémé", continent: "africa", type: "country" },
  "ouémé": { code: "BJ", en: "Benin", fr: "Ouémé", continent: "africa", type: "country" },

  "nigeria": { code: "NG", en: "Nigeria", fr: "Nigéria", continent: "africa", type: "country" },
  "nigéria": { code: "NG", en: "Nigeria", fr: "Nigéria", continent: "africa", type: "country" },
  "lagos": { code: "NG", en: "Nigeria", fr: "Lagos", continent: "africa", type: "country" },
  "abuja": { code: "NG", en: "Nigeria", fr: "Abuja", continent: "africa", type: "country" },
  "ibadan": { code: "NG", en: "Nigeria", fr: "Ibadan", continent: "africa", type: "country" },
  "abeokuta": { code: "NG", en: "Nigeria", fr: "Abeokuta", continent: "africa", type: "country" },

  "ci": { code: "CI", en: "Ivory Coast", fr: "Côte d'Ivoire", continent: "africa", type: "country" },
  "cote d'ivoire": { code: "CI", en: "Ivory Coast", fr: "Côte d'Ivoire", continent: "africa", type: "country" },
  "côte d'ivoire": { code: "CI", en: "Ivory Coast", fr: "Côte d'Ivoire", continent: "africa", type: "country" },
  "cotedivoire": { code: "CI", en: "Ivory Coast", fr: "Côte d'Ivoire", continent: "africa", type: "country" },
  "ivory coast": { code: "CI", en: "Ivory Coast", fr: "Côte d'Ivoire", continent: "africa", type: "country" },
  "abidjan": { code: "CI", en: "Ivory Coast", fr: "Abidjan", continent: "africa", type: "country" },
  "yamoussoukro": { code: "CI", en: "Ivory Coast", fr: "Yamoussoukro", continent: "africa", type: "country" },
  "bouake": { code: "CI", en: "Ivory Coast", fr: "Bouaké", continent: "africa", type: "country" },
  "bouaké": { code: "CI", en: "Ivory Coast", fr: "Bouaké", continent: "africa", type: "country" },
  "daloa": { code: "CI", en: "Ivory Coast", fr: "Daloa", continent: "africa", type: "country" },
  "san-pedro": { code: "CI", en: "Ivory Coast", fr: "San-Pédro", continent: "africa", type: "country" },
  "korhogo": { code: "CI", en: "Ivory Coast", fr: "Korhogo", continent: "africa", type: "country" },
  "duekoue": { code: "CI", en: "Ivory Coast", fr: "Duékoué", continent: "africa", type: "country" },
  "duékoué": { code: "CI", en: "Ivory Coast", fr: "Duékoué", continent: "africa", type: "country" },
  "katiola": { code: "CI", en: "Ivory Coast", fr: "Katiola", continent: "africa", type: "country" },

  "senegal": { code: "SN", en: "Senegal", fr: "Sénégal", continent: "africa", type: "country" },
  "sénégal": { code: "SN", en: "Senegal", fr: "Sénégal", continent: "africa", type: "country" },
  "dakar": { code: "SN", en: "Senegal", fr: "Dakar", continent: "africa", type: "country" },
  "thies": { code: "SN", en: "Senegal", fr: "Thiès", continent: "africa", type: "country" },
  "thiès": { code: "SN", en: "Senegal", fr: "Thiès", continent: "africa", type: "country" },
  "kaolack": { code: "SN", en: "Senegal", fr: "Kaolack", continent: "africa", type: "country" },
  "touba": { code: "SN", en: "Senegal", fr: "Touba", continent: "africa", type: "country" },
  "ziguinchor": { code: "SN", en: "Senegal", fr: "Ziguinchor", continent: "africa", type: "country" },
  "saint-louis": { code: "SN", en: "Senegal", fr: "Saint-Louis", continent: "africa", type: "country" },
  "matam": { code: "SN", en: "Senegal", fr: "Matam", continent: "africa", type: "country" },

  "cameroun": { code: "CM", en: "Cameroon", fr: "Cameroun", continent: "africa", type: "country" },
  "cameroune": { code: "CM", en: "Cameroon", fr: "Cameroun", continent: "africa", type: "country" },
  "cameroon": { code: "CM", en: "Cameroon", fr: "Cameroun", continent: "africa", type: "country" },
  "yaounde": { code: "CM", en: "Cameroon", fr: "Yaoundé", continent: "africa", type: "country" },
  "yaoundé": { code: "CM", en: "Cameroon", fr: "Yaoundé", continent: "africa", type: "country" },
  "douala": { code: "CM", en: "Cameroon", fr: "Douala", continent: "africa", type: "country" },
  "bamenda": { code: "CM", en: "Cameroon", fr: "Bamenda", continent: "africa", type: "country" },
  "buea": { code: "CM", en: "Cameroon", fr: "Buéa", continent: "africa", type: "country" },
  "buéa": { code: "CM", en: "Cameroon", fr: "Buéa", continent: "africa", type: "country" },
  "limbe": { code: "CM", en: "Cameroon", fr: "Limbé", continent: "africa", type: "country" },
  "limbé": { code: "CM", en: "Cameroon", fr: "Limbé", continent: "africa", type: "country" },
  "ebolowa": { code: "CM", en: "Cameroon", fr: "Ebolowa", continent: "africa", type: "country" },

  "togo": { code: "TG", en: "Togo", fr: "Togo", continent: "africa", type: "country" },
  "lome": { code: "TG", en: "Togo", fr: "Lomé", continent: "africa", type: "country" },
  "lomé": { code: "TG", en: "Togo", fr: "Lomé", continent: "africa", type: "country" },

  "gh": { code: "GH", en: "Ghana", fr: "Ghana", continent: "africa", type: "country" },
  "ghana": { code: "GH", en: "Ghana", fr: "Ghana", continent: "africa", type: "country" },
  "accra": { code: "GH", en: "Ghana", fr: "Accra", continent: "africa", type: "country" },
  "kumasi": { code: "GH", en: "Ghana", fr: "Kumasi", continent: "africa", type: "country" },
  "tema": { code: "GH", en: "Ghana", fr: "Tema", continent: "africa", type: "country" },
  "tamale": { code: "GH", en: "Ghana", fr: "Tamale", continent: "africa", type: "country" },
  "takoradi": { code: "GH", en: "Ghana", fr: "Takoradi", continent: "africa", type: "country" },
  "cape coast": { code: "GH", en: "Ghana", fr: "Cape Coast", continent: "africa", type: "country" },
  "sunyani": { code: "GH", en: "Ghana", fr: "Sunyani", continent: "africa", type: "country" },
  "koforidua": { code: "GH", en: "Ghana", fr: "Koforidua", continent: "africa", type: "country" },
  "ashanti": { code: "GH", en: "Ghana", fr: "Ashanti", continent: "africa", type: "country" },

  "ml": { code: "ML", en: "Mali", fr: "Mali", continent: "africa", type: "country" },
  "mali": { code: "ML", en: "Mali", fr: "Mali", continent: "africa", type: "country" },
  "bamako": { code: "ML", en: "Mali", fr: "Bamako", continent: "africa", type: "country" },
  "sikasso": { code: "ML", en: "Mali", fr: "Sikasso", continent: "africa", type: "country" },
  "kayes": { code: "ML", en: "Mali", fr: "Kayes", continent: "africa", type: "country" },
  "mopti": { code: "ML", en: "Mali", fr: "Mopti", continent: "africa", type: "country" },
  "segou": { code: "ML", en: "Mali", fr: "Ségou", continent: "africa", type: "country" },
  "ségou": { code: "ML", en: "Mali", fr: "Ségou", continent: "africa", type: "country" },
  "gao": { code: "ML", en: "Mali", fr: "Gao", continent: "africa", type: "country" },
  "tombouctou": { code: "ML", en: "Mali", fr: "Tombouctou", continent: "africa", type: "country" },
  "timbuktu": { code: "ML", en: "Mali", fr: "Tombouctou", continent: "africa", type: "country" },
  "koutiala": { code: "ML", en: "Mali", fr: "Koutiala", continent: "africa", type: "country" },
  "koulikoro": { code: "ML", en: "Mali", fr: "Koulikoro", continent: "africa", type: "country" },
  "bougouni": { code: "ML", en: "Mali", fr: "Bougouni", continent: "africa", type: "country" },
  "markala": { code: "ML", en: "Mali", fr: "Markala", continent: "africa", type: "country" },
  "san": { code: "ML", en: "Mali", fr: "San", continent: "africa", type: "country" },

  "ne": { code: "NE", en: "The Niger", fr: "Niger", continent: "africa", type: "country" },
  "niger": { code: "NE", en: "The Niger", fr: "Niger", continent: "africa", type: "country" },
  "niamey": { code: "NE", en: "The Niger", fr: "Niamey", continent: "africa", type: "country" },
  "maradi": { code: "NE", en: "The Niger", fr: "Maradi", continent: "africa", type: "country" },
  "zinder": { code: "NE", en: "The Niger", fr: "Zinder", continent: "africa", type: "country" },
  "tahoua": { code: "NE", en: "The Niger", fr: "Tahoua", continent: "africa", type: "country" },
  "agadez": { code: "NE", en: "The Niger", fr: "Agadez", continent: "africa", type: "country" },
  "diffa": { code: "NE", en: "The Niger", fr: "Diffa", continent: "africa", type: "country" },
  "dosso": { code: "NE", en: "The Niger", fr: "Dosso", continent: "africa", type: "country" },
  "tillaberi": { code: "NE", en: "The Niger", fr: "Tillabéri", continent: "africa", type: "country" },
  "tillabéri": { code: "NE", en: "The Niger", fr: "Tillabéri", continent: "africa", type: "country" },
  "baleyara": { code: "NE", en: "The Niger", fr: "Baleyara", continent: "africa", type: "country" },

  "bf": { code: "BF", en: "Burkina Faso", fr: "Burkina Faso", continent: "africa", type: "country" },
  "burkina": { code: "BF", en: "Burkina Faso", fr: "Burkina Faso", continent: "africa", type: "country" },
  "burkina faso": { code: "BF", en: "Burkina Faso", fr: "Burkina Faso", continent: "africa", type: "country" },
  "burkina-faso": { code: "BF", en: "Burkina Faso", fr: "Burkina Faso", continent: "africa", type: "country" },
  "ouagadougou": { code: "BF", en: "Burkina Faso", fr: "Ouagadougou", continent: "africa", type: "country" },
  "ouaga": { code: "BF", en: "Burkina Faso", fr: "Ouagadougou", continent: "africa", type: "country" },
  "bobo": { code: "BF", en: "Burkina Faso", fr: "Bobo-Dioulasso", continent: "africa", type: "country" },
  "bobo-dioulasso": { code: "BF", en: "Burkina Faso", fr: "Bobo-Dioulasso", continent: "africa", type: "country" },
  "koudougou": { code: "BF", en: "Burkina Faso", fr: "Koudougou", continent: "africa", type: "country" },
  "banfora": { code: "BF", en: "Burkina Faso", fr: "Banfora", continent: "africa", type: "country" },
  "ouahigouya": { code: "BF", en: "Burkina Faso", fr: "Ouahigouya", continent: "africa", type: "country" },
  "kaya": { code: "BF", en: "Burkina Faso", fr: "Kaya", continent: "africa", type: "country" },
  "dédougou": { code: "BF", en: "Burkina Faso", fr: "Dédougou", continent: "africa", type: "country" },
  "dedougou": { code: "BF", en: "Burkina Faso", fr: "Dédougou", continent: "africa", type: "country" },
  "fada": { code: "BF", en: "Burkina Faso", fr: "Fada N'Gourma", continent: "africa", type: "country" },

  // Maroc 🇲🇦
  "ma": { code: "MA", en: "Morocco", fr: "Maroc", continent: "africa", type: "country" },
  "maroc": { code: "MA", en: "Morocco", fr: "Maroc", continent: "africa", type: "country" },
  "morocco": { code: "MA", en: "Morocco", fr: "Maroc", continent: "africa", type: "country" },
  "المغرب": { code: "MA", en: "Morocco", fr: "Maroc", continent: "africa", type: "country" },
  "casablanca": { code: "MA", en: "Morocco", fr: "Casablanca", continent: "africa", type: "country" },
  "casa": { code: "MA", en: "Morocco", fr: "Casablanca", continent: "africa", type: "country" },
  "rabat": { code: "MA", en: "Morocco", fr: "Rabat", continent: "africa", type: "country" },
  "marrakech": { code: "MA", en: "Morocco", fr: "Marrakech", continent: "africa", type: "country" },
  "tanger": { code: "MA", en: "Morocco", fr: "Tanger", continent: "africa", type: "country" },
  "tangier": { code: "MA", en: "Morocco", fr: "Tanger", continent: "africa", type: "country" },
  "agadir": { code: "MA", en: "Morocco", fr: "Agadir", continent: "africa", type: "country" },
  "fès": { code: "MA", en: "Morocco", fr: "Fès", continent: "africa", type: "country" },
  "fes": { code: "MA", en: "Morocco", fr: "Fès", continent: "africa", type: "country" },
  "meknès": { code: "MA", en: "Morocco", fr: "Meknès", continent: "africa", type: "country" },
  "meknes": { code: "MA", en: "Morocco", fr: "Meknès", continent: "africa", type: "country" },
  "oujda": { code: "MA", en: "Morocco", fr: "Oujda", continent: "africa", type: "country" },

  // Algérie 🇩🇿
  "dz": { code: "DZ", en: "Algeria", fr: "Algérie", continent: "africa", type: "country" },
  "algerie": { code: "DZ", en: "Algeria", fr: "Algérie", continent: "africa", type: "country" },
  "algérie": { code: "DZ", en: "Algeria", fr: "Algérie", continent: "africa", type: "country" },
  "algeria": { code: "DZ", en: "Algeria", fr: "Algérie", continent: "africa", type: "country" },
  "alger": { code: "DZ", en: "Algeria", fr: "Alger", continent: "africa", type: "country" },
  "الجزائر": { code: "DZ", en: "Algeria", fr: "Algérie", continent: "africa", type: "country" },
  "oran": { code: "DZ", en: "Algeria", fr: "Oran", continent: "africa", type: "country" },
  "وهران": { code: "DZ", en: "Algeria", fr: "Oran", continent: "africa", type: "country" },
  "constantine": { code: "DZ", en: "Algeria", fr: "Constantine", continent: "africa", type: "country" },
  "قسنطينة": { code: "DZ", en: "Algeria", fr: "Constantine", continent: "africa", type: "country" },
  "annaba": { code: "DZ", en: "Algeria", fr: "Annaba", continent: "africa", type: "country" },
  "عنابة": { code: "DZ", en: "Algeria", fr: "Annaba", continent: "africa", type: "country" },
  "setif": { code: "DZ", en: "Algeria", fr: "Sétif", continent: "africa", type: "country" },
  "sétif": { code: "DZ", en: "Algeria", fr: "Sétif", continent: "africa", type: "country" },
  "سطيف": { code: "DZ", en: "Algeria", fr: "Sétif", continent: "africa", type: "country" },
  "tizi ouzou": { code: "DZ", en: "Algeria", fr: "Tizi Ouzou", continent: "africa", type: "country" },
  "tizi": { code: "DZ", en: "Algeria", fr: "Tizi Ouzou", continent: "africa", type: "country" },
  "تيزي وزو": { code: "DZ", en: "Algeria", fr: "Tizi Ouzou", continent: "africa", type: "country" },
  "tlemcen": { code: "DZ", en: "Algeria", fr: "Tlemcen", continent: "africa", type: "country" },
  "batna": { code: "DZ", en: "Algeria", fr: "Batna", continent: "africa", type: "country" },
  "bejaia": { code: "DZ", en: "Algeria", fr: "Béjaïa", continent: "africa", type: "country" },
  "béjaïa": { code: "DZ", en: "Algeria", fr: "Béjaïa", continent: "africa", type: "country" },
  "biskra": { code: "DZ", en: "Algeria", fr: "Biskra", continent: "africa", type: "country" },

  // Tunisie 🇹🇳
  "tn": { code: "TN", en: "Tunisia", fr: "Tunisie", continent: "africa", type: "country" },
  "tunisie": { code: "TN", en: "Tunisia", fr: "Tunisie", continent: "africa", type: "country" },
  "tunisia": { code: "TN", en: "Tunisia", fr: "Tunisie", continent: "africa", type: "country" },
  "تونس": { code: "TN", en: "Tunisia", fr: "Tunisie", continent: "africa", type: "country" },
  "tunis": { code: "TN", en: "Tunisia", fr: "Tunis", continent: "africa", type: "country" },
  "sfax": { code: "TN", en: "Tunisia", fr: "Sfax", continent: "africa", type: "country" },
  "sousse": { code: "TN", en: "Tunisia", fr: "Sousse", continent: "africa", type: "country" },
  "kairouan": { code: "TN", en: "Tunisia", fr: "Kairouan", continent: "africa", type: "country" },
  "bizerte": { code: "TN", en: "Tunisia", fr: "Bizerte", continent: "africa", type: "country" },
  "monastir": { code: "TN", en: "Tunisia", fr: "Monastir", continent: "africa", type: "country" },
  "gabes": { code: "TN", en: "Tunisia", fr: "Gabès", continent: "africa", type: "country" },
  "gabès": { code: "TN", en: "Tunisia", fr: "Gabès", continent: "africa", type: "country" },
  "ariana": { code: "TN", en: "Tunisia", fr: "Ariana", continent: "africa", type: "country" },
  "gafsa": { code: "TN", en: "Tunisia", fr: "Gafsa", continent: "africa", type: "country" },
  "kef": { code: "TN", en: "Tunisia", fr: "Le Kef", continent: "africa", type: "country" },
  "tataouine": { code: "TN", en: "Tunisia", fr: "Tataouine", continent: "africa", type: "country" },

  "egypte": { code: "EG", en: "Egypt", fr: "Égypte", continent: "africa", type: "country" },
  "égypte": { code: "EG", en: "Egypt", fr: "Égypte", continent: "africa", type: "country" },
  "egypt": { code: "EG", en: "Egypt", fr: "Égypte", continent: "africa", type: "country" },
  "le caire": { code: "EG", en: "Egypt", fr: "Le Caire", continent: "africa", type: "country" },
  "cairo": { code: "EG", en: "Egypt", fr: "Le Caire", continent: "africa", type: "country" },

  "rdc": { code: "CD", en: "Congo", fr: "RDC", continent: "africa", type: "country" },
  "congo": { code: "CD", en: "Congo", fr: "Congo", continent: "africa", type: "country" },
  "kinshasa": { code: "CD", en: "Congo", fr: "Kinshasa", continent: "africa", type: "country" },
  "mali": { code: "ML", en: "Mali", fr: "Mali", continent: "africa", type: "country" },
  "bamako": { code: "ML", en: "Mali", fr: "Bamako", continent: "africa", type: "country" },
  "burkina": { code: "BF", en: "Burkina Faso", fr: "Burkina Faso", continent: "africa", type: "country" },
  "burkina faso": { code: "BF", en: "Burkina Faso", fr: "Burkina Faso", continent: "africa", type: "country" },
  "madagascar": { code: "MG", en: "Madagascar", fr: "Madagascar", continent: "africa", type: "country" },
  // Afrique du Sud 🇿🇦
  "za": { code: "ZA", en: "South Africa", fr: "Afrique du Sud", continent: "africa", type: "country" },
  "afrique du sud": { code: "ZA", en: "South Africa", fr: "Afrique du Sud", continent: "africa", type: "country" },
  "south africa": { code: "ZA", en: "South Africa", fr: "Afrique du Sud", continent: "africa", type: "country" },
  "suid-afrika": { code: "ZA", en: "South Africa", fr: "Afrique du Sud", continent: "africa", type: "country" },
  "johannesburg": { code: "ZA", en: "South Africa", fr: "Johannesburg", continent: "africa", type: "country" },
  "joburg": { code: "ZA", en: "South Africa", fr: "Johannesburg", continent: "africa", type: "country" },
  "cape town": { code: "ZA", en: "South Africa", fr: "Le Cap", continent: "africa", type: "country" },
  "le cap": { code: "ZA", en: "South Africa", fr: "Le Cap", continent: "africa", type: "country" },
  "durban": { code: "ZA", en: "South Africa", fr: "Durban", continent: "africa", type: "country" },
  "pretoria": { code: "ZA", en: "South Africa", fr: "Pretoria", continent: "africa", type: "country" },
  "soweto": { code: "ZA", en: "South Africa", fr: "Soweto", continent: "africa", type: "country" },
  "gauteng": { code: "ZA", en: "South Africa", fr: "Gauteng", continent: "africa", type: "country" },

  // Malawi 🇲🇼
  "mw": { code: "MW", en: "Malawi", fr: "Malawi", continent: "africa", type: "country" },
  "malawi": { code: "MW", en: "Malawi", fr: "Malawi", continent: "africa", type: "country" },
  "malawian": { code: "MW", en: "Malawi", fr: "Malawi", continent: "africa", type: "country" },
  "lilongwe": { code: "MW", en: "Malawi", fr: "Lilongwe", continent: "africa", type: "country" },
  "blantyre": { code: "MW", en: "Malawi", fr: "Blantyre", continent: "africa", type: "country" },
  "zomba": { code: "MW", en: "Malawi", fr: "Zomba", continent: "africa", type: "country" },
  "mzuzu": { code: "MW", en: "Malawi", fr: "Mzuzu", continent: "africa", type: "country" },

  // Mauritanie 🇲🇷
  "mr": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "mauritanie": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "mouritani": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "mouritanie": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "mauritania": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "mauritanien": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "mauritanienne": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },
  "nouakchott": { code: "MR", en: "Mauritania", fr: "Nouakchott", continent: "africa", type: "country" },
  "nouadhibou": { code: "MR", en: "Mauritania", fr: "Nouadhibou", continent: "africa", type: "country" },
  "zouerate": { code: "MR", en: "Mauritania", fr: "Zouérat", continent: "africa", type: "country" },
  "zouerat": { code: "MR", en: "Mauritania", fr: "Zouérat", continent: "africa", type: "country" },
  "موريتانيا": { code: "MR", en: "Mauritania", fr: "Mauritanie", continent: "africa", type: "country" },

  // Sierra Leone 🇸🇱
  "sl": { code: "SL", en: "Sierra Leone", fr: "Sierra Leone", continent: "africa", type: "country" },
  "sierra leone": { code: "SL", en: "Sierra Leone", fr: "Sierra Leone", continent: "africa", type: "country" },
  "sierraleone": { code: "SL", en: "Sierra Leone", fr: "Sierra Leone", continent: "africa", type: "country" },
  "serra leone": { code: "SL", en: "Sierra Leone", fr: "Sierra Leone", continent: "africa", type: "country" },
  "sierra léone": { code: "SL", en: "Sierra Leone", fr: "Sierra Leone", continent: "africa", type: "country" },
  "sierraleonais": { code: "SL", en: "Sierra Leone", fr: "Sierra Leone", continent: "africa", type: "country" },
  "freetown": { code: "SL", en: "Sierra Leone", fr: "Freetown", continent: "africa", type: "country" },
  "bo": { code: "SL", en: "Sierra Leone", fr: "Bo", continent: "africa", type: "country" },
  "kenema": { code: "SL", en: "Sierra Leone", fr: "Kenema", continent: "africa", type: "country" },
  "makeni": { code: "SL", en: "Sierra Leone", fr: "Makeni", continent: "africa", type: "country" },
  "koidu": { code: "SL", en: "Sierra Leone", fr: "Koidu", continent: "africa", type: "country" },
  "kenya": { code: "KE", en: "Kenya", fr: "Kenya", continent: "africa", type: "country" },
  "angola": { code: "AO", en: "Angola", fr: "Angola", continent: "africa", type: "country" },
  "gabon": { code: "GA", en: "Gabon", fr: "Gabon", continent: "africa", type: "country" },
  // Guinée (Conakry) 🇬🇳
  "gn": { code: "GN", en: "Guinea", fr: "Guinée", continent: "africa", type: "country" },
  "guinea": { code: "GN", en: "Guinea", fr: "Guinée", continent: "africa", type: "country" },
  "guinee": { code: "GN", en: "Guinea", fr: "Guinée", continent: "africa", type: "country" },
  "guinée": { code: "GN", en: "Guinea", fr: "Guinée", continent: "africa", type: "country" },
  "guinee conakry": { code: "GN", en: "Guinea", fr: "Guinée (Conakry)", continent: "africa", type: "country" },
  "guinée conakry": { code: "GN", en: "Guinea", fr: "Guinée (Conakry)", continent: "africa", type: "country" },
  "guinea conakry": { code: "GN", en: "Guinea", fr: "Guinée (Conakry)", continent: "africa", type: "country" },
  "conakry": { code: "GN", en: "Guinea", fr: "Conakry", continent: "africa", type: "country" },
  "kankan": { code: "GN", en: "Guinea", fr: "Kankan", continent: "africa", type: "country" },
  "kindia": { code: "GN", en: "Guinea", fr: "Kindia", continent: "africa", type: "country" },
  "labe": { code: "GN", en: "Guinea", fr: "Labé", continent: "africa", type: "country" },
  "labé": { code: "GN", en: "Guinea", fr: "Labé", continent: "africa", type: "country" },
  "nzerekore": { code: "GN", en: "Guinea", fr: "Nzérékoré", continent: "africa", type: "country" },
  "nzérékoré": { code: "GN", en: "Guinea", fr: "Nzérékoré", continent: "africa", type: "country" },

  // Guinée-Bissau 🇬🇼
  "gw": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "guinee-bissau": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "guinée-bissau": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "guinee bissau": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "guinée bissau": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "guinea-bissau": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "guinea bissau": { code: "GW", en: "Guinea-Bissau", fr: "Guinée-Bissau", continent: "africa", type: "country" },
  "bissau": { code: "GW", en: "Guinea-Bissau", fr: "Bissau", continent: "africa", type: "country" },

  // Guinée équatoriale 🇬🇶
  "gq": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "guinee equatoriale": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "guinée équatoriale": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "guinee-equatoriale": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "guinée-équatoriale": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "guinea ecuatorial": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "equatorial guinea": { code: "GQ", en: "Equatorial Guinea", fr: "Guinée équatoriale", continent: "africa", type: "country" },
  "malabo": { code: "GQ", en: "Equatorial Guinea", fr: "Malabo", continent: "africa", type: "country" },
  "bata": { code: "GQ", en: "Equatorial Guinea", fr: "Bata", continent: "africa", type: "country" },
  "niger": { code: "NE", en: "Niger", fr: "Niger", continent: "africa", type: "country" },
  "rwanda": { code: "RW", en: "Rwanda", fr: "Rwanda", continent: "africa", type: "country" },

  // Zambie 🇿🇲
  "zm": { code: "ZM", en: "Zambia", fr: "Zambie", continent: "africa", type: "country" },
  "zambia": { code: "ZM", en: "Zambia", fr: "Zambie", continent: "africa", type: "country" },
  "zambie": { code: "ZM", en: "Zambia", fr: "Zambie", continent: "africa", type: "country" },
  "zambien": { code: "ZM", en: "Zambia", fr: "Zambie", continent: "africa", type: "country" },
  "zambienne": { code: "ZM", en: "Zambia", fr: "Zambie", continent: "africa", type: "country" },
  "lusaka": { code: "ZM", en: "Zambia", fr: "Lusaka", continent: "africa", type: "country" },
  "ndola": { code: "ZM", en: "Zambia", fr: "Ndola", continent: "africa", type: "country" },
  "kitwe": { code: "ZM", en: "Zambia", fr: "Kitwe", continent: "africa", type: "country" },
  "livingstone": { code: "ZM", en: "Zambia", fr: "Livingstone", continent: "africa", type: "country" },
  "kabwe": { code: "ZM", en: "Zambia", fr: "Kabwe", continent: "africa", type: "country" },

  // --- AMÉRIQUES ---
  "usa": { code: "US", en: "United States", fr: "États-Unis", continent: "americas", type: "country" },
  "etats-unis": { code: "US", en: "United States", fr: "États-Unis", continent: "americas", type: "country" },
  "états-unis": { code: "US", en: "United States", fr: "États-Unis", continent: "americas", type: "country" },
  "etats unis": { code: "US", en: "United States", fr: "États-Unis", continent: "americas", type: "country" },
  "united states": { code: "US", en: "United States", fr: "États-Unis", continent: "americas", type: "country" },

  "californie": { code: "US", state: "California", en: "California", fr: "Californie", continent: "americas", type: "state" },
  "california": { code: "US", state: "California", en: "California", fr: "Californie", continent: "americas", type: "state" },
  "hawai": { code: "US", state: "Hawaii", en: "Hawaii", fr: "Hawaï", continent: "americas", type: "state" },
  "hawaï": { code: "US", state: "Hawaii", en: "Hawaii", fr: "Hawaï", continent: "americas", type: "state" },
  "hawaii": { code: "US", state: "Hawaii", en: "Hawaii", fr: "Hawaï", continent: "americas", type: "state" },
  "goergie": { code: "US", state: "Georgia", en: "Georgia", fr: "Géorgie", continent: "americas", type: "state" },
  "georgie": { code: "US", state: "Georgia", en: "Georgia", fr: "Géorgie", continent: "americas", type: "state" },
  "géorgie": { code: "US", state: "Georgia", en: "Georgia", fr: "Géorgie", continent: "americas", type: "state" },
  "georgia": { code: "US", state: "Georgia", en: "Georgia", fr: "Géorgie", continent: "americas", type: "state" },
  "iowa": { code: "US", state: "Iowa", en: "Iowa", fr: "Iowa", continent: "americas", type: "state" },
  "michigan": { code: "US", state: "Michigan", en: "Michigan", fr: "Michigan", continent: "americas", type: "state" },
  "floride": { code: "US", state: "Florida", en: "Florida", fr: "Floride", continent: "americas", type: "state" },
  "florida": { code: "US", state: "Florida", en: "Florida", fr: "Floride", continent: "americas", type: "state" },
  "texas": { code: "US", state: "Texas", en: "Texas", fr: "Texas", continent: "americas", type: "state" },
  "louisiane": { code: "US", state: "Louisiana", en: "Louisiana", fr: "Louisiane", continent: "americas", type: "state" },
  "louisiana": { code: "US", state: "Louisiana", en: "Louisiana", fr: "Louisiane", continent: "americas", type: "state" },
  "pennsylvanie": { code: "US", state: "Pennsylvania", en: "Pennsylvania", fr: "Pennsylvanie", continent: "americas", type: "state" },
  "pennsylvania": { code: "US", state: "Pennsylvania", en: "Pennsylvania", fr: "Pennsylvanie", continent: "americas", type: "state" },
  "ohio": { code: "US", state: "Ohio", en: "Ohio", fr: "Ohio", continent: "americas", type: "state" },
  "illinois": { code: "US", state: "Illinois", en: "Illinois", fr: "Illinois", continent: "americas", type: "state" },
  "washington": { code: "US", state: "Washington", en: "Washington", fr: "Washington", continent: "americas", type: "state" },
  "arizona": { code: "US", state: "Arizona", en: "Arizona", fr: "Arizona", continent: "americas", type: "state" },
  "colorado": { code: "US", state: "Colorado", en: "Colorado", fr: "Colorado", continent: "americas", type: "state" },
  "nevada": { code: "US", state: "Nevada", en: "Nevada", fr: "Nevada", continent: "americas", type: "state" },
  "caroline du nord": { code: "US", state: "North Carolina", en: "North Carolina", fr: "Caroline du Nord", continent: "americas", type: "state" },
  "caroline du sud": { code: "US", state: "South Carolina", en: "South Carolina", fr: "Caroline du Sud", continent: "americas", type: "state" },
  "virginie": { code: "US", state: "Virginia", en: "Virginia", fr: "Virginie", continent: "americas", type: "state" },
  "new york": { code: "US", state: "New York", en: "New York", fr: "New York", continent: "americas", type: "state" },
  "new jersey": { code: "US", state: "New Jersey", en: "New Jersey", fr: "New Jersey", continent: "americas", type: "state" },
  "tennessee": { code: "US", state: "Tennessee", en: "Tennessee", fr: "Tennessee", continent: "americas", type: "state" },

  "canada": { code: "CA", en: "Canada", fr: "Canada", continent: "americas", type: "country" },
  "quebec": { code: "CA", state: "Quebec", en: "Canada", fr: "Québec", continent: "americas", type: "state" },
  "québec": { code: "CA", state: "Quebec", en: "Canada", fr: "Québec", continent: "americas", type: "state" },
  "montreal": { code: "CA", state: "Quebec", en: "Canada", fr: "Montréal", continent: "americas", type: "state" },
  "montréal": { code: "CA", state: "Quebec", en: "Canada", fr: "Montréal", continent: "americas", type: "state" },
  "haiti": { code: "HT", en: "Haiti", fr: "Haïti", continent: "americas", type: "country" },
  "haïti": { code: "HT", en: "Haiti", fr: "Haïti", continent: "americas", type: "country" },
  "bresil": { code: "BR", en: "Brazil", fr: "Brésil", continent: "americas", type: "country" },
  "brésil": { code: "BR", en: "Brazil", fr: "Brésil", continent: "americas", type: "country" },
  "brazil": { code: "BR", en: "Brazil", fr: "Brésil", continent: "americas", type: "country" },
  "mexique": { code: "MX", en: "Mexico", fr: "Mexique", continent: "americas", type: "country" },
  "colombie": { code: "CO", en: "Colombia", fr: "Colombie", continent: "americas", type: "country" },
  "argentine": { code: "AR", en: "Argentina", fr: "Argentine", continent: "americas", type: "country" },

  // --- CONTINENTS DIRECTS (avec variantes d'orthographe) ---
  "afrique": { continent: "africa", en: "Africa", fr: "Afrique", type: "continent", topCodes: ["NG", "SN", "CI", "CM", "MA", "DZ", "EG", "BJ"] },
  "africa": { continent: "africa", en: "Africa", fr: "Afrique", type: "continent", topCodes: ["NG", "SN", "CI", "CM", "MA", "DZ", "EG", "BJ"] },
  "europe": { continent: "europe", en: "Europe", fr: "Europe", type: "continent", topCodes: ["FR", "GB", "DE", "ES", "IT"] },
  "azie": { continent: "asia", en: "Asia", fr: "Asie", type: "continent", topCodes: ["JP", "KR", "VN", "CN", "IN"] },
  "aziez": { continent: "asia", en: "Asia", fr: "Asie", type: "continent", topCodes: ["JP", "KR", "VN", "CN", "IN"] },
  "asie": { continent: "asia", en: "Asia", fr: "Asie", type: "continent", topCodes: ["JP", "KR", "VN", "CN", "IN"] },
  "asia": { continent: "asia", en: "Asia", fr: "Asie", type: "continent", topCodes: ["JP", "KR", "VN", "CN", "IN"] },
  "amerique": { continent: "americas", en: "Americas", fr: "Amériques", type: "continent", topCodes: ["US", "CA", "BR", "MX"] },
  "ameriques": { continent: "americas", en: "Americas", fr: "Amériques", type: "continent", topCodes: ["US", "CA", "BR", "MX"] },
  "oceanie": { continent: "oceania", en: "Oceania", fr: "Océanie", type: "continent", topCodes: ["AU", "NZ"] },
  "océanie": { continent: "oceania", en: "Oceania", fr: "Océanie", type: "continent", topCodes: ["AU", "NZ"] }
};

// Fonction pour déterminer le continent d'un pays à partir de son code ISO 2 lettres
function getContinentFromCountryCode(code) {
  if (!code) return "all";
  const c = code.toUpperCase();
  const AF = ["BJ", "NG", "CI", "SN", "CM", "TG", "GH", "MA", "DZ", "TN", "EG", "CD", "ML", "BF", "MG", "ZA", "KE", "AO", "GA", "GN", "NE", "RW"];
  const EU = ["FR", "DE", "ES", "GB", "IT", "PT", "BE", "CH", "NL", "RU", "PL", "GR", "SE", "NO", "IE", "AT"];
  const AS = ["VN", "KR", "JP", "CN", "IN", "ID", "TH", "PH", "MY", "PK", "SA", "AE", "TR"];
  const AM = ["US", "CA", "HT", "BR", "MX", "CO", "AR", "CL", "PE"];
  const OC = ["AU", "NZ"];
  if (AF.includes(c)) return "africa";
  if (EU.includes(c)) return "europe";
  if (AS.includes(c)) return "asia";
  if (AM.includes(c)) return "americas";
  if (OC.includes(c)) return "oceania";
  return "all";
}

// Résolveur de logo haute fidélité par région (Canada, etc.)
function resolveRegionalStationLogo(st) {
  const nameLow = (st.name || "").toLowerCase();
  const cCode = (st.countrycode || "").toUpperCase();
  const isCanada = cCode === "CA" || (st.country || "").toLowerCase().includes("canada");

  // 1. Logos officiels et stations majeures du Canada 🇨🇦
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
  }

  // 1.b Logos officiels Michigan 🇺🇸
  const stState = (st.state || "").toLowerCase();
  const isMichigan = stState.includes("michigan") || nameLow.includes("michigan") || nameLow.includes("ann arbor") || nameLow.includes("east lansing") || nameLow.includes("detroit");
  if (isMichigan) {
    if (nameLow.includes("wuom") || nameLow.includes("michigan radio") || nameLow.includes("michigan public")) return "assets/logos/wuom-michigan-radio.png";
    if (nameLow.includes("wkar")) return "assets/logos/wkar-east-lansing.png";
    if (nameLow.includes("wemu")) return "assets/logos/wemu-89-1-michigan.svg";
    if (nameLow.includes("muskegon")) return "assets/logos/muskegon-channel-radio.svg";
    if (nameLow.includes("drumbase")) return "assets/logos/drumbase-radio.svg";
  }

  // 1.c Logos officiels Texas 🇺🇸
  const isTexas = stState.includes("texas") || nameLow.includes("texas") || nameLow.includes("houston") || nameLow.includes("austin") || nameLow.includes("dallas") || nameLow.includes("san antonio") || nameLow.includes("fort worth");
  if (isTexas) {
    if (nameLow.includes("houston public") || nameLow.includes("kuhf")) return "assets/logos/houston-public-media-88-7.png";
    if (nameLow.includes("kut ") || nameLow.includes("kut 90") || nameLow.includes("austin music")) return "assets/logos/kut-90-5-austin.png";
    if (nameLow.includes("kera")) return "assets/logos/kera-90-1-dallas.png";
    if (nameLow.includes("radio free texas")) return "assets/logos/radio-free-texas.png";
    if (nameLow.includes("kora")) return "assets/logos/kora-98-3-texas.png";
    if (nameLow.includes("rebel")) return "assets/logos/texas-rebel-radio.svg";
    if (nameLow.includes("koke")) return "assets/logos/koke-fm-austin.svg";
  }

  // 1.d Logos officiels Hawaï 🌺
  const isHawaii = stState.includes("hawaii") || stState.includes("hawai") || nameLow.includes("hawaii") || nameLow.includes("hawai") || nameLow.includes("honolulu") || nameLow.includes("maui") || nameLow.includes("oahu") || nameLow.includes("kauai");
  if (isHawaii) {
    if (nameLow.includes("hpr") || nameLow.includes("hawaii public")) return "assets/logos/hawaii-public-radio.svg";
    if (nameLow.includes("kumu")) return "assets/logos/94-7-kumu-honolulu.svg";
    if (nameLow.includes("mana")) return "assets/logos/mana-o-radio-maui.svg";
    if (nameLow.includes("ukulele")) return "assets/logos/ukulele-island-radio.svg";
    if (nameLow.includes("ktuh")) return "assets/logos/ktuh-honolulu.svg";
  }

  // 1.e Logos officiels Floride ☀️
  const isFlorida = stState.includes("florida") || stState.includes("floride") || nameLow.includes("florida") || nameLow.includes("floride") || nameLow.includes("miami") || nameLow.includes("orlando") || nameLow.includes("tampa") || nameLow.includes("jacksonville");
  if (isFlorida) {
    if (nameLow.includes("wlrn")) return "assets/logos/wlrn-91-3-miami.png";
    if (nameLow.includes("wjct")) return "assets/logos/wjct-jacksonville.png";
    if (nameLow.includes("motown")) return "assets/logos/radio-motown-miami.svg";
    if (nameLow.includes("disco planet")) return "assets/logos/the-disco-planet.svg";
    if (nameLow.includes("italo disco") || nameLow.includes("italodisco")) return "assets/logos/radio-italo-disco.svg";
    if (nameLow.includes("miami beach")) return "assets/logos/miami-beach-radio.svg";
  }

  // 1.f Logos officiels Chicago 🏙️
  const isChicago = nameLow.includes("chicago") || nameLow.includes("wbez") || nameLow.includes("wfmt") || (stState.includes("illinois") && nameLow.includes("chi"));
  if (isChicago) {
    if (nameLow.includes("wbez")) return "assets/logos/wbez-91-5-chicago.png";
    if (nameLow.includes("wfmt")) return "assets/logos/wfmt-98-7-chicago.png";
    if (nameLow.includes("wls") || nameLow.includes("94.7")) return "assets/logos/wls-94-7-chicago.svg";
    if (nameLow.includes("house")) return "assets/logos/chicago-house-radio.svg";
    if (nameLow.includes("wnua") || nameLow.includes("smooth jazz")) return "assets/logos/smooth-jazz-wnua-chicago.svg";
  }

  // 1.f-2 Nouveaux États Iconiques des États-Unis 🇺🇸 (v5.25)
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

  // 1.g Logos officiels Nigéria 🇳🇬
  const isNigeria = (cCode === "NG") || (st.code === "🇳🇬") || (st.country || "").toLowerCase().includes("nigeria") || (st.country || "").toLowerCase().includes("nigéria") || stState.includes("lagos") || stState.includes("ogun") || stState.includes("oyo") || stState.includes("enugu") || stState.includes("rivers") || stState.includes("abia") || stState.includes("abuja") || nameLow.includes("nigeria") || nameLow.includes("lagos") || nameLow.includes("abuja") || nameLow.includes("ibadan") || nameLow.includes("enugu") || nameLow.includes("abeokuta");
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
  }

  // 1.h Logos officiels Cameroun 🇨🇲
  const isCameroon = (cCode === "CM") || (st.code === "🇨🇲") || (st.country || "").toLowerCase().includes("cameroun") || (st.country || "").toLowerCase().includes("cameroon") || stState.includes("yaoundé") || stState.includes("yaounde") || stState.includes("douala") || stState.includes("bamenda") || stState.includes("buea") || stState.includes("limbe") || stState.includes("ebolowa") || nameLow.includes("cameroun") || nameLow.includes("cameroon") || nameLow.includes("yaounde") || nameLow.includes("douala") || nameLow.includes("crtv") || nameLow.includes("237");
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
  }

  // 1.i Logos officiels Sénégal 🇸🇳
  const isSenegal = ((cCode === "SN") || (st.code === "🇸🇳") || (st.country || "").toLowerCase().includes("sénégal") || (st.country || "").toLowerCase().includes("senegal") || stState.includes("dakar") || stState.includes("thiès") || stState.includes("thies") || stState.includes("kaolack") || stState.includes("ziguinchor") || stState.includes("saint-louis") || stState.includes("matam") || nameLow.includes("sénégal") || nameLow.includes("senegal") || nameLow.includes("dakar") || nameLow.includes("ziguinchor") || nameLow.includes("kaolack") || (nameLow.includes("touba") && !nameLow.includes("madjoura"))) && cCode !== "ML" && !(st.country || "").toLowerCase().includes("mali");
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
  }

  // 1.j Logos officiels Bénin 🇧🇯
  const isBenin = (cCode === "BJ") || (st.code === "🇧🇯") || (st.country || "").toLowerCase().includes("bénin") || (st.country || "").toLowerCase().includes("benin") || stState.includes("cotonou") || stState.includes("parakou") || stState.includes("littoral") || stState.includes("borgou") || stState.includes("ouémé") || stState.includes("oueme") || stState.includes("porto-novo") || nameLow.includes("bénin") || nameLow.includes("benin") || nameLow.includes("cotonou") || nameLow.includes("parakou") || nameLow.includes("ortb");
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

  // 1.k Logos officiels Côte d'Ivoire 🇨🇮
  const isCoteIvoire = (cCode === "CI") || (st.code === "🇨🇮") || (st.country || "").toLowerCase().includes("ivoire") || (st.country || "").toLowerCase().includes("ivory") || stState.includes("abidjan") || stState.includes("yamoussoukro") || stState.includes("bouaké") || stState.includes("bouake") || stState.includes("daloa") || stState.includes("san-pedro") || stState.includes("korhogo") || stState.includes("lagunes") || nameLow.includes("ivoire") || nameLow.includes("ivory") || nameLow.includes("abidjan") || nameLow.includes("yamoussoukro") || nameLow.includes("bouake") || nameLow.includes("sikensi");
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

  // 1.l Logos officiels Ghana 🇬🇭
  const isGhana = (cCode === "GH") || (st.code === "🇬🇭") || (st.country || "").toLowerCase().includes("ghana") || stState.includes("accra") || stState.includes("kumasi") || stState.includes("ashanti") || stState.includes("tema") || stState.includes("tamale") || stState.includes("takoradi") || stState.includes("cape coast") || nameLow.includes("ghana") || nameLow.includes("accra") || nameLow.includes("kumasi");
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

  // 1.m Logos officiels Mali 🇲🇱
  const isMali = (cCode === "ML") || (st.code === "🇲🇱") || (st.country || "").toLowerCase().includes("mali") || stState.includes("bamako") || stState.includes("sikasso") || stState.includes("kayes") || stState.includes("mopti") || stState.includes("segou") || stState.includes("ségou") || stState.includes("gao") || stState.includes("tombouctou") || stState.includes("koulikoro") || nameLow.includes("mali") || nameLow.includes("bamako") || nameLow.includes("bougouni");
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

  // 1.n Logos officiels Niger 🇳🇪
  const isNiger = (cCode === "NE") || (st.code === "🇳🇪") || (st.country || "").toLowerCase() === "the niger" || (st.country || "").toLowerCase() === "niger" || stState.includes("niamey") || stState.includes("maradi") || stState.includes("zinder") || stState.includes("tahoua") || stState.includes("agadez") || stState.includes("dosso") || stState.includes("diffa") || stState.includes("tillaberi") || stState.includes("tillabéri") || nameLow.includes("niamey") || nameLow.includes("wadata") || nameLow.includes("gaskia") || nameLow.includes("garkuwa") || (nameLow.includes("dallol") && !nameLow.includes("texas"));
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

  // 1.o Logos officiels Burkina Faso 🇧🇫
  const isBurkina = (cCode === "BF") || (st.code === "🇧🇫") || (st.country || "").toLowerCase().includes("burkina") || stState.includes("ouaga") || stState.includes("bobo") || stState.includes("koudougou") || stState.includes("banfora") || stState.includes("ouahigouya") || nameLow.includes("burkina") || nameLow.includes("ouaga") || nameLow.includes("bobo") || nameLow.includes("koudougou") || nameLow.includes("balafon") || nameLow.includes("bizi") || nameLow.includes("biwi");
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

  // 1.p Logos officiels Guinée (Conakry) 🇬🇳
  const isGuinee = (cCode === "GN") || (st.code === "🇬🇳") || 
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

  // 1.q Logos officiels Guinée-Bissau 🇬🇼
  const isGuineeBissau = (cCode === "GW") || (st.code === "🇬🇼") ||
    (st.country || "").toLowerCase().includes("bissau") ||
    stState.includes("bissau") || nameLow.includes("bissau") || nameLow.includes("voz da guiné") || nameLow.includes("voz da guine");
  if (isGuineeBissau) {
    if (nameLow.includes("esperança") || nameLow.includes("esperanca")) return "assets/logos/radio-esperanca-bissau.svg";
    if (nameLow.includes("voz da guin") || nameLow.includes("voz da guiné")) return "assets/logos/radio-voz-da-guine.svg";
    return "assets/logos/guinee-bissau-radio-badge.svg";
  }

  // 1.r Logos officiels Guinée équatoriale 🇬🇶
  const isGuineeEquatoriale = (cCode === "GQ") || (st.code === "🇬🇶") ||
    (st.country || "").toLowerCase().includes("equatorial") || (st.country || "").toLowerCase().includes("équatoriale") || (st.country || "").toLowerCase().includes("ecuatorial") ||
    stState.includes("malabo") || stState.includes("bioko") || stState.includes("bata") || nameLow.includes("malabo") || nameLow.includes("rnge");
  if (isGuineeEquatoriale) {
    if (nameLow.includes("rnge") || nameLow.includes("nacional")) return "assets/logos/rnge-radio-malabo.svg";
    return "assets/logos/guinee-equatoriale-badge.svg";
  }

  // 1.s Logos officiels Maroc 🇲🇦
  const isMaroc = (cCode === "MA") || (st.code === "🇲🇦") || (st.country || "").toLowerCase().includes("maroc") || (st.country || "").toLowerCase().includes("morocco") ||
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

  // 1.t Logos officiels Tunisie 🇹🇳
  const isTunisie = (cCode === "TN") || (st.code === "🇹🇳") || (st.country || "").toLowerCase().includes("tunis") ||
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

  // 1.u Logos officiels Algérie 🇩🇿
  const isAlgerie = (cCode === "DZ") || (st.code === "🇩🇿") || (st.country || "").toLowerCase().includes("alg") ||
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

  // 1.v Logos officiels Afrique du Sud 🇿🇦
  const isSouthAfrica = (cCode === "ZA") || (st.code === "🇿🇦") || (st.country || "").toLowerCase().includes("south africa") || (st.country || "").toLowerCase().includes("afrique du sud") ||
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

  // 1.w Logos officiels Malawi 🇲🇼
  const isMalawi = (cCode === "MW") || (st.code === "🇲🇼") || (st.country || "").toLowerCase().includes("malawi") ||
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

  // 1.x Logos officiels Mauritanie 🇲🇷
  const isMauritanie = (cCode === "MR") || (st.code === "🇲🇷") || (st.country || "").toLowerCase().includes("mauritani") || (st.country || "").toLowerCase().includes("mouritani") ||
    stState.includes("nouakchott") || stState.includes("nouadhibou") || stState.includes("zouerat") || stState.includes("tiris") ||
    nameLow.includes("mauritani") || nameLow.includes("mouritani") || nameLow.includes("nouakchott") || nameLow.includes("nouadhibou") || nameLow.includes("zouerate") || nameLow.includes("موريتانيا") || nameLow.includes("القرآن الكريم");
  if (isMauritanie) {
    if (nameLow.includes("coran") || nameLow.includes("quran") || nameLow.includes("قرآن") || nameLow.includes("alkran")) return "assets/logos/radio-coran-mauritanie.svg";
    if (nameLow.includes("nouadhibou") || nameLow.includes("نواذيبو")) return "assets/logos/radio-nouadhibou-mr.svg";
    if (nameLow.includes("zouerat") || nameLow.includes("zouerate") || nameLow.includes("ازويرات")) return "assets/logos/radio-zouerate-mr.svg";
    if (nameLow.includes("mauritanie") || nameLow.includes("mauritania") || nameLow.includes("موريتانيا") || nameLow.includes("radioma")) return "assets/logos/radio-mauritanie.svg";
    return "assets/logos/mauritanie-radio-badge.svg";
  }

  // 1.y Logos officiels Sierra Leone 🇸🇱
  const isSierraLeone = (cCode === "SL") || (st.code === "🇸🇱") || (st.country || "").toLowerCase().includes("sierra leone") || (st.country || "").toLowerCase().includes("serra leone") ||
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

  // 1.z Logos officiels Gambie 🇬🇲
  const isGambia = (cCode === "GM") || (st.code === "🇬🇲") || (st.country || "").toLowerCase().includes("gambia") || (st.country || "").toLowerCase().includes("gambie") ||
    stState.includes("banjul") || stState.includes("serrekunda") || stState.includes("brikama") || stState.includes("kotu") ||
    nameLow.includes("gambia") || nameLow.includes("gambie") || nameLow.includes("west coast radio") || nameLow.includes("star fm") || nameLow.includes("gam express");
  if (isGambia) {
    if (nameLow.includes("west coast") && (nameLow.includes("2") || nameLow.includes("95.3"))) return "assets/logos/west-coast-radio-2.svg";
    if (nameLow.includes("west coast")) return "assets/logos/west-coast-radio-1.svg";
    if (nameLow.includes("star")) return "assets/logos/star-fm-gambia.svg";
    if (nameLow.includes("gam express")) return "assets/logos/gam-express-gambia.png";
    return "assets/logos/gambia-radio-badge.svg";
  }
  // 1.pa Logos officiels Paris & France 🇫🇷
  const isFrance = (cCode === "FR" || st.code === "🇫🇷" || (st.country || "").toLowerCase().includes("france"));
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

  // 1.br Logos officiels Bretagne 🇫🇷
  const isBretagne = (cCode === "FR" || st.code === "🇫🇷" || (st.country || "").toLowerCase().includes("france")) && (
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

  // 1.za Logos officiels Zambie 🇿🇲
  const isZambia = (cCode === "ZM") || (st.code === "🇿🇲") || (st.country || "").toLowerCase().includes("zambia") || (st.country || "").toLowerCase().includes("zambie") ||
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

  // Fonction de filtrage des icônes de réseaux sociaux ou hébergeurs génériques (ne doivent JAMAIS servir de logo de radio)
  const isSocialOrGenericFavicon = (url) => {
    if (!url) return true;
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

  // 2. Favicon HTTPS officiel fourni par l'API Radio Browser (filtré contre les réseaux sociaux)
  if (st.favicon && st.favicon.startsWith("https://") && !isSocialOrGenericFavicon(st.favicon)) {
    return st.favicon;
  }

  // 3. Favicon haute résolution via domaine racine
  const domain = getDomainFromUrl(st.homepage);
  if (domain && !isSocialOrGenericFavicon(domain)) {
    return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=http://${domain}&size=128`;
  }

  // 4. Badges officiels régionaux de secours
  if (isCanada) {
    return "assets/logos/canada-radio-badge.svg";
  }
  if (isMichigan) {
    return "assets/logos/michigan-radio-badge.svg";
  }
  if (isTexas) {
    return "assets/logos/texas-radio-badge.svg";
  }
  if (isHawaii) {
    return "assets/logos/hawaii-radio-badge.svg";
  }
  if (isFlorida) {
    return "assets/logos/florida-radio-badge.svg";
  }
  if (isChicago) {
    return "assets/logos/chicago-radio-badge.svg";
  }
  if (isPennsylvania) {
    return "assets/logos/pennsylvania-radio-badge.svg";
  }
  if (isTennessee) {
    return "assets/logos/tennessee-radio-badge.svg";
  }
  if (isLouisiana) {
    return "assets/logos/louisiana-radio-badge.svg";
  }
  if (isGeorgia) {
    return "assets/logos/georgia-radio-badge.svg";
  }
  if (isMassachusetts) {
    return "assets/logos/massachusetts-radio-badge.svg";
  }
  if (isColorado) {
    return "assets/logos/colorado-radio-badge.svg";
  }
  if (isMinnesota) {
    return "assets/logos/minnesota-radio-badge.svg";
  }
  if (isNevada) {
    return "assets/logos/nevada-radio-badge.svg";
  }
  if (isDC) {
    return "assets/logos/dc-radio-badge.svg";
  }
  if (isOhio) {
    return "assets/logos/ohio-radio-badge.svg";
  }
  if (isPortugal) {
    return "assets/logos/portugal-radio-badge.svg";
  }
  if (isPaysBas) {
    return "assets/logos/pays-bas-radio-badge.svg";
  }
  if (isSuisse) {
    return "assets/logos/suisse-radio-badge.svg";
  }
  if (isIrlande) {
    return "assets/logos/irlande-radio-badge.svg";
  }
  if (isPologne) {
    return "assets/logos/pologne-radio-badge.svg";
  }
  if (isAutriche) {
    return "assets/logos/autriche-radio-badge.svg";
  }
  if (isUK) {
    return "assets/logos/uk-radio-badge.svg";
  }
  if (isItalie) {
    return "assets/logos/italie-radio-badge.svg";
  }
  if (isEspagne) {
    return "assets/logos/espagne-radio-badge.svg";
  }
  if (isAllemagne) {
    return "assets/logos/allemagne-radio-badge.svg";
  }
  if (isVietnam) {
    return "assets/logos/vietnam-radio-badge.svg";
  }
  if (isChine) {
    return "assets/logos/china-radio-badge.svg";
  }
  if (isIndia) {
    return "assets/logos/india-radio-badge.svg";
  }
  if (isNigeria) {
    return "assets/logos/nigeria-radio-badge.svg";
  }
  if (isCameroon) {
    return "assets/logos/cameroon-radio-badge.svg";
  }
  if (isSenegal) {
    return "assets/logos/senegal-radio-badge.svg";
  }
  if (isBenin) {
    return "assets/logos/benin-radio-badge.svg";
  }
  if (isCoteIvoire) {
    return "assets/logos/cote-divoire-radio-badge.svg";
  }
  if (isGhana) {
    return "assets/logos/ghana-radio-badge.svg";
  }
  if (isMali) {
    return "assets/logos/mali-radio-badge.svg";
  }
  if (isNiger) {
    return "assets/logos/niger-radio-badge.svg";
  }
  if (isBurkina) {
    return "assets/logos/burkina-faso-radio-badge.svg";
  }
  if (isGuinee) {
    return "assets/logos/guinee-radio-badge.svg";
  }
  if (isGuineeBissau) {
    return "assets/logos/guinee-bissau-radio-badge.svg";
  }
  if (isGuineeEquatoriale) {
    return "assets/logos/guinee-equatoriale-badge.svg";
  }
  if (isMaroc) {
    return "assets/logos/maroc-radio-badge.svg";
  }
  if (isTunisie) {
    return "assets/logos/tunisie-radio-badge.svg";
  }
  if (isAlgerie) {
    return "assets/logos/algerie-radio-badge.svg";
  }
  if (isSouthAfrica) {
    return "assets/logos/south-africa-radio-badge.svg";
  }
  if (isMalawi) {
    return "assets/logos/malawi-radio-badge.svg";
  }
  if (isMauritanie) {
    return "assets/logos/mauritanie-radio-badge.svg";
  }
  if (isSierraLeone) {
    return "assets/logos/sierra-leone-radio-badge.svg";
  }

  return "";
}

// Moteur de recherche mondial Radio Browser API en temps réel (45 000+ stations)
async function searchRadioBrowserAPI(query = "", country = "", limit = 25) {
  try {
    const servers = [
      "https://de1.api.radio-browser.info",
      "https://all.api.radio-browser.info"
    ];
    const base = servers[0];
    const qRaw = (query || "").trim();
    const qLower = qRaw.toLowerCase().replace(/['"`]/g, "");
    const qClean = qRaw.replace(',', '.');
    const loc = GLOBAL_LOCATION_SYNONYMS[qLower];
    const isTagQuery = ["jazz", "chill", "chillout", "sport", "sports", "news", "rock", "pop", "classical", "culture", "dance"].includes(qLower);

    async function fetchFromEndpoint(url) {
      try {
        const res = await fetch(url, { headers: { "User-Agent": "Radiora/1.0" } });
        if (res.ok) return await res.json();
      } catch (e) {
        // En cas d'indisponibilité du serveur primaire, bascule sur le miroir secondaire
        const fallbackUrl = url.replace(servers[0], servers[1]);
        try {
          const res2 = await fetch(fallbackUrl, { headers: { "User-Agent": "Radiora/1.0" } });
          if (res2.ok) return await res2.json();
        } catch (e2) {}
      }
      return [];
    }

    let allFetched = [];

    // 1. Si la recherche correspond à un Pays reconnu (ex: Vietname, Korré du Sude, Allemagne, Espagne, Sénégal...)
    if (loc && loc.type === "country" && loc.code) {
      if (loc.code === "NE") {
        // Traitement spécifique Niger 🇳🇪 pour éviter toute confusion avec le Nigéria (NG)
        const countryUrl = `${base}/json/stations/bycountrycodeexact/NE`;
        const countryTheUrl = `${base}/json/stations/bycountryexact/The%20Niger`;
        const [resCountry, resThe] = await Promise.all([fetchFromEndpoint(countryUrl), fetchFromEndpoint(countryTheUrl)]);
        allFetched = [...(resCountry || []), ...(resThe || [])];
      } else {
        const countryUrl = `${base}/json/stations/search?limit=${limit}&countrycode=${loc.code}&hidebroken=true&order=votes&reverse=true`;
        const nameUrl = `${base}/json/stations/search?limit=${limit}&name=${encodeURIComponent(loc.en)}&hidebroken=true&order=votes&reverse=true`;
        const [resCountry, resName] = await Promise.all([fetchFromEndpoint(countryUrl), fetchFromEndpoint(nameUrl)]);
        allFetched = [...(resCountry || []), ...(resName || [])];
      }
    }
    // 2. Si la recherche correspond à un État/Région (ex: Californie, Iowa, Michigan, Goergie, Québec...)
    else if (loc && loc.type === "state" && loc.state) {
      const stateUrl = `${base}/json/stations/search?limit=${limit}&state=${encodeURIComponent(loc.state)}&countrycode=${loc.code || 'US'}&hidebroken=true&order=votes&reverse=true`;
      const nameUrl = `${base}/json/stations/search?limit=${limit}&name=${encodeURIComponent(loc.state)}&countrycode=${loc.code || 'US'}&hidebroken=true&order=votes&reverse=true`;
      const [resState, resName] = await Promise.all([fetchFromEndpoint(stateUrl), fetchFromEndpoint(nameUrl)]);
      allFetched = [...(resState || []), ...(resName || [])];
    }
    // 3. Si la recherche correspond à un Continent complet (ex: Afrique, Europe, Azie...)
    else if (loc && loc.type === "continent" && loc.topCodes) {
      const promises = loc.topCodes.slice(0, 5).map(cCode => 
        fetchFromEndpoint(`${base}/json/stations/search?limit=6&countrycode=${cCode}&hidebroken=true&order=votes&reverse=true`)
      );
      const resGroup = await Promise.all(promises);
      allFetched = resGroup.flat();
    }
    // 4. Recherche standard par mot-clé, tag ou pays sélectionné
    else {
      let mainUrl = `${base}/json/stations/search?limit=${limit}&hidebroken=true&order=votes&reverse=true`;
      if (isTagQuery) {
        mainUrl += `&tag=${encodeURIComponent(qLower)}`;
      } else if (qClean !== "") {
        mainUrl += `&name=${encodeURIComponent(qClean)}`;
      }
      if (country && country !== "all") {
        mainUrl += `&country=${encodeURIComponent(country.trim())}`;
      }
      allFetched = await fetchFromEndpoint(mainUrl);

      // Si peu de résultats par nom, tenter également par État/Région
      if ((!allFetched || allFetched.length < 5) && !isTagQuery && qClean.length >= 3) {
        const altStateUrl = `${base}/json/stations/search?limit=${limit}&state=${encodeURIComponent(qClean)}&hidebroken=true&order=votes&reverse=true`;
        const altData = await fetchFromEndpoint(altStateUrl);
        if (altData && altData.length > 0) {
          allFetched = [...(allFetched || []), ...altData];
        }
      }
    }

    if (!allFetched || !Array.isArray(allFetched)) return [];

    // Dédoublonnage par stationuuid
    const seenUuids = new Set();
    let uniqueData = [];
    allFetched.forEach(st => {
      if (!seenUuids.has(st.stationuuid)) {
        seenUuids.add(st.stationuuid);
        uniqueData.push(st);
      }
    });

    // Filtre spécifique Niger 🇳🇪 pour écarter le Nigéria et les radios pirates étrangères mal indexées
    if (loc && loc.code === "NE") {
      uniqueData = uniqueData.filter(st => {
        const c = (st.countrycode || "").toUpperCase();
        const country = (st.country || "").toLowerCase();
        const name = (st.name || "").toLowerCase();
        if (c === "NG" || country.includes("nigeria") || name.includes("nigeria")) return false;
        if (name.includes("leipzig") || name.includes("muziekknallers")) return false;
        return c === "NE" || country.includes("the niger") || country === "niger";
      });
    }

    // Filtre spécifique Guinée (Conakry) 🇬🇳 pour écarter Bissau, Guinée équatoriale et Papouasie
    if (loc && loc.code === "GN") {
      uniqueData = uniqueData.filter(st => {
        const c = (st.countrycode || "").toUpperCase();
        const country = (st.country || "").toLowerCase();
        const name = (st.name || "").toLowerCase();
        if (c === "GW" || country.includes("bissau") || name.includes("bissau")) return false;
        if (c === "GQ" || country.includes("equat") || country.includes("équat") || name.includes("malabo")) return false;
        if (c === "PG" || country.includes("papua")) return false;
        return c === "GN" || country === "guinea" || country === "guinée" || name.includes("conakry") || name.includes("guinée live");
      });
    }

    // Filtre spécifique Guinée-Bissau 🇬🇼
    if (loc && loc.code === "GW") {
      uniqueData = uniqueData.filter(st => {
        const c = (st.countrycode || "").toUpperCase();
        const country = (st.country || "").toLowerCase();
        const name = (st.name || "").toLowerCase();
        if (c === "GN" || c === "GQ" || c === "PG") return false;
        return c === "GW" || country.includes("bissau") || name.includes("bissau") || name.includes("voz da guiné");
      });
    }

    // Filtre spécifique Guinée équatoriale 🇬🇶
    if (loc && loc.code === "GQ") {
      uniqueData = uniqueData.filter(st => {
        const c = (st.countrycode || "").toUpperCase();
        const country = (st.country || "").toLowerCase();
        return c === "GQ" || country.includes("equat") || country.includes("équat") || country.includes("ecuatorial");
      });
    }

    // Filtre spécifique Algérie 🇩🇿 pour écarter les radios étrangères mal indexées
    if (loc && loc.code === "DZ") {
      uniqueData = uniqueData.filter(st => {
        const name = (st.name || "").toLowerCase();
        if (name.includes("chemnitz") || name.includes("k-sun66") || name.includes("svitle") || name.includes("sleep") || name.includes("ygg") || name.includes("christmas kids") || name.includes("frekans avrupa")) return false;
        return true;
      });
    }

    // Filtrer les flux HTTP non sécurisés si l'application s'exécute en HTTPS
    const isHttpsSite = typeof window !== "undefined" && window.location && window.location.protocol === "https:";
    if (isHttpsSite) {
      uniqueData = uniqueData.filter(st => {
        const u = (st.url_resolved || st.url || "").trim();
        return u.startsWith("https://");
      });
    }

    return uniqueData.map(st => {
      const freqMatch = st.name.match(/\d+([.,]\d+)?/);
      const freq = freqMatch ? freqMatch[0].replace(',', '.') : "";
      const isAM = st.name.toLowerCase().includes("am") || (st.tags && st.tags.toLowerCase().includes("am"));
      const freqNum = freq ? parseFloat(freq) : null;
      const isFM = (freqNum !== null && freqNum >= 87 && freqNum <= 108) || st.name.toLowerCase().includes(" fm") || st.name.toLowerCase().endsWith("fm");
      const flagEmoji = getCountryFlagEmoji(st.countrycode);
      const logoUrl = resolveRegionalStationLogo(st);

      const assignedContinent = (loc && loc.continent) 
        ? loc.continent 
        : getContinentFromCountryCode(st.countrycode);

      const countryDisplay = (loc && loc.type === "country") 
        ? (loc.en || loc.fr) 
        : (st.country || "Global");

      const stateDisplay = st.state ? st.state.trim() : (loc && loc.state ? loc.state : "");

      return {
        id: "rb_" + st.stationuuid,
        name: st.name.trim(),
        country: countryDisplay,
        state: stateDisplay,
        city: stateDisplay ? `${stateDisplay}, ${countryDisplay}` : countryDisplay,
        code: flagEmoji,
        continent: assignedContinent,
        category: isTagQuery ? qLower : "news",
        frequency: freq,
        band: isAM ? "AM" : (isFM ? "FM" : "WEB"),
        language: st.language || "International",
        genre: st.tags ? st.tags.split(",").slice(0, 3).join(", ") : "Radio Live",
        streamUrl: st.url_resolved || st.url,
        fallbackUrl: st.url,
        logo: logoUrl,
        homepage: st.homepage || "",
        featured: false
      };
    });
  } catch (err) {
    console.warn("API Search fallback", err);
    return [];
  }
}
