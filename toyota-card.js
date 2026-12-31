// toyota-card.js - a Home Assistant dashboard card for a Toyota, using the
// Toyota Connected Services integration (pytoyoda/ha_toyota or widewing/ha-toyota-na, installed from HACS).
// Shows: last update, parked distance from home, photo, doors/boot(trunk)/bonnet(hood)/windows/warnings,
// range + odometer, a fuel gauge, mpg / electric / hybrid scores, last/next service, and a
// top-down car with each door and window state (or tire pressures + windows on North American vehicles without door sensors).
// Choose metric or imperial display units.
// Usage:  type: custom:toyota-card
//         prefix: <your car's entity prefix or model suffix>   (optional - the first Toyota found is used)
//         units: metric | imperial   (optional; defaults to imperial for backwards compatibility)
//         image: <URL or local path to a car photo>   (optional; falls back to integration entity_picture)
//         drive_side: left | right   (optional; from your Home Assistant country, else right for ha_toyota and left for ha-toyota-na)
//         language: en | de | es | et | fr | sv   (optional; defaults to your Home Assistant language, English if there's no translation yet)
//         theme: auto | dark | light   (optional; auto = dark when Home Assistant is in dark mode, light otherwise; --car-card-bg still overrides the background)
//         ev: true | false   (optional; electric-car layout, on by default when the car reports a battery level but no fuel level)

