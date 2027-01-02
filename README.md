# ha-certificate-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-certificate-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-certificate-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-certificate-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-certificate-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-certificate-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-certificate-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-certificate-card)](https://github.com/juju35/ha-certificate-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-certificate-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/logo.svg" alt="Certificate Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-certificate-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/cert_expiry.svg" alt="Certificate Expiry" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/whois.png" alt="Whois" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/dnsip.svg" alt="DNS IP" width="64">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/ping.svg" alt="Ping" width="64">
</p>

Lovelace cards for Home Assistant to keep an eye on your SSL/TLS certificates and your domain names: which one expires next, how many days are left, which ones are already expired or invalid — plus a few basic DNS checks.

Supported integrations:

- [Certificate Expiry](https://www.home-assistant.io/integrations/cert_expiry/) — the expiry date of each monitored certificate;
- [Whois](https://www.home-assistant.io/integrations/whois/) — the expiry date and the registrar of each domain name;
- [DNS IP](https://www.home-assistant.io/integrations/dnsip/) — is the host name resolved, and to which address;
- [Ping](https://www.home-assistant.io/integrations/ping/), or any connectivity binary sensor — is the host reachable.

Certificates, domain names and DNS IP sensors are **discovered automatically**, you don't have to pick them one by one, and it works whatever your Home Assistant language.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-certificate-card&category=plugin)

| Certificate Card | Certificate Mini Card |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card.png" alt="certificate-card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card.png" alt="certificate-mini-card" width="400"> |

## Features

- Two cards: a full **Certificate Card** and a compact **Certificate Mini Card**
- Animated illustrated header on both cards: a certificate framed on the wall and a padlock on the desk, following the overall status — *valid* (green padlock, gold seal, sparkles), *expiring soon* (an hourglass running), *expired* or *invalid* (padlock open, certificate askew with a red stamp), unknown (grey); the icon takes the status colour and carries the integration's logo as a badge (Certificate Expiry, or Whois when only domain names are listed). Night picture with Home Assistant's dark theme (a light theme keeps the day picture after sunset), or forced with `illustration_theme`; `illustration: false` keeps a classic header
- Automatic discovery of every Certificate Expiry sensor; pick, rename or hide certificates if you prefer
- Certificates sorted by expiry, soonest first, each with its expiry date, the days left as a badge and a bar (full bar: 90 days, the lifetime of a Let's Encrypt certificate)
- Domain names watched by the Whois integration in their own section, with their expiry date, registrar, days left and a bar (full bar: one year); they count in the header status and the counters, and the mini card lists them with the certificates, the soonest first
- Configurable thresholds: orange under 30 days, red under 7 days by default; expired and invalid certificates in red, with the error the integration reports (hostname mismatch…)
- Valid / expiring / expired counters, and an "only certificates needing attention" mode
- Header status: *All valid*, *Expiring soon*, *Expired*, *Invalid*, *Renew soon*, *Site down* or *DNS issue*, and the next expiry (*Next expiry in 4 days*)
- **Domain availability**: each domain name can carry its checks (`domains`) — its DNS records (A, AAAA, MX, TXT…: *DNS ok*, or *MX missing* in orange), whether it answers (the HTTP code or *Up* with the response time, *no answer* in red) — and the section opens with *Answering*, *DNS* and *Next expiry* tiles, its rows sorted by expiry: the name over its pills, and on the right the time left (orange under 30 days) over the registrar, *auto-renew off* (`auto_renew: false`) or *down for 12 min*. A DNS IP sensor shown on a domain's row is not listed again under *DNS checks*. The DNS IP sensors of the domain and a Ping or Uptime Kuma sensor of the domain or its `www.` are found by themselves; a domain with no Whois entry is listed all the same; a domain to renew soon turns the header to *Renew soon*, one not answering to *Site down*
- Optional DNS checks, in a section that folds and unfolds: DNS IP sensors (resolved or not, with the address) and Ping or other connectivity binary sensors (reachable or not)
- Click any row to open its Home Assistant history (more-info dialog)
- Detail button at the top right of the mini card: it switches to the full card and back; a click anywhere outside the card brings the compact view back
- The days left stay up to date: the card checks them every minute
- Visual editor in the dashboard UI for both cards (no YAML needed)
- Light and dark mode; English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek
- Single file, no external dependency

## Supported integrations

| Integration | What the cards show |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/cert_expiry.svg" alt="" width="16"> [Certificate Expiry](https://www.home-assistant.io/integrations/cert_expiry/) (built in) | One row per certificate: host name, expiry date, days left, valid / expiring / expired / invalid with its error. Found automatically through the entity registry |
| [Uptime Kuma](https://www.home-assistant.io/integrations/uptime_kuma/) (built in) | Its *Certificate days remaining* sensors are listed as certificates too, for the hosts Certificate Expiry does not watch. Found automatically through the entity registry |
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/whois.png" alt="" width="16"> [Whois](https://www.home-assistant.io/integrations/whois/) (built in) | One row per domain name, in a *Domain names* section: expiry date, registrar, days left, valid / expiring / expired. Found automatically through the entity registry (the *Days until expiration* sensor of each domain) |
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/dnsip.svg" alt="" width="16"> [DNS IP](https://www.home-assistant.io/integrations/dnsip/) (built in) | One DNS check per sensor: the resolved address, or *Not resolved*. Found automatically through the entity registry; the sensors of a domain name also give its *DNS ok* pill |
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/images/ping.svg" alt="" width="16"> [Ping](https://www.home-assistant.io/integrations/ping/) (built in), or any connectivity binary sensor | One DNS check per entity: *Reachable* or *Unreachable*. Listed by hand with `dns_entities` (a Ping sensor often tracks a phone or a computer, not a server). A Ping sensor of a domain name, or of its `www.`, is its answer |
| [Uptime Kuma](https://www.home-assistant.io/integrations/uptime_kuma/) (built in), [Scrape](https://www.home-assistant.io/integrations/scrape/), [RESTful](https://www.home-assistant.io/integrations/rest/) or [Template](https://www.home-assistant.io/integrations/template/) sensors | A domain name's answer (`answer`: a monitor up or down, an HTTP code), its response time (`response_time`) and its other records (`records`: an MX or TXT record a sensor holds) |

Any other timestamp sensor holding an expiry date can be listed with `entities`, and so can a sensor holding a number of days left.

## Prerequisites

Home Assistant 2024.8 or later, and the [Certificate Expiry integration](https://www.home-assistant.io/integrations/cert_expiry/) set up for each host to watch (**Settings → Devices & services → Add integration → Certificate Expiry**: host and port). The domain names need the [Whois integration](https://www.home-assistant.io/integrations/whois/), one entry per domain. The DNS checks need the [DNS IP integration](https://www.home-assistant.io/integrations/dnsip/) for each host name, or [Ping](https://www.home-assistant.io/integrations/ping/) sensors.

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-certificate-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to. The resource is `/local/community/ha-certificate-card/certificate-card.js`.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-certificate-card` — Type: **Dashboard**
3. Open **Certificate Card** and click **Install**
4. Clear your browser cache and refresh

### Manual

1. Download `certificate-card.js` and the `certificate-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-certificate-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → ⋮ → Resources** → Add resource:
   - URL: `/local/certificate-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

### Visual editor

Edit a dashboard, click **Add card** and search for **Certificate Card** or **Certificate Mini Card**. Every Certificate Expiry sensor is listed by default; pick some of them, hide others, set the thresholds, choose the sections to display and the language. The preview updates live, and options left at their default are kept out of the generated YAML.

### Minimal

```yaml
type: custom:certificate-card
```

```yaml
type: custom:certificate-mini-card
```

### Full options

```yaml
type: custom:certificate-card
title: Certificates
illustration: true
illustration_theme: auto
entities:
  - sensor.home_example_org_cert_expiry
  - entity: sensor.vpn_example_net_cert_expiry
    name: VPN
exclude:
  - sensor.old_example_com_cert_expiry
domain_entities:
  - sensor.example_org_days_until_expiration
domains:
  - domain: example.org
    records:
      - sensor.example_org_ipv4
      - entity: sensor.example_org_mx
        type: MX
    answer: sensor.example_org_http_status
    response_time: sensor.example_org_response_time
    auto_renew: false
  - domain: home.example.io
    answer: binary_sensor.home_example_io
show_domains: true
warning_days: 30
critical_days: 7
show_counts: true
show_date: true
only_problems: false
show_dns: true
dns_entities:
  - sensor.home_example_org_ipv4
  - binary_sensor.gateway
expand_dns: false
language: fr
```

```yaml
type: custom:certificate-mini-card
max_items: 3
warning_days: 30
critical_days: 7
show_domains: true
show_dns: true
zoom: true
language: fr
```

### Options reference

| Option | Card | Default | Description |
|---|---|---|---|
| `title` | both | Certificates (*Domain names* when only domain names are listed) | Card title |
| `illustration` | both | `true` | Animated illustrated header (certificate on the wall, padlock on the desk, following the status); `false` keeps a classic header |
| `animations` | both | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | both | `auto` | Header picture: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `show_title` | both | `true` | Show the title in the header (e.g. `false` under a section heading of your own) |
| `show_subtitle` | both | `true` | Show the next expiry under the title |
| `entities` | both | Every Certificate Expiry sensor | Certificates to list: entity ids, or `entity` / `name` pairs to rename a row. A timestamp sensor gives the expiry date, a numeric sensor the days left |
| `exclude` | both | — | Certificates or domain names to hide (with automatic discovery) |
| `show_domains` | both | `true` | Domain names watched by Whois (shown when there is at least one) |
| `domain_entities` | both | Every Whois *Days until expiration* sensor | Domain names to list: entity ids, or `entity` / `name` pairs |
| `domains` | both | — | YAML only. Domain names with their checks: `domain`, its Whois sensor (`entity`, else the Whois row of that name), `records` (entity ids or `entity` / `type` pairs: a DNS IP sensor, or a sensor holding a record; *DNS ok* or *MX missing*), `answer` (a binary sensor, or a sensor holding an HTTP code or up / down) `response_time` (a sensor in ms or s) and `auto_renew` (`false` shows *auto-renew off* on the row: Whois does not tell); `name` renames the row. A domain with no Whois sensor gets a row of its own. Without `records` / `answer`, the DNS IP sensors of the domain and a Ping or Uptime Kuma binary sensor of the domain or its `www.` are used |
| `warning_days` | both | `30` | Days left under which a certificate turns orange |
| `critical_days` | both | `7` | Days left under which a certificate turns red |
| `show_counts` | both | `true` | Valid / expiring / expired counters |
| `show_date` | both | `true` | Expiry date under each certificate (`false`: *in 18 days* instead) |
| `only_problems` | both | `false` | Only list the certificates and domain names that are expiring soon, expired or invalid |
| `show_dns` | both | `true` | DNS checks (shown when there is at least one) |
| `dns_entities` | both | Every DNS IP sensor | DNS checks to show: DNS IP sensors, Ping or other connectivity binary sensors; entity ids or `entity` / `name` pairs |
| `expand_dns` | both | `false` | DNS checks expanded when the card loads (click the section title to fold / unfold) |
| `max_items` | mini | `3` | Number of certificates and domain names listed, the soonest to expire first |
| `zoom` | mini | `true` | Detail button at the top right: switches to the full card and back (`false` removes it) |
| `language` | both | Auto | Force language: `en`, `fr`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` or `el` (auto-detects from HA settings) |

## Screenshots

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card.png" alt="card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-dark.png" alt="card dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card.png" alt="mini card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card-dark.png" alt="mini card dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card-zoom.png" alt="mini card zoomed in" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card-zoom-dark.png" alt="mini card zoomed in dark" width="400"> |

DNS checks expanded, with a Ping sensor (`dns_entities`, `expand_dns: true`):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-dns.png" alt="DNS checks" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-dns-dark.png" alt="DNS checks dark" width="400"> |

Domain names with their checks (`domains`): records, answer and response time, a domain without Whois not answering:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-domains.png" alt="domain names with their checks" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-domains-dark.png" alt="domain names with their checks dark" width="400"> |

Only certificates needing attention (`only_problems: true`, no counters, no DNS checks):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-problems.png" alt="only certificates needing attention" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-problems-dark.png" alt="only certificates needing attention dark" width="400"> |

### Animations

| Animation | Light | Dark |
|---|---|---|
| Folding DNS checks | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-dns.gif" alt="DNS checks folding and unfolding" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-dns-dark.gif" alt="DNS checks folding and unfolding dark" width="400"> |
| Certificate renewed | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-renewal.gif" alt="a certificate renewed" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/card-renewal-dark.gif" alt="a certificate renewed dark" width="400"> |
| Mini card detail button | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card-zoom.gif" alt="mini card switching to the full card and back" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-certificate-card/main/screenshots/mini-card-zoom-dark.gif" alt="mini card switching to the full card and back dark" width="400"> |

- `card-dns.gif` / `card-dns-dark.gif` — the DNS checks fold and unfold on a click on their title, with the chevron turning from right to down.
- `card-renewal.gif` / `card-renewal-dark.gif` — a certificate expiring in 4 days is renewed: its bar fills up, its badge turns green and the rows reorder by expiry.
- `mini-card-zoom.gif` / `mini-card-zoom-dark.gif` — the detail button switches the mini card to the full card and back.

## How it works

The cards read the Home Assistant entity registry: every sensor of the Certificate Expiry integration (platform `cert_expiry`) is a certificate, as is every *Certificate days remaining* sensor of Uptime Kuma (platform `uptime_kuma`) for a host Certificate Expiry does not watch, every *Days until expiration* sensor of Whois (platform `whois`) a domain name, every sensor of DNS IP (platform `dnsip`) a DNS check. Entity ids can therefore be in any language or renamed without breaking the cards. A row is named after its device — a Certificate Expiry device carries the host name — unless you give it a `name`.

A certificate's state is its expiry date. The days left are counted from now and checked every minute:

| Days left | Colour | Status |
|---|---|---|
| `warning_days` (30) or more | green | Valid |
| under `warning_days` | orange | Expiring soon |
| under `critical_days` (7) | red | Expiring soon |
| none left | red | Expired |
| any, but the integration reports the certificate invalid | red | Invalid, with its error |

The header shows the most urgent status: an expired certificate first, then an invalid one, one expiring soon (*Renew soon* for a domain name), a domain name not answering (*Site down*), then a domain name missing a record or a DNS check failing; a click on it opens that entity.

A domain name's checks: each record is there when its sensor holds a value (a DNS IP sensor resolves), missing when it is empty or *unknown* — the domain turns orange. Its answer is a binary sensor (on: up), or a sensor holding an HTTP code (2xx and 3xx: up) or *up* / *down*; not answering turns it red, with the time since it stopped (the entity's last change). The response time comes from `response_time`, or a Ping sensor's average round trip.

A DNS IP sensor holds the address the host name resolves to, and becomes *unknown* when it does not resolve: the card shows *Not resolved* in red. A binary sensor is *Reachable* when on, *Unreachable* when off.

## Development

```bash
npm install
npm run build        # bundles src/certificate-card.js into dist/certificate-card.js
npm run check        # builds and checks the card (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with mock data (scripts/mock-states.mjs) into screenshots/, PNG and animated GIF (needs ffmpeg)
```

The **Screenshots** workflow re-renders `screenshots/` on every pull request touching `src/`, `scripts/`, `images/` or `package-lock.json` (a Playwright/Chromium bump changes the rendering) and commits the refreshed captures onto the pull request's branch, so the README always matches the code. The captures are taken at a fixed date, so they only change when the cards do.

The source is split into ES modules under `src/` (entry `src/index.js`); `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from.

### Releasing

1. Bump `version` in `package.json`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-certificate-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog section as notes, and attaches `certificate-card.js` and its translation files

## Translations

The cards auto-detect the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (European) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Dates, days left and relative times (*in 4 days*) are formatted by the browser in the card's language. Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-certificate-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
