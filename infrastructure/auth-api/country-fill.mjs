// A tight database, the country fill (owner 2026-12-13: "make a tight dbase"). 5,523 directory rows had no country and
// no regions, so nothing could tell where they are, and the hold on Germany, Austria, Switzerland and Liechtenstein
// could only see them by their town's name. Most of them carry their own street address. This reads the country from
// the end of that address, only where the address says it plainly:
//   1. the last part is a country's name ("..., USA", "..., Italia");
//   2. a US state and a ZIP that belongs to it ("Springfield, IL 62701"), a Canadian province and its postal code, an
//      Australian state and its postcode, a full UK postcode, an Irish Eircode or Dublin district, a Brazilian CEP;
//   3. a postcode and a known city in that country's own postcode format ("75011 Paris", "40121 Bologna BO",
//      "1012 AB Amsterdam", "00-950 Warszawa");
//   4. an address written in Korean or Japanese script, or starting with a Japanese or Taiwanese city.
// Never from the town alone (Paris, Texas), the website's ending, a map position or a guess. The fill writes only
// `country`, `countrySource: "address"` and `countryCheckedAt`, only on a row that still has neither a country nor
// regions, and only when the owner taps Fill on Admin.

export const COUNTRY_SOURCE = "address";
export const FILL_CONCURRENCY = 16;

// A country's name as an address ends with it (English and the country's own), to its ISO code. Names that are also a
// US state or a place elsewhere (Georgia, Jersey) are left out.
const NAMES = {
  US: ["united states", "united states of america", "usa", "u.s.a.", "us", "u.s."], CA: ["canada"], MX: ["mexico", "méxico"], BR: ["brazil", "brasil"], AR: ["argentina"], CL: ["chile"], CO: ["colombia"],
  PE: ["peru", "perú"], UY: ["uruguay"], GB: ["united kingdom", "uk", "u.k.", "england", "scotland", "wales", "northern ireland", "great britain"], IE: ["ireland", "éire"], FR: ["france"],
  DE: ["germany", "deutschland"], AT: ["austria", "österreich"], CH: ["switzerland", "schweiz", "suisse", "svizzera"], LI: ["liechtenstein"], IT: ["italy", "italia"], ES: ["spain", "españa"],
  PT: ["portugal"], NL: ["netherlands", "the netherlands", "nederland"], BE: ["belgium", "belgië", "belgique", "belgien"], LU: ["luxembourg"], DK: ["denmark", "danmark"], NO: ["norway", "norge"],
  SE: ["sweden", "sverige"], FI: ["finland", "suomi"], IS: ["iceland", "ísland"], PL: ["poland", "polska"], CZ: ["czech republic", "czechia", "česko", "česká republika"], SK: ["slovakia", "slovensko"],
  HU: ["hungary", "magyarország"], SI: ["slovenia", "slovenija"], HR: ["croatia", "hrvatska"], RS: ["serbia", "srbija"], RO: ["romania", "românia"], BG: ["bulgaria"], GR: ["greece", "ελλάδα"],
  EE: ["estonia", "eesti"], LV: ["latvia", "latvija"], LT: ["lithuania", "lietuva"], UA: ["ukraine"], TR: ["turkey", "türkiye"], IL: ["israel"], ZA: ["south africa"], NG: ["nigeria"], KE: ["kenya"],
  JP: ["japan"], KR: ["south korea", "korea"], CN: ["china"], TW: ["taiwan"], HK: ["hong kong"], SG: ["singapore"], TH: ["thailand"], ID: ["indonesia"], PH: ["philippines"], VN: ["vietnam", "viet nam"],
  IN: ["india"], AU: ["australia"], NZ: ["new zealand", "aotearoa"]
};
export const COUNTRY_NAMES = new Map(Object.entries(NAMES).flatMap(([code, names]) => names.map(name => [name, code])));
// Each US state to the first digits its ZIP codes start with, so "DE 10115" (a Berlin postcode behind Germany's code)
// is not read as Delaware.
const ZIP_START = { CT: "0", MA: "0", ME: "0", NH: "0", NJ: "0", PR: "0", RI: "0", VT: "0", NY: "01", PA: "1", DE: "19", DC: "2", MD: "2", NC: "2", SC: "2", VA: "2", WV: "2",
  AL: "3", FL: "3", GA: "3", MS: "3", TN: "3", IN: "4", KY: "4", MI: "4", OH: "4", IA: "5", MN: "5", MT: "5", ND: "5", SD: "5", WI: "5", IL: "6", KS: "6", MO: "6", NE: "6",
  AR: "7", LA: "7", OK: "7", TX: "7", AZ: "8", CO: "8", ID: "8", NM: "8", NV: "8", UT: "8", WY: "8", AK: "9", CA: "9", HI: "9", OR: "9", WA: "9" };