const VERSION = "1.6.3";
const KM_MI = 0.621371, L100_MPG = 282.481;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = v => (v === undefined || v === null || v === "" || isNaN(+v)) ? null : +v;
const formatNumber = (value, locale, dp = 0) => value === null ? "–" : value.toLocaleString(locale, { maximumFractionDigits: dp, minimumFractionDigits: dp });
// tire pressure in psi: Home Assistant can show the sensors in another unit (kPa on metric systems)
const PSI = { psi: 1, kpa: .1450377, bar: 14.50377, hpa: .01450377, mbar: .01450377, pa: .0001450377 };
const toPsi = (v, unit) => v === null ? null : v * (PSI[String(unit || "psi").toLowerCase()] || 1);
// "14 days, 21:42:28" or "5:12:00" -> hours
const durationHours = d => { const m = /^(?:(\d+) days?, )?(\d+):(\d+):(\d+)/.exec(d || ""); return m ? (+m[1] || 0) * 24 + +m[2] + m[3] / 60 + m[4] / 3600 : null; };
const since = (iso, L = LANG.en) => {
  const n = num(iso), t = n !== null && n > 1e9 ? n * (n < 1e11 ? 1000 : 1) : Date.parse(iso);
  if (isNaN(t)) return "–";
  const m = Math.round((Date.now() - t) / 60000);
  return m < 60 ? L.min(Math.max(m, 0)) : m < 2880 ? L.hours(Math.round(m / 60)) : L.days(Math.round(m / 1440));
};
// The card's words. To add a language, copy the "en" block, give it the two-letter code Home Assistant uses
// (hass.locale.language, e.g. "nl") and translate the text. Anything left out falls back to English.
const LANG = {
  en: {
    min: n => `${n} min`, hours: n => `${n} hours`, days: n => `${n} days`,
    driving: "driving", parked: "parked", parkedHome: "parked · home", parkedAt: d => `parked · ${d}`,
    noCar: "No Toyota car found (pytoyoda/ha_toyota or widewing/ha-toyota-na integration).",
    naOnly: "ha-toyota-na is installed, but it hasn't created any odometer or fuel sensors for your car, so there's nothing to show yet. 2026 and newer models (Toyota's new 24MM platform, e.g. the 2026 RAV4) need a newer ha-toyota-na: see the card's README on GitHub.",
    hybridBattery: "hybrid battery", electricRange: "electric range", withAC: "with A/C", charging: "Charging", remaining: "remaining", pctBattery: n => `${n} percent battery`,
    currentSpeed: "current speed", remoteStart: "remote start", on: "on", off: "off", warningsOn: "on", tiresUpdated: "tires updated", tripA: "trip A", tripB: "trip B",
    avgSpeedWeek: "average speed this week", recentTrips: "recent trips", climate: "climate", cabinTemp: "cabin temperature", seatHeating: "seat heating",
    wheelHeater: "steering wheel heater", hazards: "hazard lights", tripHistory: "trip history", noTrips: "No trips yet", available: "available",
    win: "win", open: "open", closed: "closed", shut: "shut", Open: "Open", Closed: "Closed", Shut: "Shut", window: "window",
    driver: "driver", passenger: "passenger", rearLeft: "rear left", rearRight: "rear right", locked: "locked", unlocked: "unlocked",
    average: u => `average ${u}`, electricDriving: "electric driving", hybridScore: "hybrid score", drivingScore: "driving score", lastTripScore: "last trip score",
    nextService: "next service", inDist: d => `in ${d}`, lastService: "last service", ago: d => `${d} ago`,
    doors: "doors", boot: "boot", trunk: "trunk", bonnet: "bonnet", hood: "hood", windows: "windows", moonroof: "moonroof", warnings: "warnings", none: "none",
    range: "estimated range", odometer: "odometer", information: "information", askUpdate: "Ask the car for an update", openMaps: "Open in Google Maps",
    // electric cars (ev mode)
    chargingTitle: "charging", nextCharge: "next charge", fullAt: "full at", until: t => `until ${t}`, today: "today", thisMonth: "this month",
    duration: (h, m) => h ? `${h} h ${m} min` : `${m} min`,
    chargeState: { none: "not charging", plugged: "plugged in", charging: "charging", charge_complete: "fully charged" },
  },
  et: {   // Estonian
    min: n => `${n} min tagasi`, hours: n => `${n} h tagasi`, days: n => `${n} päeva tagasi`,
    driving: "sõidab", parked: "pargitud", parkedHome: "pargitud · kodus", parkedAt: d => `pargitud · ${d}`,
    noCar: "Toyota autot ei leitud (integratsioon pytoyoda/ha_toyota või widewing/ha-toyota-na).",
    hybridBattery: "hübriidaku", electricRange: "elektriline sõiduulatus", withAC: "kliimaga", charging: "Laadimine", remaining: "jäänud", pctBattery: n => `aku ${n} protsenti`,
    currentSpeed: "kiirus", remoteStart: "kaugkäivitus", on: "sees", off: "väljas", warningsOn: "põlevad", tiresUpdated: "rehvirõhk uuendatud", tripA: "päevaläbisõit A", tripB: "päevaläbisõit B",
    avgSpeedWeek: "nädala keskmine kiirus", recentTrips: "viimased sõidud", climate: "kliima", cabinTemp: "salongi temperatuur", seatHeating: "istmesoojendus",
    wheelHeater: "roolisoojendus", hazards: "ohutuled", tripHistory: "sõidulugu", noTrips: "Sõite veel pole", available: "olemas",
    win: "aken", open: "lahti", closed: "kinni", shut: "kinni", Open: "Lahti", Closed: "Kinni", Shut: "Kinni", window: "aken",
    driver: "juht", passenger: "kaassõitja", rearLeft: "taga vasak", rearRight: "taga parem", locked: "lukus", unlocked: "lukustamata",
    average: u => `keskmine ${u}`, electricDriving: "elektriga sõidetud", hybridScore: "hübriidi hinne", drivingScore: "sõiduhinne", lastTripScore: "viimase sõidu hinne",
    nextService: "järgmine hooldus", inDist: d => `${d} pärast`, lastService: "viimane hooldus", ago: d => `${d} tagasi`,
    doors: "uksed", boot: "pagasiruum", trunk: "pagasiruum", bonnet: "kapott", hood: "kapott", windows: "aknad", moonroof: "katuseluuk", warnings: "hoiatused", none: "pole",
    range: "sõiduulatus", odometer: "läbisõit", information: "info", askUpdate: "Küsi autolt uued andmed", openMaps: "Ava Google Mapsis",
    chargingTitle: "laadimine", nextCharge: "järgmine laadimine", fullAt: "täis kell", until: t => `kuni ${t}`, today: "täna", thisMonth: "sel kuul",
    chargeState: { none: "ei lae", plugged: "juhe ühendatud", charging: "laeb", charge_complete: "täis laetud" },
  },
  de: {   // German: corrections from Doerch (issue #8), thank you
    min: n => `vor ${n} Min.`, hours: n => `vor ${n} Std.`, days: n => `vor ${n} Tagen`,
    driving: "fährt", parked: "geparkt", parkedHome: "geparkt · zu Hause", parkedAt: d => `geparkt · ${d} entfernt`,
    noCar: "Kein Toyota gefunden (Integration pytoyoda/ha_toyota oder widewing/ha-toyota-na).",
    naOnly: "ha-toyota-na ist installiert, hat aber keine Kilometerstand- oder Tanksensoren für dein Auto angelegt, daher gibt es noch nichts anzuzeigen. Modelle ab 2026 (Toyotas neue 24MM-Plattform, z. B. der RAV4 2026) brauchen ein neueres ha-toyota-na: siehe README der Karte auf GitHub.",
    hybridBattery: "Hybridbatterie", electricRange: "Elektrische Reichweite", withAC: "mit Klima", charging: "Laden", remaining: "verbleibend", pctBattery: n => `Batterie ${n} Prozent`,
    currentSpeed: "Aktuelle Geschwindigkeit", remoteStart: "Fernstart", on: "an", off: "aus", warningsOn: "aktiv", tiresUpdated: "Reifendruck aktualisiert", tripA: "Tageszähler A", tripB: "Tageszähler B",
    avgSpeedWeek: "Ø Geschwindigkeit diese Woche", recentTrips: "Letzte Fahrten", climate: "Klima", cabinTemp: "Innentemperatur", seatHeating: "Sitzheizung",
    wheelHeater: "Lenkradheizung", hazards: "Warnblinker", tripHistory: "Fahrtenverlauf", noTrips: "Noch keine Fahrten", available: "vorhanden",
    win: "Fenster", open: "offen", closed: "zu", shut: "zu", Open: "Offen", Closed: "Zu", Shut: "Zu", window: "Fenster",
    driver: "Fahrer", passenger: "Beifahrer", rearLeft: "hinten links", rearRight: "hinten rechts", locked: "verriegelt", unlocked: "entriegelt",
    average: u => `Ø ${u}`, electricDriving: "Elektrisch gefahren", hybridScore: "Performance", drivingScore: "Performance", lastTripScore: "Performance letzte Fahrt",
    nextService: "Nächster Service", inDist: d => `in ${d}`, lastService: "Letzter Service", ago: d => `vor ${d}`,
    doors: "Türen", boot: "Kofferraum", trunk: "Kofferraum", bonnet: "Motorhaube", hood: "Motorhaube", windows: "Fenster", moonroof: "Schiebedach", warnings: "Warnungen", none: "keine",
    range: "Geschätzte Reichweite", odometer: "Kilometerstand", information: "Informationen", askUpdate: "Daten vom Auto abrufen", openMaps: "In Google Maps öffnen",
  },
  es: {   // Spanish: from Xose-Anton (issue #9), thank you
    min: n => `hace ${n} min`, hours: n => `hace ${n} horas`, days: n => `hace ${n} días`,
    driving: "conduciendo", parked: "aparcado", parkedHome: "aparcado · en casa", parkedAt: d => `aparcado · a ${d}`,
    noCar: "No se ha encontrado ningún vehículo Toyota (integración pytoyoda/ha_toyota o widewing/ha-toyota-na).",
    naOnly: "ha-toyota-na está instalado, pero no ha creado ningún sensor de odómetro ni de combustible para tu vehículo, por lo que aún no hay nada que mostrar. Los modelos de 2026 en adelante (basados en la nueva plataforma 24MM de Toyota, por ejemplo, el RAV4 2026) requieren una versión más reciente de ha-toyota-na; consulta el archivo README en GitHub.",
    hybridBattery: "batería híbrida", electricRange: "autonomía eléctrica", withAC: "con A/C", charging: "Cargando", remaining: "restante", pctBattery: n => `${n} % batería`,
    currentSpeed: "velocidad actual", remoteStart: "arranque remoto", on: "encendido", off: "apagado", warningsOn: "activos", tiresUpdated: "neumáticos actualizados", tripA: "viaje A", tripB: "viaje B",
    avgSpeedWeek: "velocidad media esta semana", recentTrips: "viajes recientes", climate: "clima", cabinTemp: "temperatura habitáculo", seatHeating: "calefacción de los asientos",
    wheelHeater: "calefacción del volante", hazards: "luces de emergencia", tripHistory: "historial de viajes", noTrips: "No hay viajes", available: "disponible",
    win: "ventana", open: "abierto", closed: "cerrado", shut: "cerrado", Open: "Abierto", Closed: "Cerrado", Shut: "Cerrado", window: "ventana",
    driver: "conductor", passenger: "pasajero", rearLeft: "trasera izquierda", rearRight: "trasera derecha", locked: "bloqueado", unlocked: "desbloqueado",
    average: u => `media ${u}`, electricDriving: "conducción eléctrica", hybridScore: "puntuación híbrida", drivingScore: "puntuación de conducción", lastTripScore: "puntuación del último viaje",
    nextService: "próxima revisión", inDist: d => `en ${d}`, lastService: "última revisión", ago: d => `hace ${d}`,
    doors: "puertas", boot: "maletero", trunk: "maletero", bonnet: "capó", hood: "capó", windows: "ventanas", moonroof: "techo solar", warnings: "avisos", none: "ninguno",
    range: "autonomía estimada", odometer: "odómetro", information: "información", askUpdate: "Solicitar una actualización al vehículo", openMaps: "Abrir en Google Maps",
  },
  sv: {   // Swedish (issue #11)
    min: n => `${n} minuter`, hours: n => `${n} timmar`, days: n => `${n} dagar`,
    driving: "kör", parked: "parkerad", parkedHome: "parkerad hemma", parkedAt: d => `parkerad · ${d}`,
    noCar: "Ingen Toyota hittad (integration pytoyoda/ha_toyota eller widewing/ha-toyota-na).",
    hybridBattery: "hybridbatteri", electricRange: "batteriräckvidd", withAC: "med AC", charging: "Laddar", remaining: "återstående", pctBattery: n => `${n} procent batteri`,
    currentSpeed: "hastighet", remoteStart: "fjärrstart", on: "på", off: "av", warningsOn: "Varning på", tiresUpdated: "däcktryck uppdaterat", tripA: "tripp A", tripB: "tripp B",
    avgSpeedWeek: "medelhastighet", recentTrips: "senaste resor", climate: "klimat", cabinTemp: "kabintemperatur", seatHeating: "sätesvärme",
    wheelHeater: "rattvärme", hazards: "varningsblinkers", tripHistory: "reshistorik", noTrips: "inga resor", available: "tillgänglig",
    win: "fönster", open: "öppet", closed: "stängt", shut: "stängd", Open: "öppen", Closed: "stängd", Shut: "stängd", window: "fönster",
    driver: "förare", passenger: "passagerare", rearLeft: "vänsterbak", rearRight: "högerbak", locked: "låst", unlocked: "olåst",
    average: u => `medel ${u}`, electricDriving: "elektrisk körning", hybridScore: "hybrid betyg", drivingScore: "körning betyg", lastTripScore: "senaste betyg",
    nextService: "nästa service", inDist: d => `om ${d}`, lastService: "senaste service", ago: d => `${d} sedan`,
    doors: "dörrar", boot: "baklucka", trunk: "baklucka", bonnet: "motorhuv", hood: "motorhuv", windows: "fönster", moonroof: "takfönster", warnings: "varningar", none: "inga",
    range: "räckvidd", odometer: "körsträcka", information: "info", askUpdate: "Fråga bilen om uppdatering", openMaps: "Öppna Google Maps",
    chargingTitle: "laddning", nextCharge: "nästa laddning", fullAt: "fullt vid", until: t => `till ${t}`, today: "idag", thisMonth: "denna månad",
    chargeState: { none: "laddar inte", plugged: "inkopplad", charging: "laddar", charge_complete: "fulladdat" },
  },
  fr: {   // French: from Skunk94 (issue #12), thank you
    min: n => `${n} min`, hours: n => `${n} h`, days: n => `${n} j`,
    driving: "en route", parked: "stationné", parkedHome: "stationné · domicile", parkedAt: d => `stationné · ${d}`,
    noCar: "Aucun véhicule Toyota trouvé (intégration pytoyoda/ha_toyota ou widewing/ha-toyota-na).",
    naOnly: "ha-toyota-na est installé, mais il n'a créé aucun capteur de kilométrage ou de carburant pour votre véhicule, il n'y a donc rien à afficher pour le moment. Les modèles 2026 et plus récents (nouvelle plateforme 24MM de Toyota, ex. le RAV4 2026) nécessitent une version plus récente de ha-toyota-na : consultez le README de la carte sur GitHub.",
    hybridBattery: "batterie hybride", electricRange: "autonomie électrique", withAC: "avec clim.", charging: "En charge", remaining: "restant", pctBattery: n => `${n} pour cent de batterie`,
    currentSpeed: "vitesse actuelle", remoteStart: "démarrage à distance", on: "activé", off: "désactivé", warningsOn: "activés", tiresUpdated: "pneus mis à jour", tripA: "trajet A", tripB: "trajet B",
    avgSpeedWeek: "vitesse moyenne cette semaine", recentTrips: "trajets récents", climate: "climatisation", cabinTemp: "température intérieure", seatHeating: "sièges chauffants",
    wheelHeater: "volant chauffant", hazards: "feux de détresse", tripHistory: "historique des trajets", noTrips: "Aucun trajet pour le moment", available: "disponible",
    win: "vitre", open: "ouvert", closed: "fermé", shut: "fermé", Open: "Ouvert", Closed: "Fermé", Shut: "Fermé", window: "vitre",
    driver: "conducteur", passenger: "passager", rearLeft: "arrière gauche", rearRight: "arrière droit", locked: "verrouillé", unlocked: "déverrouillé",
    average: u => `moyenne ${u}`, electricDriving: "conduite électrique", hybridScore: "score hybride", drivingScore: "score de conduite", lastTripScore: "score du dernier trajet",
    nextService: "prochain entretien", inDist: d => `dans ${d}`, lastService: "dernier entretien", ago: d => `il y a ${d}`,
    doors: "portes", boot: "coffre", trunk: "coffre", bonnet: "capot", hood: "capot", windows: "vitres", moonroof: "toit ouvrant", warnings: "alertes", none: "aucune",
    range: "autonomie estimée", odometer: "kilométrage", information: "informations", askUpdate: "Demander une mise à jour au véhicule", openMaps: "Ouvrir dans Google Maps",
    // electric cars (ev mode)
    chargingTitle: "recharge", nextCharge: "prochaine recharge", fullAt: "pleine à", until: t => `jusqu'à ${t}`, today: "aujourd'hui", thisMonth: "ce mois-ci",
    duration: (h, m) => h ? `${h} h ${m} min` : `${m} min`,
    chargeState: { none: "pas en charge", plugged: "branché", charging: "en charge", charge_complete: "charge terminée" },
  },
};
// ha_toyota names entity IDs from the translated name (German HA: sensor.<car>_kilometerzahler), but each entity's
// translation key stays the same in every language. These are the keys whose name differs from the English ID ending.
const TK = { trunk: "trunk_door", status_last_reported_by_car: "status_last_reported" };
// countries that drive on the left (the driver sits on the right)
const RHD = new Set("GB IE IM JE GG MT CY AU NZ JP ZA IN PK BD LK NP BT MY SG BN TH ID HK MO TL PG FJ KE UG TZ ZM ZW MW MZ BW NA LS SZ MU SC JM TT BB BS GY SR AG DM GD KN LC VC KY BM VG VI TC MS AI FK SH".split(" "));
const dist = (a, b, c, d) => {        // metres between two lat/lon points
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
};

