# Toyota Card for Home Assistant

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5?logo=homeassistantcommunitystore&logoColor=white)](https://hacs.xyz/docs/faq/custom_repositories/) [![Validate](https://github.com/spikey1965/ha-toyota-card/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/spikey1965/ha-toyota-card/actions/workflows/validate.yml) [![Release](https://img.shields.io/github/v/release/spikey1965/ha-toyota-card)](https://github.com/spikey1965/ha-toyota-card/releases/latest) [![Downloads](https://img.shields.io/github/downloads/spikey1965/ha-toyota-card/total)](https://github.com/spikey1965/ha-toyota-card/releases) [![GitHub stars](https://img.shields.io/github/stars/spikey1965/ha-toyota-card?style=flat&logo=github&label=Stars)](https://github.com/spikey1965/ha-toyota-card/stargazers) [![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/bobgreggr)

A dashboard card for Toyotas in the MyToyota or Toyota app, using either the European [Toyota integration (`pytoyoda/ha_toyota`)](https://github.com/pytoyoda/ha_toyota) or the North American [Toyota (North America) integration (`widewing/ha-toyota-na`)](https://github.com/widewing/ha-toyota-na). It's one card that answers "is the car locked, and how much fuel is in it?".

[Step-by-step guide and live demo](https://mymediabuild.uk/toyota-home-assistant-card/) · [Buy me a coffee](https://buymeacoffee.com/bobgreggr)

⭐ **If you use this card, please star the repo** (the Star button at the top right). It's one click and helps other people find it.

![Toyota card demo](images/demo.gif)

## What it shows

- Your car's photo, in your colour, straight from the Toyota integration (when provided)
- Doors, boot / trunk, bonnet / hood, windows and warning lights, in amber or red when something needs attention
- A top-down car with each door and individual window state at its corner (or tire pressures + windows on North American vehicles without door sensors)
- Range, odometer and a red / amber / green fuel gauge
- Average mpg, the share of miles driven on electric (hybrids only), the hybrid or driving score and the last trip score (European `ha_toyota`)
- For electric and plug-in hybrid cars with battery data, a battery gauge, electric range and charging status
- For fully electric cars (such as the bZ4X), an electric layout: the gauge shows the battery, the range is the electric range, and the battery panel shows the charging state with the time the battery will be full, or the next scheduled charge, and the range with A/C. Fuel figures are replaced by distance today and this month
- Optional extra information: weekly average speed, recent trips, climate, seat heating and hazard lights (`ha_toyota`), or current speed, remote start and trip A/B (`ha-toyota-na`)
- Last service date and miles since (`ha_toyota`), or distance until next service (`ha-toyota-na`)
- When the car last reported in (tap it to ask the car for a fresh update)
- Where it's parked: "home" or the distance from home (tap it to open Google Maps)

It lays itself out for phones, tablets and full-page panel views, in dark or light.

| iPad | Phone | Alerts |
|---|---|---|
| ![iPad](images/ipad.webp) | ![Phone](images/phone.webp) | ![Alerts](images/alerts.webp) |

## Requirements

- Home Assistant with one of these integrations from Marketplace (HACS before 2026.11):
  - **Europe / UK**: [pytoyoda/ha_toyota](https://github.com/pytoyoda/ha_toyota)
  - **North America**: [widewing/ha-toyota-na](https://github.com/widewing/ha-toyota-na)
- A Toyota with connected services in the MyToyota / Toyota app.

## Install

### Marketplace (recommended)

1. In **Settings → Marketplace**, search for **Toyota Card**.
2. Open it, click **Install**, and reload your browser.

If it doesn't show up, click **Add from link**, paste this repository's URL (the address of this page) and choose the type **Dashboard** if asked. This asks you to connect GitHub.

The first time you use Marketplace, tick **I understand the risks and agree** and click **Continue**.

**On a version older than 2026.11?** Marketplace is still called HACS there. Use **Download** in place of Install and **⋮ → Custom repositories** in place of Add from link.

### Manual

1. Download `toyota-card.js` from the [latest release](../../releases/latest).
2. Copy it to `config/www/toyota-card.js`.
3. Go to **Settings → Dashboards → ⋮ → Resources**, add `/local/toyota-card.js?v=1.6.1` as a **JavaScript module**, then reload your browser.

## Use

Add a card in YAML mode:

```yaml
type: custom:toyota-card
```

That's it. The card finds your car on its own. If you have more than one Toyota, pick one with `prefix`:

```yaml
type: custom:toyota-card
prefix: abc123def456   # ha_toyota: the part between "sensor." and "_odometer"
                       # ha-toyota-na: the part after "sensor.odometer_" (e.g. 2024_rav4),
                       #   or before "_odometer" if your entities are named sensor.2026_rav4_odometer
```

| Option | Default | What it does |
|---|---|---|
| `prefix` | first Toyota found | Which car to show (entity ID prefix for `ha_toyota`, or model suffix for `ha-toyota-na`) |
| `units` | `imperial` | `metric` shows km, km/h and L/100 km; `imperial` shows miles, mph and UK mpg |
| `show_extra_info` | `false` | Set to `true` to show optional extra vehicle details |
| `image` | integration `entity_picture` | Optional image URL or `/local/...` path for the car photo (useful for `ha-toyota-na`, which does not provide `entity_picture`) |
| `drive_side` | from your Home Assistant country | `left` puts the driver on the left of the top-down car (mainland Europe, North America), `right` on the right (UK, Ireland, Australia, Japan…). Without a country set, `ha_toyota` cars show right-hand drive and `ha-toyota-na` cars left-hand drive |
| `language` | your Home Assistant language | The card's words: `en` (English), `de` (German), `es` (Spanish), `et` (Estonian), `fr` (French) or `sv` (Swedish). Languages without a translation yet show English |
| `ev` | automatic | The electric-car layout. On by itself when the car reports a battery level but no fuel level; set `true` or `false` to force it |
| `theme` | `auto` | `auto` is the black card when Home Assistant is in dark mode and follows your theme's colours in light mode. `dark` always shows the black card (the look before 1.4.0), `light` always shows a plain light card |

The battery gauge appears automatically when the selected car reports a numeric battery level (for example, an electric or plug-in hybrid Toyota). `show_extra_info` is opt-in, so existing cards keep their current layout unless you enable it.

The card fills the space it's given. It looks best in a **Panel** view or a large section. To change the background, set the CSS variable `--car-card-bg` with card-mod or your theme. It works with `theme` too.

### Units

The `units` option applies to vehicle and electric range, odometer, distance from home, distance since last service (or until next service), and speed. Sensors that report their own unit (`mi` or `km`) are converted automatically. Set `units: metric` to keep metric units, or `units: imperial` to show miles, mph and UK mpg. The default remains `imperial` so existing cards keep their current display.

### Other languages

The card uses your Home Assistant language. It speaks English, German, Spanish, Estonian, French and Swedish so far (German checked by Doerch, Spanish from Xose-Anton, French from Skunk94, Estonian and the electric-car layout from tiit12, thank you). To add another language, copy the `en` block near the top of `toyota-card.js`, give it the two-letter code Home Assistant uses (for example `fr`), translate the words, and send it as a pull request or paste it in an issue.

If your Home Assistant isn't in English, `ha_toyota` names the entities in your language (for example `sensor.<car>_kilometerzahler` in German). The card finds them anyway, from the hidden key each entity keeps in every language, so you don't need to rename anything. That needs version 1.3.0 or later.

### 2026 and newer models (Toyota's 24MM platform, e.g. the 2026 RAV4)

These cars send their data through a newer Toyota API that the current `widewing/ha-toyota-na` release (2.7.0) doesn't read yet, so it only creates a lock and remote start for them, with no odometer, fuel or battery. The card then has nothing to show and says so. Support is in progress upstream ([widewing/ha-toyota-na #191](https://github.com/widewing/ha-toyota-na/pull/191), and a maintained fork, [orienw/ha-toyota-na](https://github.com/orienw/ha-toyota-na)). Once your car has an odometer sensor, the card finds it automatically, whichever way the entities are named (`sensor.odometer_2026_rav4` or `sensor.2026_rav4_odometer`).

## Coming from the blog version?

The old `custom:yaris-card` name still works, so existing dashboards won't break. New dashboards should use `custom:toyota-card`.

## Notes

- Door, window, lock and bonnet / hood states are only as fresh as the car's last report. Tap the time in the top-left corner to request an update.
- The parked distance uses your Home zone.
- On European `ha_toyota` vehicles, tyre pressures aren't available from Toyota, so the corners of the top-down car show each door instead. On North American `ha-toyota-na` vehicles without door sensors, tire pressures (`psi`) are shown at each corner. Individual window states (`open` / `closed` or `shut`) are also shown at each corner and highlighted on the car diagram whenever valid window sensors are exposed.

## Support and requests

I build and look after this card in my spare time.

- If you find a bug, [open an issue](../../issues/new/choose) and fill in the form. A screenshot and the entity list help a lot.
- For another car brand or a new feature, use the feature request form. Pull requests are very welcome. I can only test on my own car, so I can't promise every request.
- Using this card? [Leave a review](https://mymediabuild.uk/leave-a-review/). Honest reviews help other people decide.
- If you like the card, a star on GitHub helps other people find it, and you can [buy me a coffee](https://buymeacoffee.com/bobgreggr). There are more free Home Assistant cards and guides at [mymediabuild.uk](https://mymediabuild.uk).

## Thanks

Big thanks to CM000n and deejay1 for maintaining the Toyota integration and pytoyoda, and to Simon Hansen (DurgNomis-drol) for starting it. There's no official Toyota API, so they keep it working as Toyota changes things.

There are more free Home Assistant cards and guides at [mymediabuild.uk](https://mymediabuild.uk). If you find this useful, you can [buy me a coffee](https://buymeacoffee.com/bobgreggr) (no pressure).

## Licence

GPL-3.0-or-later, see [LICENSE](LICENSE). Copyright (C) 2026 My Media Build. Up to and including v1.2.3 it was released under the MIT licence. Code contributed while it was MIT, including other people's pull requests, stays under that licence; its notice is in [NOTICE.md](NOTICE.md). Not affiliated with or endorsed by Toyota.