export const US_STATES = new Set(Object.keys(ZIP_START));
const STATE_NAMES = new Map(("alabama AL|alaska AK|arizona AZ|arkansas AR|california CA|colorado CO|connecticut CT|delaware DE|district of columbia DC|florida FL|georgia GA|hawaii HI|idaho ID|illinois IL|indiana IN|iowa IA|kansas KS|kentucky KY|louisiana LA|maine ME|maryland MD|massachusetts MA|michigan MI|minnesota MN|mississippi MS|missouri MO|montana MT|nebraska NE|nevada NV|new hampshire NH|new jersey NJ|new mexico NM|new york NY|north carolina NC|north dakota ND|ohio OH|oklahoma OK|oregon OR|pennsylvania PA|rhode island RI|south carolina SC|south dakota SD|tennessee TN|texas TX|utah UT|vermont VT|virginia VA|washington WA|west virginia WV|wisconsin WI|wyoming WY")
  .split("|").map(pair => { const at = pair.lastIndexOf(" "); return [pair.slice(0, at), pair.slice(at + 1)]; }));
const zipFits = (state, zip) => state === "DE" ? zip.startsWith("19") : !!ZIP_START[state] && ZIP_START[state].includes(zip[0]);
// Each province to the first letters of its postal codes, and each Australian state to its postcodes' first digits.
const CA_POSTAL = { NL: "A", NS: "B", PE: "C", NB: "E", QC: "GHJ", ON: "KLMNP", MB: "R", SK: "S", AB: "T", BC: "V", NT: "X", NU: "X", YT: "Y" };
const AU_POSTCODE = { NSW: "12", ACT: "02", VIC: "38", QLD: "49", SA: "5", WA: "6", TAS: "7", NT: "0" };
// Each country's postcode as it stands before the city, and its larger cities as their addresses write them.
const POSTCODE = { FR: /^\d{5}$/, DE: /^\d{5}$/, IT: /^\d{5}$/, ES: /^\d{5}$/, FI: /^\d{5}$/, AT: /^\d{4}$/, CH: /^\d{4}$/, BE: /^\d{4}$/, NO: /^\d{4}$/, DK: /^\d{4}$/, NL: /^\d{4}\s?[A-Z]{2}$/, PL: /^\d{2}-\d{3}$/, PT: /^\d{4}-\d{3}$/, SE: /^\d{3}\s?\d{2}$/, CZ: /^\d{3}\s?\d{2}$/, IS: /^\d{3}$/, RO: /^\d{6}$/ };
const CITIES = {
  FR: ["paris", "lyon", "marseille", "toulouse", "nantes", "bordeaux", "lille", "nice", "strasbourg", "montpellier", "rennes", "grenoble", "dijon", "angers", "reims", "le havre", "rouen", "brest", "tours", "nancy", "metz", "clermont-ferrand", "saint-étienne", "toulon", "caen", "limoges", "amiens", "perpignan", "besançon", "orléans", "mulhouse", "avignon", "poitiers", "la rochelle", "pau", "bayonne", "biarritz",
    "montreuil", "saint-ouen", "les lilas", "villeurbanne", "roubaix", "tourcoing", "rezé", "cenon", "talence", "mérignac", "villeneuve-d'ascq"],
  DE: ["berlin", "hamburg", "münchen", "köln", "frankfurt am main", "frankfurt", "stuttgart", "düsseldorf", "leipzig", "dortmund", "essen", "bremen", "dresden", "hannover", "nürnberg", "duisburg", "bochum", "wuppertal", "bielefeld", "bonn", "münster", "mannheim", "karlsruhe", "augsburg", "wiesbaden", "mönchengladbach", "gelsenkirchen", "aachen", "braunschweig", "kiel", "chemnitz", "halle", "halle (saale)", "magdeburg", "freiburg", "freiburg im breisgau", "krefeld", "mainz", "lübeck", "erfurt", "oberhausen", "rostock", "kassel", "hagen", "potsdam", "saarbrücken", "hamm", "ludwigshafen", "oldenburg", "osnabrück", "leverkusen", "heidelberg", "darmstadt", "regensburg", "würzburg", "ingolstadt", "ulm", "heilbronn", "offenbach am main", "göttingen", "jena", "trier", "konstanz", "weimar"],
  IT: ["roma", "milano", "napoli", "torino", "palermo", "genova", "bologna", "firenze", "bari", "catania", "venezia", "verona", "messina", "padova", "trieste", "brescia", "parma", "taranto", "prato", "modena", "reggio emilia", "reggio calabria", "perugia", "livorno", "ravenna", "cagliari", "foggia", "rimini", "salerno", "ferrara", "sassari", "latina", "bergamo", "pescara", "trento", "vicenza", "bolzano", "lecce", "pisa", "siena", "udine", "ancona", "como", "treviso"],
  ES: ["madrid", "barcelona", "valencia", "valència", "sevilla", "zaragoza", "málaga", "murcia", "palma", "palma de mallorca", "las palmas de gran canaria", "bilbao", "alicante", "córdoba", "valladolid", "vigo", "gijón", "a coruña", "granada", "vitoria-gasteiz", "oviedo", "pamplona", "san sebastián", "donostia", "santander", "salamanca", "cádiz", "girona", "tarragona", "ibiza", "eivissa", "l'hospitalet de llobregat"],
  FI: ["helsinki", "espoo", "tampere", "vantaa", "oulu", "turku", "jyväskylä", "lahti", "kuopio"],
  AT: ["wien", "graz", "linz", "salzburg", "innsbruck", "klagenfurt", "villach", "wels", "st. pölten", "dornbirn", "bregenz"],
  CH: ["zürich", "genève", "basel", "lausanne", "bern", "winterthur", "luzern", "st. gallen", "lugano", "biel", "biel/bienne", "thun", "fribourg", "neuchâtel", "sion", "chur"],
  BE: ["bruxelles", "brussel", "brussels", "antwerpen", "antwerp", "anvers", "borgerhout", "gent", "ghent", "gand", "charleroi", "liège", "brugge", "bruges", "namur", "leuven", "louvain", "mons", "mechelen", "aalst", "hasselt", "kortrijk", "ostende", "oostende"],
  NO: ["oslo", "bergen", "trondheim", "stavanger", "drammen", "kristiansand", "tromsø"],
  DK: ["københavn", "copenhagen", "københavn k", "københavn n", "københavn v", "københavn ø", "københavn s", "aarhus", "aarhus c", "odense", "odense c", "aalborg", "frederiksberg", "esbjerg"],
  NL: ["amsterdam", "rotterdam", "den haag", "'s-gravenhage", "utrecht", "eindhoven", "groningen", "tilburg", "almere", "breda", "nijmegen", "arnhem", "haarlem", "enschede", "maastricht", "leiden", "zwolle", "delft"],
  PL: ["warszawa", "kraków", "łódź", "wrocław", "poznań", "gdańsk", "szczecin", "bydgoszcz", "lublin", "katowice", "gdynia", "białystok", "toruń"],
  PT: ["lisboa", "porto", "braga", "coimbra", "faro", "funchal", "aveiro", "setúbal", "amadora"],
  SE: ["stockholm", "göteborg", "malmö", "uppsala", "västerås", "örebro", "linköping", "helsingborg", "lund", "umeå"],
  CZ: ["praha", "brno", "ostrava", "plzeň", "olomouc", "liberec", "praha 1", "praha 2", "praha 3", "praha 4", "praha 5", "praha 6", "praha 7", "praha 8", "praha 9", "praha 10"],
  IS: ["reykjavík", "reykjavik", "kópavogur", "hafnarfjörður", "akureyri"],
  RO: ["bucurești", "bucuresti", "bucharest", "cluj-napoca", "timișoara", "iași"]
};
export const CITY_COUNTRY = new Map(Object.entries(CITIES).flatMap(([code, cities]) => cities.map(city => [city, code])));