const CSS = `
:host { display:block; height:100%; }
/* dark is the original look; light follows the Home Assistant theme's own colours */
ha-card { --bg:#000; --fg:#ffffff; --muted:#b8b8b8; --soft:#e8e8e8; --red:#e0533d; --amber:#f4a72c; --green:#5aa54b; --edge:#ffffff1a; --line:#ffffff55; --line2:#ffffff22;
  --boxline:#ffffff99; --chip:#0b1a2e; --glow:#ffffff2e; --glow2:#ffffff0d; --icon:#ffffff40; --dot:#666; --panel:#ffffff08; --batt:#d8e1e8; --shadow:#000a; }
ha-card.light { --bg:var(--ha-card-background, var(--card-background-color, #fff)); --fg:var(--primary-text-color, #212121); --muted:var(--secondary-text-color, #6f6f6f);
  --soft:var(--primary-text-color, #212121); --red:#d23b25; --amber:#b86e00; --green:#2e8540; --edge:var(--divider-color, #0000001f); --line:#00000033; --line2:#0000001f;
  --boxline:#00000059; --chip:var(--secondary-background-color, #eef1f5); --glow:#0000000d; --glow2:#00000005; --icon:#00000040; --dot:#b0b0b0; --panel:#00000006; --batt:#5f6b75; --shadow:#0005; }
/* theme: light set by hand: plain light colours whatever the Home Assistant theme is */
ha-card.light.fixed { --bg:#fff; --fg:#212121; --muted:#6f6f6f; --soft:#212121; --edge:#0000001f; --chip:#eef1f5; }
ha-card { background:var(--car-card-bg, var(--bg)); border:1px solid var(--edge); border-radius:16px; box-shadow:none; padding:12px 16px 16px; color:var(--fg);
  font-family:Roboto,system-ui,-apple-system,sans-serif; container-type:inline-size;
  height:100%; box-sizing:border-box; display:flex; flex-direction:column; overflow-x:hidden; overflow-y:auto; }   /* fills a panel/full-page view; the photo takes the spare height */
.top { display:flex; justify-content:space-between; align-items:center; font-size:13px; color:var(--muted); }
.top .upd { display:flex; align-items:center; gap:8px; cursor:pointer; } .top .upd i { width:6px; height:6px; border-radius:50%; background:var(--dot); }
.top .upd.busy i { background:var(--amber); animation:blink 1s infinite; } @keyframes blink { 50% { opacity:.2; } }
.top .park { text-transform:uppercase; letter-spacing:.06em; cursor:pointer; } .top .park.drive { color:var(--green); }
.hero { position:relative; display:flex; justify-content:center; align-items:center; margin:2px 0 6px; flex:1 1 0; min-height:140px; }
.hero::before { content:""; position:absolute; left:50%; top:58%; width:78%; height:70%; transform:translate(-50%,-50%);
  background:radial-gradient(ellipse at center, var(--glow) 0%, var(--glow2) 45%, transparent 70%); }
.hero img { position:relative; max-width:88%; max-height:100%; width:auto; height:auto; object-fit:contain; filter:drop-shadow(0 10px 14px var(--shadow)) brightness(1.1); transform:translateY(6%) scale(1.35); }
.hero ha-icon { --mdc-icon-size:100px; color:var(--icon); margin:24px 0; }
.mid { display:grid; grid-template-columns:auto auto 1fr; gap:18px; align-items:center; }
.list { font-size:14px; line-height:1.55; } .list b { font-weight:500; } .list .bad { color:var(--red); } .list .warn { color:var(--amber); }
.kv span { display:block; font-size:14px; color:var(--soft); } .kv b { display:block; font-size:24px; font-weight:400; margin-bottom:8px; }
.gauge { justify-self:end; width:min(170px,100%); }
.gauge svg { width:100%; height:auto; display:block; }
.ev { display:grid; grid-template-columns:54px minmax(90px,1fr) auto; gap:12px; align-items:center; border:1px solid var(--line2); border-radius:12px; padding:12px 16px; margin-top:14px; background:var(--panel); }
.battery-icon { width:48px; height:26px; border:2px solid var(--batt); border-radius:5px; padding:3px; position:relative; box-sizing:border-box; }
.battery-icon::after { content:""; position:absolute; width:4px; height:10px; right:-6px; top:6px; border-radius:0 2px 2px 0; background:var(--batt); }
.battery-fill { height:100%; border-radius:2px; background:var(--green); transition:width .3s ease; }
.battery-fill.low { background:var(--red); } .battery-fill.medium { background:var(--amber); }
.ev-main span, .ev-range span { display:block; color:var(--soft); font-size:13px; }
.ev-main b { font-size:23px; font-weight:500; } .ev-range { text-align:right; } .ev-range b { font-size:18px; font-weight:400; }
.ev-status { grid-column:2 / -1; color:var(--muted); font-size:13px; margin-top:-8px; }
.hr { position:relative; text-align:center; margin:18px 0 14px; } .hr::before { content:""; position:absolute; left:0; right:0; top:50%; border-top:1px solid var(--line); }
.hr span { position:relative; background:var(--chip); border-radius:6px; padding:2px 16px; font-size:16px; color:var(--soft); }
.info { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); gap:10px; align-items:center; }
.cells { display:grid; grid-template-columns:1fr 1fr; gap:14px 12px; }
.cells span { display:block; font-size:14px; color:var(--soft); } .cells b { display:block; font-size:22px; font-weight:400; }
.box { grid-column:1 / -1; border:1px solid var(--boxline); border-radius:12px; padding:4px 10px 12px; margin:8px 6px 0; text-align:center; min-width:0; }
.box legend { margin:0 auto; padding:0 8px; font-size:14px; color:var(--soft); }
.box b { display:block; font-size:20px; font-weight:400; line-height:1.4; }
.topdown { display:grid; grid-template-columns:auto 1fr auto; grid-template-rows:1fr 1fr; align-items:center; gap:4px; }
.topdown svg { grid-row:1 / 3; grid-column:2; width:100%; max-width:110px; height:auto; justify-self:center; }
.corner { text-align:center; } .corner b { display:block; font-size:20px; font-weight:400; } .corner span { display:block; font-size:12px; color:var(--muted); text-transform:uppercase; }
.corner small { display:block; font-size:11px; color:var(--muted); margin-top:2px; line-height:1.2; } .corner.bad b, .corner small.bad { color:var(--red); } .corner small.bad { font-weight:500; }
/* wide screens (e.g. an iPad in landscape): bigger type */
@container (min-width:700px) {
  ha-card { padding:18px 28px 24px; } .top { font-size:16px; } .list { font-size:18px; } .kv span, .cells span, .box legend { font-size:17px; }
  .kv b { font-size:34px; } .cells b { font-size:30px; } .box b { font-size:26px; } .corner b { font-size:26px; } .corner span { font-size:14px; } .corner small { font-size:13px; }
  .gauge { width:240px; } .mid { gap:40px; } .hr span { font-size:18px; } .topdown svg { max-width:120px; } .cells { gap:16px 16px; }
  .ev-main span, .ev-range span, .ev-status { font-size:16px; } .ev-main b { font-size:30px; } .ev-range b { font-size:23px; }
}
/* phones: stack it, and let the card scroll instead of squeezing */
@container (max-width:520px) { .mid { grid-template-columns:1fr 1fr; gap:12px; } .gauge { grid-column:1 / -1; justify-self:center; width:200px; }
  .info { grid-template-columns:1fr; } .topdown svg { max-width:90px; } .hero { flex:0 0 auto; } .hero img { transform:none; max-width:100%; } .top { gap:8px; } }
`;

