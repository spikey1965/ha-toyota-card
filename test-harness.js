const fs = require("fs");
const reg = {}; const stub = () => ({ addEventListener() {}, set onclick(v) {}, style: {} });
globalThis.HTMLElement = class { attachShadow() { this.shadowRoot = { innerHTML: "", querySelector: stub, querySelectorAll: () => [] }; return this.shadowRoot; } };
globalThis.customElements = { define: (n, c) => { reg[n] = c; }, get: n => reg[n] };
globalThis.window = globalThis; window.customCards = []; window.open = () => {};
const file = process.argv[2]; eval(fs.readFileSync(file, "utf8"));
const st = (state, attrs = {}) => ({ state: String(state), attributes: attrs, last_updated: "x" });
function run(name, states, entities = {}, cfg = {}, extra = {}) {
  const C = customElements.get("toyota-card"), c = new C(); c.setConfig(cfg);
  let err = null; try { c.hass = { states, entities, locale: { language: "en" }, callService() {}, ...extra }; } catch (e) { err = e.message; }
  const html = (c.shadowRoot && c.shadowRoot.innerHTML || "").replace(/<style>[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const odo = (html.match(/odometer\s+([\d,.–]+)/) || [])[1];
  const odoL = (html.match(/(?:odometer|Kilometerstand)\s+([\d,.–]+)/) || [])[1];
  if (!odo && odoL) html.odo = odoL;
  const corners = [...(c.shadowRoot && c.shadowRoot.innerHTML || "").matchAll(/<div class="corner[^"]*"><b>([^<]*)<\/b><span>([^<]*)<\/span>/g)].map(m => m[2] + "=" + m[1]).join(",");
  console.log(`${name.padEnd(34)} corners=[${corners}]`);
  console.log(`${name.padEnd(34)} p=${c._p} na=${c._na} sfx=${!!c._sfx} odometer=${odo || odoL || "-"} ${err ? "ERROR " + err : ""}${html.length < 400 ? "| " + html.trim().slice(0, 150) : ""}`);
}
const mi = { unit_of_measurement: "mi" };
// A: EU ha_toyota (user's Yaris style)
run("A EU ha_toyota", { "sensor.yaris_fuel_range": st(300, { unit_of_measurement: "km" }), "sensor.yaris_odometer": st(12000, { unit_of_measurement: "km" }), "sensor.yaris_fuel_level": st(60) }, { "sensor.yaris_odometer": { platform: "toyota" } });
// B: NA official naming
run("B NA official (odometer_<car>)", { "sensor.odometer_2024_rav4": st(5000, mi), "sensor.fuel_level_2024_rav4": st(70), "sensor.distance_to_empty_2024_rav4": st(320, mi), "lock.2024_rav4": st("locked") }, { "sensor.odometer_2024_rav4": { platform: "toyota_na", device_id: "d1" } });
// C: NA fork naming (<car>_odometer) with full sensors
const C = "2026_rav4_plug_in_hybrid";
run("C NA fork (<car>_odometer)", { [`sensor.${C}_odometer`]: st(166, mi), [`sensor.${C}_fuel_level`]: st(79), [`sensor.${C}_distance_to_empty`]: st(400, mi), [`sensor.${C}_ev_battery_level`]: st(87), [`lock.${C}`]: st("locked"), [`device_tracker.${C}_last_parked_location`]: st("home", { latitude: 1, longitude: 2 }) }, { [`sensor.${C}_odometer`]: { platform: "toyota_na", device_id: "d2" } });
// D: fork naming, only odometer + fuel, found via registry platform
run("D NA fork, odometer+fuel only", { [`sensor.${C}_odometer`]: st(166, mi), [`sensor.${C}_fuel_level`]: st(79) }, { [`sensor.${C}_odometer`]: { platform: "toyota_na" } });
// E: fork naming with explicit prefix
run("E NA fork, prefix set", { [`sensor.${C}_odometer`]: st(166, mi), [`sensor.${C}_distance_to_empty`]: st(400, mi) }, {}, { prefix: C });
// F: official v2.7.0 on a 2026 RAV4 (24MM): only lock + remote start
run("F 24MM on official (2 entities)", { [`lock.${C}`]: st("locked"), [`binary_sensor.remote_start_${C}`]: st("off") }, { [`lock.${C}`]: { platform: "toyota_na" }, [`binary_sensor.remote_start_${C}`]: { platform: "toyota_na" } });

// G: ha_toyota on a German Home Assistant: entity IDs from German names, found by translation key
const V = "vnkkbac3x0a380755", rg = (id, tk) => ({ [id]: { platform: "toyota", translation_key: tk, device_id: "car1", entity_id: id } });
const G = { [`sensor.${V}_kilometerzahler`]: st(12000, { unit_of_measurement: "km" }), [`sensor.${V}_kraftstoffstand`]: st(55), [`sensor.${V}_kraftstoffreichweite`]: st(410, { unit_of_measurement: "km" }),
  [`binary_sensor.${V}_fahrersitz_tur`]: st("on"), [`binary_sensor.${V}_kofferraum`]: st("off"), [`lock.${V}_turschloss`]: st("locked") };
const GE = { ...rg(`sensor.${V}_kilometerzahler`, "odometer"), ...rg(`sensor.${V}_kraftstoffstand`, "fuel_level"), ...rg(`sensor.${V}_kraftstoffreichweite`, "fuel_range"),
  ...rg(`binary_sensor.${V}_fahrersitz_tur`, "driverseat_door"), ...rg(`binary_sensor.${V}_kofferraum`, "trunk_door"), ...rg(`lock.${V}_turschloss`, "door_lock") };
run("G German HA, German entity IDs", G, GE, { units: "metric" }, { locale: { language: "de" }, config: { country: "DE" } });
run("H German IDs, English, no country", G, GE, { units: "metric" });
run("I EU ha_toyota, drive_side left", { "sensor.yaris_fuel_range": st(300, { unit_of_measurement: "km" }), "sensor.yaris_odometer": st(12000, { unit_of_measurement: "km" }), "binary_sensor.yaris_driverseat_door": st("on") }, { "sensor.yaris_odometer": { platform: "toyota" } }, { drive_side: "left" });
run("J UK country GB (right-hand drive)", { "sensor.yaris_fuel_range": st(300, { unit_of_measurement: "km" }), "sensor.yaris_odometer": st(12000, { unit_of_measurement: "km" }), "binary_sensor.yaris_driverseat_door": st("on") }, { "sensor.yaris_odometer": { platform: "toyota" } }, {}, { config: { country: "GB" } });
run("K language: de option", { "sensor.yaris_fuel_range": st(300), "sensor.yaris_odometer": st(12000) }, {}, { language: "de", units: "metric" });