const clean = value => String(value || "").normalize("NFC").trim().replace(/\s+/g, " ").replace(/[.;:]+$/, "");
// An Irish Eircode (a routing key and four letters or digits, "D02 X285") or a Dublin postal district ("Dublin 8").
const EIRCODE = /^(?:[\p{L}' .-]+\s)?(?:[AC-FHKNPRTV-Y]\d{2}|D6W)\s?[0-9AC-FHKNPRTV-Y]{4}$/u;
// Scripts and city starts that only one country writes its addresses in.
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/, KANA = /[\u3040-\u30FF]/;
const JAPAN_START = /^(?:東京都|北海道|(?:大阪|京都)府|(?:大阪|京都|名古屋|横浜|神戸|福岡|札幌|仙台|広島)市|[\u4E00-\u9FFF]{2,3}県)/;
const TAIWAN_START = /^(?:[臺台](?:北|中|南)市|新北市|高雄市|桃園市)/;
// The country an address names at its end, and how it says so; null when it doesn't say plainly.
export function countryFromAddress(address) {
  const whole = clean(address);
  const parts = whole.split(",").map(clean).filter(Boolean);
  if (!parts.length) return null;
  const last = parts[parts.length - 1];
  const named = COUNTRY_NAMES.get(last.toLowerCase());
  if (named) return { country: named, why: "country name" };
  let match = /(?:^|\s)([A-Z]{2})\s+(\d{5})(?:-\d{4})?$/.exec(last);
  if (match && zipFits(match[1], match[2])) return { country: "US", why: "state and ZIP" };
  match = /^([a-z ]+?)\s+(\d{5})(?:-\d{4})?$/i.exec(last);
  if (match && zipFits(STATE_NAMES.get(match[1].toLowerCase()), match[2])) return { country: "US", why: "state and ZIP" };
  match = /^([A-Z]{2})\s+([A-Z])\d[A-Z]\s?\d[A-Z]\d$/i.exec(last);
  if (match && (CA_POSTAL[match[1].toUpperCase()] || "").includes(match[2].toUpperCase())) return { country: "CA", why: "province and postal code" };
  match = /^([A-Z]{2,3})\s+(\d)\d{3}$/.exec(last);
  if (match && (AU_POSTCODE[match[1]] || "").includes(match[2])) return { country: "AU", why: "state and postcode" };
  if (/(?:^|\s)[A-Z]{1,2}\d[A-Z\d]?\s+\d[A-Z]{2}$/.test(last)) return { country: "GB", why: "UK postcode" };
  if (EIRCODE.test(last) || /^Dublin \d{1,2}W?$/i.test(last)) return { country: "IE", why: "Irish postcode" };
  if (/\bCEP\s*\d{5}-?\d{3}\b/.test(whole) || /^\d{5}-\d{3}$/.test(last)) return { country: "BR", why: "Brazilian CEP" };
  // A postcode and a city, in that country's own postcode format (a trailing Italian province code, "Cedex" or a note in
  // brackets aside).
  const tail = /^\d/.test(last) ? last.replace(/\s+cedex(?:\s+\d+)?$/i, "").replace(/\s+\(?[A-Z]{2}\)?$/, "").replace(/\s*\([^()]*\)$/, "") : last;
  match = /^(\d{2}-\d{3}|\d{4}-\d{3}|\d{4}\s?[A-Z]{2}|\d{3}\s\d{2}|\d{3,6})\s+(.+)$/.exec(tail);
  if (match) {
    const country = CITY_COUNTRY.get(match[2].toLowerCase());
    if (country && POSTCODE[country].test(match[1])) return { country, why: "postcode and city" };
  }
  if (HANGUL.test(whole)) return { country: "KR", why: "local script" };
  if (KANA.test(whole) || JAPAN_START.test(whole)) return { country: "JP", why: "local script" };
  if (TAIWAN_START.test(whole)) return { country: "TW", why: "local script" };
  return null;
}

const text = (item, name) => { const value = item?.[name]; return typeof value === "string" ? value : String(value?.S ?? ""); };
// A row the fill may touch: an asset (not meta, not rejected, the same rows the daily count reads) with neither a
// country nor regions.
export const needsCountry = item => {
  const key = text(item, "venueKey");
  return !!key && !key.startsWith("meta-") && text(item, "status") !== "rejected" && text(item, "outletStatus") !== "rejected" && !text(item, "country").trim() && !text(item, "regions").trim();
};
// What the fill would write: one entry a row whose address says its country plainly, and the counts by country and by
// rule. Keys stay in the server; the page sees only the counts.
export function planCountryFill(items) {
  const fills = [], byCountry = {}, byWhy = {};
  let without = 0;
  for (const item of items || []) {
    if (!needsCountry(item)) continue;
    without += 1;
    const found = countryFromAddress(text(item, "address"));
    if (!found) continue;
    fills.push({ key: text(item, "venueKey"), country: found.country });
    byCountry[found.country] = (byCountry[found.country] || 0) + 1;
    byWhy[found.why] = (byWhy[found.why] || 0) + 1;
  }
  return { without, fillable: fills.length, byCountry, byWhy, fills };
}

// The fill: one read of the directory (key, address, country, regions, status, outlet status), then one guarded write a
// row, 16 at a time, until done or out of time. A row that gained a country or regions meanwhile is left as it is. Run
// again, it goes on where it stopped.
export function createCountryFill({ db, commands, tables, clock = Date.now, concurrency = FILL_CONCURRENCY }) {
  const { ScanCommand, UpdateItemCommand } = commands;
  async function rows(deadline) {
    const names = { "#k": "venueKey", "#a": "address", "#c": "country", "#r": "regions", "#s": "status", "#o": "outletStatus" };
    const part = async segment => {
      const items = [];
      let start;
      do {
        if (clock() > deadline) { const error = new Error("The fill ran out of time."); error.name = "FillTimeout"; throw error; }
        const page = await db.send(new ScanCommand({ TableName: tables.directory, Segment: segment, TotalSegments: 4, ProjectionExpression: Object.keys(names).join(", "), ExpressionAttributeNames: names, ...(start ? { ExclusiveStartKey: start } : {}) }));
        items.push(...(page.Items || []));
        start = page.LastEvaluatedKey;
      } while (start);
      return items;
    };
    return (await Promise.all([0, 1, 2, 3].map(part))).flat();
  }
  return {
    async plan({ deadline = clock() + 20000 } = {}) {
      const { fills, ...counts } = planCountryFill(await rows(deadline));
      return counts;
    },
    async fill({ deadline = clock() + 20000 } = {}) {
      const plan = planCountryFill(await rows(deadline));
      const at = new Date(clock()).toISOString();
      let filled = 0, changed = 0, failed = 0, next = 0;
      const worker = async () => {
        while (next < plan.fills.length && clock() < deadline) {
          const { key, country } = plan.fills[next++];
          try {
            await db.send(new UpdateItemCommand({ TableName: tables.directory, Key: { venueKey: { S: key } },
              UpdateExpression: "SET #c = :c, countrySource = :s, countryCheckedAt = :at",
              ConditionExpression: "attribute_exists(venueKey) AND attribute_not_exists(#c) AND (attribute_not_exists(#r) OR #r = :empty)",
              ExpressionAttributeNames: { "#c": "country", "#r": "regions" },
              ExpressionAttributeValues: { ":c": { S: country }, ":s": { S: COUNTRY_SOURCE }, ":at": { S: at }, ":empty": { S: "" } } }));
            filled += 1;
          } catch (error) { if (error?.name === "ConditionalCheckFailedException") changed += 1; else failed += 1; }
        }
      };
      await Promise.all(Array.from({ length: concurrency }, worker));
      return { without: plan.without, fillable: plan.fillable, filled, changed, failed, left: Math.max(0, plan.fillable - filled - changed - failed), byCountry: plan.byCountry };
    }
  };
}