class YarisCard extends HTMLElement {
  setConfig(c) { this._config = c || {}; }
  getCardSize() { return 9; }
  set hass(h) {
    this._hass = h;
    // ha_toyota (platform "toyota"): map each entity's translation key to its entity ID, per car (device), so the card
    // works whatever language Home Assistant named the entities in
    const cars = {};
    for (const e of Object.values(h.entities || {})) if (e.platform === "toyota" && e.translation_key && e.device_id) (cars[e.device_id] = cars[e.device_id] || {})[`${e.entity_id.split(".")[0]}.${e.translation_key}`] = e.entity_id;
    const pick = Object.values(cars).filter(m => m["sensor.odometer"]), want = this._config.prefix;
    this._tk = (want && pick.find(m => Object.values(m).some(x => x.includes(want)))) || (!want && pick[0]) || null;
    // na = North American sensor names (widewing/ha-toyota-na); sfx = the car name comes first (sensor.<car>_odometer),
    // as in ha-toyota-na builds that use Home Assistant's newer entity naming (e.g. the 24MM / 2026 RAV4 fork).
    let p = this._config.prefix, na = false, sfx = false;
    const isNA = e => h.entities?.[e]?.platform === "toyota_na";
    const naNew = c => h.states[`sensor.${c}_distance_to_empty`] || h.states[`sensor.${c}_ev_battery_level`] || isNA(`sensor.${c}_odometer`);
    if (!p && this._tk) {   // ha_toyota found through the registry: the prefix is what its entity IDs share (the car's VIN)
      const ids = Object.values(this._tk).map(x => x.split(".")[1]);
      let c = ids[0]; for (const x of ids) while (c && !x.startsWith(c)) c = c.slice(0, -1);
      p = c.replace(/_+$/, "") || this._tk["sensor.odometer"].split(".")[1];
    }
    if (!p) {
      const k = Object.keys(h.states).find(e => /^sensor\..+_fuel_range$/.test(e) && h.states[e.replace("_fuel_range", "_odometer")] && !isNA(e));
      if (k) p = k.slice(7, -11);
      else {
        const nk = Object.keys(h.states).find(e => /^sensor\.odometer_.+$/.test(e) && (h.states[e.replace("sensor.odometer_", "sensor.fuel_level_")] || h.states[e.replace("sensor.odometer_", "sensor.distance_to_empty_")] || h.states[e.replace("sensor.odometer_", "sensor.ev_battery_level_")]));
        if (nk) { p = nk.slice(16); na = true; }
        else {
          const sk = Object.keys(h.states).find(e => /^sensor\..+_odometer$/.test(e) && (isNA(e) || naNew(e.slice(7, -9))));
          if (sk) { p = sk.slice(7, -9); na = true; sfx = true; }
        }
      }
    } else if (!h.states[`sensor.${p}_odometer`] && !h.states[`sensor.${p}_fuel_range`] && (h.states[`sensor.odometer_${p}`] || h.states[`sensor.fuel_level_${p}`] || h.states[`sensor.distance_to_empty_${p}`])) {
      na = true;
    } else if (!h.states[`sensor.${p}_fuel_range`] && naNew(p)) {
      na = true; sfx = true;
    }
    this._p = p; this._na = na; this._sfx = sfx;
    // only redraw when something shown changes (plus once a minute for the "x hours" clock)
    const watch = new Set(Object.values(this._tk || {}));
    const sig = p ? Object.keys(h.states).filter(e => e.includes(p) || watch.has(e)).map(e => e + h.states[e].last_updated).join() + Math.floor(Date.now() / 60000) + (h.locale?.language || "") + (h.themes?.darkMode ?? "") : "none";
    if (sig === this._sig) return; this._sig = sig;
    this._render();
  }
  _render() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const r = this.shadowRoot, h = this._hass, p = this._p, na = this._na, sfx = this._sfx;
    const id = (dom, s) => na && !sfx ? `${dom}.${s}_${p}` : `${dom}.${p}_${s}`;   // entity id for this car's naming style
    const T = !na && this._tk || {}, ent = (dom, s) => h.states[T[`${dom}.${TK[s] || s}`]] || h.states[id(dom, s)];   // by translation key first
    const lang = String(this._config.language || h.locale?.language || h.language || "en").toLowerCase(), L = { ...LANG.en, ...(LANG[lang] || LANG[lang.split("-")[0]] || {}) };
    const country = String(h.config?.country || "").toUpperCase(), side = String(this._config.drive_side || "").toLowerCase();
    const lhd = side === "left" ? true : side === "right" ? false : country ? !RHD.has(country) : na;   // left-hand drive: the driver sits on the left
    const units = this._config.units === "metric" ? "metric" : "imperial";
    const theme = String(this._config.theme || "auto").toLowerCase(), light = theme === "light" || (theme !== "dark" && h.themes?.darkMode === false);
    const locale = h.locale?.language;
    const distance = (val, dp = 0, srcUnit = "km") => {
      if (val === null) return "–";
      const u = String(srcUnit || "km").toLowerCase();
      const km = u === "mi" || u === "miles" || u === "mph" ? val / KM_MI : val;
      return formatNumber(units === "metric" ? km : km * KM_MI, locale, dp);
    };
    const entDist = (ent, dp = 0) => distance(num(ent?.state), dp, ent?.attributes?.unit_of_measurement);
    const distanceUnit = units === "metric" ? "km" : "mi";
    if (!p) {
      // ha-toyota-na is installed but made no odometer / fuel sensors: 2026+ (24MM) cars such as the new RAV4 send their data
      // through an API the current ha-toyota-na release doesn't read yet, so the car only gets a lock and remote start.
      const naOnly = Object.values(h.entities || {}).some(e => e.platform === "toyota_na");
      r.innerHTML = `<style>${CSS}</style><ha-card class="${light ? "light" : ""}${theme === "light" ? " fixed" : ""}">${esc(naOnly ? L.naOnly : L.noCar)}</ha-card>`;
      return;
    }
    const S = s => ent("sensor", s), B = s => ent("binary_sensor", s)?.state, BE = s => ent("binary_sensor", s);

    const fuel = num(S("fuel_level")?.state), rangeEnt = S(na ? "distance_to_empty" : "fuel_range"), range = num(rangeEnt?.state), odoEnt = S("odometer"), odo = num(odoEnt?.state);
    const battery = num(S(na ? "ev_battery_level" : "battery_level")?.state), batteryRangeEnt = S(na ? "ev_range" : "battery_range"), batteryRangeAC = S(na ? "ev_range_ac" : "battery_range_with_ac");
    const charging = na ? B("charging_status") : S("charging_status")?.state, chargeTime = S(na ? "remaining_charge_time" : "remaining_charging_time")?.state;
    // binary sensors: door/window/hood/trunk on = open, lock on = unlocked
    const doors = na
      ? { front_driver: 1, front_passenger: 1, rear_driver: 1, rear_passenger: 1 }
      : { driverseat: 1, passengerseat: 1, leftrearseat: 1, rightrearseat: 1 };
    const lockKeys = [...Object.keys(doors), "trunk"];
    const lockSuffix = na ? "_door_lock" : "_lock";
    const lockEnt = (na ? h.states[`lock.${p}`] : ent("lock", "door_lock")) || h.states[`lock.door_lock_${p}`];
    const hasLocks = !na || lockKeys.some(k => BE(`${k}${lockSuffix}`)) || !!lockEnt;
    const unlocked = lockKeys.some(k => B(`${k}${lockSuffix}`) === "on") || lockEnt?.state === "unlocked";
    const hasTrunk = !na || !!BE("trunk"), hasHood = !na || !!BE("hood");
    const sideWinKeys = Object.keys(doors);
    const winEnt = k => BE(`${k}_window`);
    const hasKnownState = ent => !!ent && !["unknown", "unavailable"].includes(ent.state);
    const hasWins = sideWinKeys.some(k => hasKnownState(winEnt(k)));
    const winsOpen = sideWinKeys.some(k => winEnt(k)?.state === "on");
    const hasMoonroof = na && !!BE("moonroof"), moonroofOpen = B("moonroof") === "on";
    const driving = na ? (num(S("speed")?.state) || 0) > 0 : B("driving") === "on";
    const tr = na ? (h.states[id("device_tracker", "last_parked_location")] || h.states[id("device_tracker", "current_location")]) : ent("device_tracker", "parking_location");
    const z = h.states["zone.home"]?.attributes, la = tr?.attributes?.latitude, lo = tr?.attributes?.longitude;
    const away = z && la ? dist(z.latitude, z.longitude, la, lo) : null;
    const awayKm = away === null ? null : away / 1000;
    const where = driving ? L.driving : away === null ? L.parked : away < 200 ? L.parkedHome : L.parkedAt(`${distance(awayKm, 1)} ${distanceUnit}`);
    const yr = S("current_year_statistics")?.attributes || {}, yrDist = num(S("current_year_statistics")?.state);
    const yrKm = yrDist === null ? null : /^mi/i.test(yr.unit_of_measurement || "") ? yrDist / KM_MI : yrDist;
    // ha_toyota's attributes stay in the integration's own unit (its "Use metric units" option) even when Home Assistant
    // shows the sensor in another one. Average speed x duration gives the distance in the attributes' unit, so compare the two.
    const yrHours = durationHours(yr.Duration), attrDist = yrHours && num(yr.Average_speed) !== null ? yr.Average_speed * yrHours : null;
    const attrMi = attrDist && yrKm ? attrDist / yrKm < .8 : yrKm !== yrDist;
    const averageConsumption = num(yr.Average_fuel_consumed);
    const consumption = averageConsumption === null ? null : (units === "metric") !== attrMi ? averageConsumption : averageConsumption > 0 ? L100_MPG / averageConsumption : null;   // L/100 km, or UK mpg from an integration set to miles
    const consumptionUnit = units === "metric" ? "L/100 km" : "UK mpg";
    const evPct = yrKm && num(yr.EV_distance) !== null ? Math.min(100, Math.round(100 * (attrMi ? yr.EV_distance / KM_MI : +yr.EV_distance) / yrKm)) : null;
    // petrol-only cars (e.g. an Aygo X) report no electric distance and no battery: leave the electric share out
    const hybrid = num(yr.EV_distance) > 0 || battery !== null;
    // ev mode: a battery-electric car has a battery level but no fuel level (ha_toyota keeps its fuel sensors as unknown)
    const ev = typeof this._config.ev === "boolean" ? this._config.ev : battery !== null && fuel === null;
    const dloc = LANG[lang] && lang !== "en" ? lang : "en-GB";   // date/time format follows the card language
    const trip = (S("recent_trips")?.attributes?.trips || [])[0];
    const tripCount = num(S("recent_trips")?.state), avgSpeedEnt = S("average_speed_week"), avgSpeed = num(avgSpeedEnt?.state);
    const climate = ent("climate", "climate"), climateAttrs = climate?.attributes || {};
    const climateOn = climate && !["off", "unavailable", "unknown"].includes(climate.state);
    const hazardsOn = ent("switch", "hazard_lights")?.state === "on";
    const svc = S("last_service"), svcOdo = num(svc?.attributes?.odometer), nextSvcEnt = S("next_service"), nextSvc = num(nextSvcEnt?.state);
    // ha_toyota reports the service odometer in the integration's own unit (km or mi), the same unit as the odometer
    // sensor, unless the odometer's display unit was changed in HA (then the service odometer stays in km).
    const odoUnit = String(odoEnt?.attributes?.unit_of_measurement || "km").toLowerCase();
    const odoMi = odoUnit === "mi" || odoUnit === "miles";
    let svcAt = svcOdo;
    if (svcAt !== null && odo !== null && odoMi && svcAt > odo && svcAt * KM_MI <= odo) svcAt *= KM_MI;
    const svcGap = svcAt !== null && odo !== null && odo >= svcAt ? odo - svcAt : null;
    const hasWarn = !na || !!S("warning_lights") || !!BE("vehicle_health");
    const warn = (num(S("warning_lights")?.state) || 0) > 0 || B("vehicle_health") === "on";
    const pic = this._config.image || tr?.attributes?.entity_picture;

    const st = (label, open, word = ["closed", "open"], cls = "bad", known = true) => !known ? "" : `${label}: <b class="${open ? cls : ""}">${open ? word[1] : word[0]}</b><br>`;

    // fuel gauge: red / amber / green bands, white needle, big %. ev mode: battery %, bands at 20 / 50 %
    // (the same limits as the battery icon)
    const gaugeVal = ev ? battery : fuel, bands = ev ? [.2, .5] : [.3, .62];
    const f = Math.max(0, Math.min(100, gaugeVal ?? 0)), arc = (a0, a1, c) => {
      const P = a => [100 + 78 * Math.cos(Math.PI * (1 - a)), 100 - 78 * Math.sin(Math.PI * (1 - a))];
      const [x0, y0] = P(a0), [x1, y1] = P(a1);
      return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A78 78 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${c}" stroke-width="30"/>`; };
    const naAngle = Math.PI * (1 - f / 100), nx = 100 + 92 * Math.cos(naAngle), ny = 100 - 92 * Math.sin(naAngle), nx0 = 100 + 58 * Math.cos(naAngle), ny0 = 100 - 58 * Math.sin(naAngle);
    const gauge = `<svg viewBox="0 0 200 112">${arc(0, bands[0], "var(--red)")}${arc(bands[0], bands[1], "var(--amber)")}${arc(bands[1], 1, "var(--green)")}
      <line x1="${nx0.toFixed(1)}" y1="${ny0.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" style="stroke:var(--fg)" stroke-width="5" stroke-linecap="round"/>
      <text x="100" y="108" text-anchor="middle" style="fill:var(--fg)" font-size="44" font-weight="500">${gaugeVal === null ? "–" : Math.round(gaugeVal)}%</text></svg>`;
    const batt = Math.max(0, Math.min(100, battery ?? 0));
    const battClass = batt <= 20 ? "low" : batt <= 50 ? "medium" : "";
    // ev mode: the panel shows the charging state; on the right the finish time while charging,
    // else the next scheduled charge, else the range with A/C
    const fmtTime = d => d.toLocaleTimeString(dloc, { hour: "2-digit", minute: "2-digit" });
    const fmtDayTime = d => `${d.toLocaleDateString(dloc, { day: "numeric", month: "numeric" })} ${fmtTime(d)}`;
    const toDate = v => { const t = v ? Date.parse(v) : NaN; return isNaN(t) ? null : new Date(t); };
    // ha_toyota reports none / plugged / charging / charge_complete; ha-toyota-na an on / off binary sensor
    const csAttrs = (!na && S("charging_status")?.attributes) || {};
    const cs = na ? (charging === "on" ? "charging" : charging === "off" ? "none" : String(charging ?? "")) : String(charging ?? "");
    const csWord = L.chargeState?.[cs] || (["", "unknown", "unavailable"].includes(cs) ? "–" : cs);
    const chargeMin = num(chargeTime);
    const schedStart = toDate(csAttrs.scheduled_charging_start) || toDate(S("next_scheduled_charging_start")?.state);
    const schedEnd = toDate(csAttrs.scheduled_charging_end);
    const acRange = `${entDist(batteryRangeAC)} ${distanceUnit}`;
    let evRight;
    if (cs === "charging" && chargeMin !== null && chargeMin > 0)
      evRight = `<span>${L.fullAt}</span><b>${fmtTime(new Date(Date.now() + chargeMin * 60000))}</b><span>${L.duration(Math.floor(chargeMin / 60), Math.round(chargeMin % 60))} ${L.remaining}</span>`;
    else if (schedStart && schedStart.getTime() > Date.now() && cs !== "charging")
      evRight = `<span>${L.nextCharge}</span><b>${fmtDayTime(schedStart)}</b>${schedEnd ? `<span>${L.until(fmtTime(schedEnd))}</span>` : ""}`;
    else evRight = `<span>${L.withAC}</span><b>${acRange}</b>`;
    const evCard = `<div class="ev"><div class="battery-icon" role="img" aria-label="${esc(L.pctBattery(Math.round(battery ?? 0)))}"><div class="battery-fill ${battClass}" style="width:${batt}%"></div></div>
      <div class="ev-main"><span>${L.chargingTitle}</span><b>${esc(csWord)}</b></div>
      <div class="ev-range">${evRight}</div>
      ${evRight.includes(acRange) ? "" : `<div class="ev-status">${L.withAC}: ${acRange}</div>`}</div>`;
    const batteryCard = ev ? evCard : battery === null ? "" : `<div class="ev"><div class="battery-icon" role="img" aria-label="${esc(L.pctBattery(Math.round(battery)))}"><div class="battery-fill ${battClass}" style="width:${batt}%"></div></div>
      <div class="ev-main"><span>${L.hybridBattery}</span><b>${Math.round(battery)}%</b></div>
      <div class="ev-range"><span>${L.electricRange}</span><b>${entDist(batteryRangeEnt)} ${distanceUnit}</b><span>${L.withAC}: ${entDist(batteryRangeAC)} ${distanceUnit}</span></div>
      <div class="ev-status">${charging === "unknown" || charging === "unavailable" || !charging ? `${L.charging}: –` : `${L.charging}: ${esc(charging)}`}${chargeTime && !["unknown", "unavailable"].includes(chargeTime) ? ` · ${esc(chargeTime)} ${L.remaining}` : ""}</div></div>`;
    const extraInfo = this._config.show_extra_info === true ? (na ? `
          ${num(S("speed")?.state) !== null ? `<div><span>${L.currentSpeed}</span><b>${entDist(S("speed"))} ${units === "metric" ? "km/h" : "mph"}</b></div>` : ""}
          ${BE("remote_start") ? `<div><span>${L.remoteStart}</span><b>${B("remote_start") === "on" ? L.on : L.off}</b></div>` : ""}
          ${S("last_tire_pressure_update_timestamp") ? `<div><span>${L.tiresUpdated}</span><b>${since(S("last_tire_pressure_update_timestamp").state, L)}</b></div>` : ""}
          ${S("trip_details_a") ? `<div><span>${L.tripA}</span><b>${entDist(S("trip_details_a"), 1)} ${distanceUnit}</b></div>` : ""}
          ${S("trip_details_b") ? `<div><span>${L.tripB}</span><b>${entDist(S("trip_details_b"), 1)} ${distanceUnit}</b></div>` : ""}` : `
          <div><span>${L.avgSpeedWeek}</span><b>${avgSpeed === null ? "–" : `${entDist(avgSpeedEnt)} ${units === "metric" ? "km/h" : "mph"}`}</b></div>
          <div><span>${L.recentTrips}</span><b>${tripCount === null ? "–" : tripCount}</b></div>
          <div><span>${L.climate}</span><b>${climateOn ? L.on : climate ? L.off : "–"}${num(climateAttrs.temperature) === null ? "" : ` · ${num(climateAttrs.temperature)}°`}</b></div>
          <div><span>${L.cabinTemp}</span><b>${num(S("cabin_temperature")?.state) === null ? "–" : `${num(S("cabin_temperature").state)}°`}</b></div>
          <div><span>${L.seatHeating}</span><b>${["seat_heater_driver", "seat_heater_passenger", "seat_heater_rear_driver", "seat_heater_rear_passenger"].some(k => climateAttrs[k] && climateAttrs[k] !== "off") ? L.on : L.off}</b></div>
          <div><span>${L.wheelHeater}</span><b>${climateAttrs.steering_heater ? L.on : L.off}</b></div>
          <div><span>${L.hazards}</span><b>${hazardsOn ? L.on : L.off}</b></div>
          <div><span>${L.tripHistory}</span><b>${trip ? esc(trip.label || trip.name || L.available) : L.noTrips}</b></div>`) : "";

    // top-down car (front at the top); doors, windows, or tire pressures at the corners.
    // Right-hand drive puts the driver top right, left-hand drive top left (drive_side, or your Home Assistant country).
    const corner = (k, lbl) => {
      const dEnt = BE(`${k}_door`), tEnt = na ? S(`${k}_tire`) : null, psi = num(tEnt?.state), tUnit = tEnt?.attributes?.unit_of_measurement || "psi";
      const wEnt = winEnt(k), hasWin = hasKnownState(wEnt), wOpen = wEnt?.state === "on";
      const winLine = hasWin ? `<small class="${wOpen ? "bad" : ""}">${L.win}: ${wOpen ? L.open : na ? L.closed : L.shut}</small>` : "";
      if (dEnt) { const o = dEnt.state === "on"; return `<div class="corner ${o ? "bad" : ""}"><b>${o ? L.Open : na ? L.Closed : L.Shut}</b><span>${lbl}</span>${winLine}</div>`; }
      if (psi !== null) return `<div class="corner ${toPsi(psi, tUnit) < 28 ? "bad" : ""}"><b>${formatNumber(psi, locale, tUnit === "bar" ? 1 : 0)} ${esc(tUnit)}</b><span>${lbl}</span>${winLine}</div>`;
      if (hasWin) return `<div class="corner ${wOpen ? "bad" : ""}"><b>${wOpen ? L.Open : na ? L.Closed : L.Shut}</b><span>${lbl}</span><small>${L.window}</small></div>`;
      return `<div class="corner"><b>${na ? "–" : L.Shut}</b><span>${lbl}</span></div>`;
    };
    const doorCol = k => B(`${k}_door`) === "on" || winEnt(k)?.state === "on" ? "#e0533d" : "#2b2b2b";
    // ha-toyota-na's rear_driver / rear_passenger are behind the driver / passenger; ha_toyota's rear doors are left / right
    const [dK, pK, rdK, rpK] = na ? ["front_driver", "front_passenger", "rear_driver", "rear_passenger"] : ["driverseat", "passengerseat", lhd ? "leftrearseat" : "rightrearseat", lhd ? "rightrearseat" : "leftrearseat"];
    const [flKey, flLbl, frKey, frLbl] = lhd ? [dK, L.driver, pK, L.passenger] : [pK, L.passenger, dK, L.driver];
    const [rlKey, rlLbl, rrKey, rrLbl] = lhd ? [rdK, L.rearLeft, rpK, L.rearRight] : [rpK, L.rearLeft, rdK, L.rearRight];
    const car = `<svg viewBox="0 0 100 200">
      <defs><linearGradient id="yb" x1="0" x2="1"><stop offset="0" stop-color="#1a1a1a"/><stop offset=".5" stop-color="#3a3a3a"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient></defs>
      <rect x="10" y="6" width="80" height="188" rx="30" fill="url(#yb)" stroke="#555" stroke-width="1"/>
      <path d="M22 18 Q50 8 78 18 L76 46 Q50 40 24 46 Z" fill="${B("hood") === "on" ? "#e0533d" : "#2a2a2a"}"/>
      <path d="M22 54 Q50 46 78 54 L72 82 Q50 77 28 82 Z" fill="#0d0d0d" stroke="#666" stroke-width=".6"/>
      <rect x="27" y="86" width="46" height="58" rx="8" fill="#151515"/>
      <text x="50" y="119" text-anchor="middle" fill="#fff" font-size="${(unlocked ? L.unlocked : L.locked).length > 8 ? 9 : 11}">${!hasLocks ? "" : unlocked ? L.unlocked : L.locked}</text>
      <path d="M28 150 Q50 154 72 150 L74 168 Q50 172 26 168 Z" fill="#0d0d0d" stroke="#666" stroke-width=".6"/>
      <path d="M24 174 Q50 178 76 174 L74 188 Q50 194 26 188 Z" fill="${B("trunk") === "on" ? "#e0533d" : "#2a2a2a"}"/>
      <rect x="6" y="58" width="5" height="40" rx="2" fill="${doorCol(flKey)}"/><rect x="89" y="58" width="5" height="40" rx="2" fill="${doorCol(frKey)}"/>
      <rect x="6" y="102" width="5" height="40" rx="2" fill="${doorCol(rlKey)}"/><rect x="89" y="102" width="5" height="40" rx="2" fill="${doorCol(rrKey)}"/>
      <rect x="2" y="56" width="8" height="5" rx="2" fill="#333"/><rect x="90" y="56" width="8" height="5" rx="2" fill="#333"/></svg>`;

    const lastRep = S(na ? "last_update_timestamp" : "status_last_reported_by_car")?.state;
    const kmOf = s => { const e = S(s); return `${entDist(e, num(e?.state) !== null && num(e.state) < 100 ? 1 : 0)} ${distanceUnit}`; };
    const statsHtml = na ? "" : ev ? `
          <div><span>${L.drivingScore}</span><b>${yr.Hybrid_score ? Math.round(yr.Hybrid_score) : "–"}</b></div><div><span>${L.lastTripScore}</span><b>${esc(trip?.scores?.global ?? "–")}</b></div>
          <div><span>${L.today}</span><b>${kmOf("current_day_statistics")}</b></div><div><span>${L.thisMonth}</span><b>${kmOf("current_month_statistics")}</b></div>` : `
          <div><span>${L.average(consumptionUnit)}</span><b>${consumption === null ? "–" : formatNumber(consumption, locale, units === "metric" ? 1 : 0)}</b></div>${hybrid ? `<div><span>${L.electricDriving}</span><b>${evPct ?? "–"}%</b></div>` : ""}
          <div><span>${hybrid ? L.hybridScore : L.drivingScore}</span><b>${yr.Hybrid_score ? Math.round(yr.Hybrid_score) : "–"}</b></div><div><span>${L.lastTripScore}</span><b>${esc(trip?.scores?.global ?? "–")}</b></div>`;
    const svcBox = na
      ? (nextSvc !== null ? `<fieldset class="box"><legend>${L.nextService}</legend><b>${L.inDist(`${entDist(nextSvcEnt)} ${distanceUnit}`)}</b></fieldset>` : "")
      : `<fieldset class="box"><legend>${L.lastService}</legend><b>${svc?.state && !["unknown", "unavailable"].includes(svc.state) ? new Date(svc.state).toLocaleDateString(LANG[lang] && lang !== "en" ? lang : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–"}</b>
            <b>${svcGap !== null ? L.ago(`${distance(svcGap, 0, odoUnit)} ${distanceUnit}`) : ""}</b></fieldset>`;
    const cellsHtml = statsHtml || extraInfo || svcBox ? `<div class="cells">${statsHtml}${extraInfo}${svcBox}</div>` : "";

    r.innerHTML = `<style>${CSS}</style><ha-card class="${light ? "light" : ""}${theme === "light" ? " fixed" : ""}">
      <div class="top"><span class="upd ${this._busy ? "busy" : ""}" title="${esc(L.askUpdate)}"><i></i>${since(lastRep, L)}</span>
        <span class="park ${driving ? "drive" : ""}" title="${esc(L.openMaps)}">${esc(where)}</span></div>
      <div class="hero">${pic ? `<img src="${esc(pic)}" alt="">` : `<ha-icon icon="mdi:car-hatchback"></ha-icon>`}</div>
      <div class="mid">
        <div class="list">${st(L.doors, unlocked, [L.locked, L.unlocked], "warn", hasLocks)}${st(na ? L.trunk : L.boot, B("trunk") === "on", [L.closed, L.open], "bad", hasTrunk)}${st(na ? L.hood : L.bonnet, B("hood") === "on", [L.closed, L.open], "bad", hasHood)}
          ${st(L.windows, winsOpen, [L.closed, L.open], "bad", hasWins)}${st(L.moonroof, moonroofOpen, [L.closed, L.open], "bad", hasMoonroof)}${st(L.warnings, warn, [L.none, L.warningsOn], "bad", hasWarn)}</div>
        <div class="kv">${ev ? `<span>${L.range}</span><b>${entDist(batteryRangeEnt)} ${distanceUnit}</b>` : !na || range !== null ? `<span>${L.range}</span><b>${entDist(rangeEnt)} ${distanceUnit}</b>` : ""}<span>${L.odometer}</span><b>${entDist(odoEnt)} ${distanceUnit}</b></div>
        <div class="gauge">${gauge}</div>
      </div>
      ${batteryCard}
      <div class="hr"><span>${L.information}</span></div>
      <div class="info" style="${cellsHtml ? "" : "grid-template-columns:1fr"}">
        ${cellsHtml}
        <div class="topdown">${corner(flKey, flLbl)}${car}${corner(frKey, frLbl)}${corner(rlKey, rlLbl)}${corner(rrKey, rrLbl)}</div>
      </div>
    </ha-card>`;

    r.querySelector(".upd").addEventListener("click", () => {
      if (na) {
        const devId = h.entities?.[id("sensor", "odometer")]?.device_id || h.entities?.[id("sensor", "fuel_level")]?.device_id;
        if (devId) h.callService("toyota_na", "refresh", { vehicle: devId });
      } else {
        h.callService("button", "press", { entity_id: T["button.refresh_vehicle_status"] || `button.${p}_refresh_vehicle_status` });
      }
      this._busy = true; this._sig = null; this._render(); setTimeout(() => { this._busy = false; this._sig = null; this._render(); }, 60000);
    });
    if (la) r.querySelector(".park").addEventListener("click", () => window.open(`https://www.google.com/maps/search/?api=1&query=${la},${lo}`, "_blank"));
  }
}
// each name is only registered if it's free, so this file can load next to the older blog
// version (which also registers "yaris-card") without stopping with an error
if (!customElements.get("toyota-card")) customElements.define("toyota-card", YarisCard);
// older name from the blog version, so existing dashboards keep working
if (!customElements.get("yaris-card")) customElements.define("yaris-card", class extends YarisCard {});

window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === "toyota-card")) window.customCards.push({ type: "toyota-card", name: "Toyota Card", description: "Fuel, doors, locks, trips and service for a Toyota (ha_toyota or ha-toyota-na integration)", preview: false });
console.info(`%c TOYOTA-CARD %c v${VERSION} `, "background:#eb0a1e;color:#fff;font-weight:700", "background:#222;color:#fff");
