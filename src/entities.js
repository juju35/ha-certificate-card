// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------
import { DAY, OFF, now, thresholds } from "./helpers.js";

// `entities` / `dns_entities` items: an entity id, or { entity, name }.
export const items = (list) =>
  (Array.isArray(list) ? list : [])
    .map((i) => (typeof i === "string" ? { entity: i } : i && typeof i.entity === "string" ? { entity: i.entity, name: i.name } : null))
    .filter(Boolean);

// Entities of an integration, from the entity registry (whatever their ids and the language), in the given domain.
// The registry scan is kept per registry object (Home Assistant replaces it only when the registry changes): the card
// looks its entities up on every state change, which should not walk thousands of entries each time.
export const platformCache = new WeakMap();
export const byPlatform = (hass, platform, domain) => {
  const reg = hass?.entities;
  if (!reg) return [];
  let cache = platformCache.get(reg);
  if (!cache) platformCache.set(reg, (cache = new Map()));
  const key = `${platform}|${domain}`;
  let ids = cache.get(key);
  if (!ids) {
    ids = Object.values(reg)
      .filter((e) => e.platform === platform && e.entity_id.startsWith(`${domain}.`) && !e.hidden)
      .map((e) => e.entity_id)
      .sort();
    cache.set(key, ids);
  }
  return ids.filter((id) => hass.states?.[id]);
};

// The Uptime Kuma "certificate days remaining" sensors (platform `uptime_kuma`, translation key `cert_days_remaining`), from
// the entity registry. A monitor with no HTTPS certificate reports unknown: it is left out.
export const uptimeKumaCerts = (hass) =>
  byPlatform(hass, "uptime_kuma", "sensor").filter((id) => hass.entities?.[id]?.translation_key === "cert_days_remaining" && hass.states?.[id]?.state !== "unknown");

// The certificates the card lists: `entities` when set, else every Certificate Expiry sensor (from the registry,
// else by its entity id when the registry is not there) and every Uptime Kuma certificate sensor of a host that has no
// Certificate Expiry sensor, minus `exclude`.
export const findCerts = (hass, config = {}) => {
  const exclude = new Set(Array.isArray(config.exclude) ? config.exclude : []);
  let list = items(config.entities);
  if (!list.length) {
    let ids = byPlatform(hass, "cert_expiry", "sensor");
    if (!ids.length && !hass?.entities)
      ids = Object.keys(hass?.states || {})
        .filter((id) => /^sensor\..*cert_expiry/.test(id))
        .sort();
    const hosts = new Set(ids.map((id) => hostOf(hass, id)));
    const kuma = uptimeKumaCerts(hass).filter((id) => {
      const host = hostOf(hass, id);
      if (hosts.has(host)) return false;
      hosts.add(host);
      return true;
    });
    list = [...ids, ...kuma].map((entity) => ({ entity }));
  }
  return list.filter((i) => !exclude.has(i.entity));
};

// The domain names: `domain_entities` when set, else every Whois "days until expiration" sensor (enabled by default,
// it carries the expiry date and the registrar as attributes), minus `exclude`. The registry gives its translation key;
// without it, the Whois sensor holding a number of days is the one.
export const isWhoisExpiry = (hass, id) => {
  const tk = hass.entities?.[id]?.translation_key;
  return tk ? tk === "days_until_expiration" : hass.states?.[id]?.attributes?.unit_of_measurement === "d";
};
// `domains` (YAML): a domain name with its checks — `domain`, its Whois sensor (`entity`, else the Whois row of that
// name), `records` (entity ids or { entity, type }: a DNS IP sensor, a sensor holding a record), `answer` (a binary
// sensor, or a sensor holding an HTTP code or up / down) and `response_time` (a sensor in ms or s). A domain with no
// Whois sensor is listed all the same.
export const domainItems = (config) =>
  (Array.isArray(config?.domains) ? config.domains : [])
    .filter((d) => d && typeof d === "object" && (typeof d.domain === "string" || typeof d.entity === "string"))
    .map((d) => ({
      domain: typeof d.domain === "string" ? d.domain.trim().toLowerCase() : null,
      entity: typeof d.entity === "string" ? d.entity : null,
      name: typeof d.name === "string" ? d.name : undefined,
      records: (Array.isArray(d.records) ? d.records : d.records ? [d.records] : [])
        .map((r) => (typeof r === "string" ? { entity: r } : r && typeof r.entity === "string" ? { entity: r.entity, type: typeof r.type === "string" ? r.type : undefined } : null))
        .filter(Boolean),
      answer: typeof d.answer === "string" ? d.answer : null,
      response_time: typeof d.response_time === "string" ? d.response_time : null,
      auto_renew: typeof d.auto_renew === "boolean" ? d.auto_renew : null,
    }));

// The host an entity watches: its device's name (a DNS IP, Ping or Whois device is named after its host), else its
// friendly name's first word, in lower case.
export const hostOf = (hass, id) => {
  const reg = hass?.entities?.[id];
  const dev = reg?.device_id ? hass.devices?.[reg.device_id] : null;
  const name = dev?.name_by_user || dev?.name || hass?.states?.[id]?.attributes?.friendly_name || "";
  return String(name).trim().split(/\s+/)[0].toLowerCase();
};

// Checks found by themselves for a domain without `records` / `answer`: its DNS IP sensors (the domain itself), and
// a Ping or Uptime Kuma binary sensor of the domain or its www.
export const autoChecks = (hass, domain) => {
  if (!domain) return { records: [], answer: null };
  const records = byPlatform(hass, "dnsip", "sensor")
    .filter((id) => hostOf(hass, id) === domain)
    .map((entity) => ({ entity }));
  const answer =
    ["ping", "uptime_kuma"].flatMap((p) => byPlatform(hass, p, "binary_sensor")).find((id) => [domain, `www.${domain}`].includes(hostOf(hass, id))) ?? null;
  return { records, answer };
};

export const findDomains = (hass, config = {}) => {
  if (config.show_domains === false) return [];
  const exclude = new Set(Array.isArray(config.exclude) ? config.exclude : []);
  let list = items(config.domain_entities);
  if (!list.length)
    list = byPlatform(hass, "whois", "sensor")
      .filter((id) => isWhoisExpiry(hass, id))
      .map((entity) => ({ entity }));
  const extra = domainItems(config);
  const used = new Set();
  const out = list
    .filter((i) => !exclude.has(i.entity))
    .map((i) => {
      const domain = nameOf(hass, i).toLowerCase();
      const k = extra.findIndex((d, n) => !used.has(n) && (d.entity === i.entity || (!d.entity && d.domain === domain)));
      const d = k >= 0 ? extra[k] : null;
      if (d) used.add(k);
      return withChecks(hass, { ...i, name: i.name ?? d?.name, type: "domain", domain: d?.domain || domain }, d);
    });
  // The `domains` with no Whois row: a row of their own, its expiry from `entity` when it has one.
  extra.forEach((d, n) => {
    if (used.has(n) || (d.entity && exclude.has(d.entity))) return;
    out.push(withChecks(hass, { entity: d.entity, name: d.name ?? d.domain ?? undefined, type: "domain", domain: d.domain }, d));
  });
  return out;
};

// A domain row's checks: those of `domains`, else the ones found by themselves.
export const withChecks = (hass, item, d) => {
  const auto = autoChecks(hass, item.domain);
  return {
    ...item,
    records: d?.records?.length ? d.records : auto.records,
    answer: d?.answer ?? auto.answer,
    response_time: d?.response_time ?? null,
    auto_renew: d?.auto_renew ?? null,
  };
};

// The entities of a domain row besides its expiry: what the render depends on.
export const domainEntities = (d) => [...(d.records || []).map((r) => r.entity), d.answer, d.response_time].filter(Boolean);

// The DNS checks minus the records already shown on a domain's row.
export const withoutDomainRecords = (dns, domains) => {
  const used = new Set(domains.flatMap((d) => (d.records || []).map((r) => r.entity)));
  return dns.filter((i) => !used.has(i.entity));
};

// The DNS checks: `dns_entities` when set, else every DNS IP sensor.
export const findDns = (hass, config = {}) => {
  if (config.show_dns === false) return [];
  const list = items(config.dns_entities);
  return list.length ? list : byPlatform(hass, "dnsip", "sensor").map((entity) => ({ entity }));
};

export const SUFFIX = /\s*[-–·:]?\s*(cert(ificate)?\s*expiry(\s*timestamp)?|certificate expiration|expiration du certificat)\s*$/i;

// Name of a row: `name` of the item, else the device name (a Certificate Expiry device is named after the host, a DNS
// IP device after the host name), else the friendly name without its "Cert expiry" suffix.
export const nameOf = (hass, item) => {
  if (item.name) return item.name;
  const reg = hass?.entities?.[item.entity];
  const dev = reg?.device_id ? hass.devices?.[reg.device_id] : null;
  const devName = dev?.name_by_user || dev?.name;
  if (devName) return devName;
  const fn = hass?.states?.[item.entity]?.attributes?.friendly_name;
  return fn?.replace(SUFFIX, "").trim() || fn || item.entity;
};

// A date attribute ("2027-06-12T10:00:00", no time zone with Whois: UTC), as ms, or NaN.
export const parseDate = (v) => (typeof v === "string" && v ? Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) || !v.includes("T") ? v : `${v}Z`) : Number.NaN);

// One certificate or domain name: { entity, name, type, cls (ok, warn, crit, idle), kind, expiry (ms), left (ms), error,
// registrar }. A timestamp sensor gives the expiry date; a numeric sensor (Whois, an older "days left" sensor) the days
// left, or the exact date when it carries it (`expires`).
export const certInfo = (hass, config, item, at = now()) => {
  const info = expiryInfo(hass, config, item, at);
  return item.type === "domain" ? domainInfo(hass, item, info, at) : info;
};
export const expiryInfo = (hass, config, item, at) => {
  const s = item.entity ? hass?.states?.[item.entity] : null;
  const base = { entity: item.entity, name: item.entity ? nameOf(hass, item) : item.name || item.domain || "", type: item.type || "cert", expiry: null, left: null, error: null, registrar: null };
  // A domain of `domains` with no Whois sensor: no expiry, its checks only.
  if (!item.entity) return { ...base, cls: "idle", kind: "unchecked" };
  if (!s || OFF.has(s.state)) return { ...base, cls: "idle", kind: s?.state === "unknown" ? "unknown" : "unavailable" };
  const a = s.attributes || {};
  let expiry = Date.parse(s.state);
  if (!Number.isFinite(expiry) || /^-?\d+(\.\d+)?$/.test(s.state)) {
    const days = Number.parseFloat(s.state);
    if (!Number.isFinite(days)) return { ...base, cls: "idle", kind: "unknown" };
    const exact = parseDate(a.expires);
    expiry = Number.isFinite(exact) ? exact : at + days * DAY;
  }
  const left = expiry - at;
  const [warn, crit] = thresholds(config);
  const info = { ...base, expiry, left, registrar: typeof a.registrar === "string" && a.registrar ? a.registrar : null };
  if (a.is_valid === false) return { ...info, cls: "crit", kind: "invalid", error: a.error || null };
  if (left <= 0) return { ...info, cls: "crit", kind: "expired" };
  if (left < crit * DAY) return { ...info, cls: "crit", kind: "expiring" };
  if (left < warn * DAY) return { ...info, cls: "warn", kind: "expiring" };
  return { ...info, cls: "ok", kind: "valid" };
};

// One record of a domain: resolved (ok) or missing (crit), with its type (A, AAAA, MX…: given, the DNS IP sensor's
// query type, or A / AAAA from its name).
export const recordInfo = (hass, r) => {
  const d = dnsInfo(hass, r);
  const a = hass?.states?.[r.entity]?.attributes || {};
  const type = r.type || (typeof a.querytype === "string" && a.querytype) || (/ipv6|aaaa/i.test(`${r.entity} ${a.friendly_name || ""}`) ? "AAAA" : "A");
  return { entity: r.entity, type: String(type).toUpperCase(), cls: d.cls };
};

// Whether the domain answers: a binary sensor (on: up), or a sensor holding an HTTP code (2xx, 3xx: up) or up / down;
// its response time (ms; a sensor in s is converted), and since when it is down.
export const answerInfo = (hass, item) => {
  const s = item.answer ? hass?.states?.[item.answer] : null;
  if (!s || OFF.has(s.state)) return null;
  const st = String(s.state).toLowerCase();
  let up = null;
  let code = null;
  if (item.answer.startsWith("binary_sensor.")) up = st === "on" ? true : st === "off" ? false : null;
  else if (/^\d{3}$/.test(st)) {
    code = Number(st);
    up = code >= 200 && code < 400;
  } else if (["up", "online", "ok", "connected"].includes(st)) up = true;
  else if (["down", "offline", "error", "disconnected", "unreachable"].includes(st)) up = false;
  if (up === null) return null;
  const t = item.response_time ? hass.states?.[item.response_time] : null;
  let ms = t && !OFF.has(t.state) ? Number.parseFloat(t.state) : Number.parseFloat(s.attributes?.round_trip_time_avg);
  if (t && /^s$/i.test(t.attributes?.unit_of_measurement || "")) ms *= 1000;
  const since = Date.parse(s.last_changed);
  return { up, code, ms: up && Number.isFinite(ms) ? Math.round(ms) : null, since: !up && Number.isFinite(since) ? since : null };
};

// A domain's row: its expiry (`info`) and its checks. A missing record turns it orange, no answer red; with no expiry
// and no check it stays grey.
export const domainInfo = (hass, item, info) => {
  const records = (item.records || []).map((r) => recordInfo(hass, r)).filter((r) => r.cls !== "idle");
  const answer = answerInfo(hass, item);
  const missing = records.filter((r) => r.cls === "crit").map((r) => r.type);
  const rank = { idle: 0, ok: 1, warn: 2, crit: 3 };
  let cls = info.kind === "unchecked" ? (records.length || answer ? "ok" : "idle") : info.cls;
  if (missing.length && rank[cls] < rank.warn) cls = "warn";
  if (answer && !answer.up) cls = "crit";
  // expCls: the colour of the expiry alone (the icon and the days left), whatever the checks say.
  return {
    ...info,
    cls,
    expCls: info.kind === "unchecked" ? "idle" : info.cls,
    domain: item.domain,
    records,
    missing: [...new Set(missing)],
    answer,
    autoRenew: item.auto_renew ?? null,
    checked: records.length > 0 || !!answer,
  };
};

// Soonest expiry first; certificates with no date (unavailable, unknown) last, by name.
export const sortCerts = (certs) =>
  [...certs].sort((a, b) => (a.expiry ?? Number.POSITIVE_INFINITY) - (b.expiry ?? Number.POSITIVE_INFINITY) || a.name.localeCompare(b.name));

// One DNS check: a sensor (DNS IP) holds the resolved address, empty (unknown) when the name does not resolve; a
// binary sensor (Ping, connectivity) is on when the host answers.
export const dnsInfo = (hass, item) => {
  const s = hass?.states?.[item.entity];
  const base = { entity: item.entity, name: nameOf(hass, item), value: null };
  if (!s || s.state === "unavailable") return { ...base, cls: "idle", kind: "state_unavailable" };
  if (item.entity.startsWith("binary_sensor.")) {
    if (s.state === "on") return { ...base, cls: "ok", kind: "reachable" };
    if (s.state === "off") return { ...base, cls: "crit", kind: "unreachable" };
    return { ...base, cls: "idle", kind: "state_unknown" };
  }
  if (s.state === "unknown" || s.state === "") return { ...base, cls: "crit", kind: "not_resolved" };
  return { ...base, cls: "ok", kind: "resolved", value: s.state };
};

// Overall status: the chip of the header and the tint of its icon, with the row it opens.
export const summary = (certs, dns) => {
  const first = (pred) => certs.find(pred);
  const pick = (cert, cls, key) => ({ cls, key, entity: cert?.entity });
  const expired = first((c) => c.kind === "expired");
  if (expired) return pick(expired, "crit", "expired");
  const invalid = first((c) => c.kind === "invalid");
  if (invalid) return pick(invalid, "crit", "invalid");
  // What expires soon (a domain name to renew), then a domain that does not answer, then one missing a record.
  const soon = first((c) => c.kind === "expiring");
  if (soon) return pick(soon, soon.cls, soon.type === "domain" ? "renew_soon" : "expiring");
  const down = first((c) => c.answer && !c.answer.up);
  if (down) return pick(down, "crit", "site_down");
  const noRecord = first((c) => c.missing?.length);
  if (noRecord) return pick(noRecord, "warn", "dns_issue");
  const dnsBad = dns.find((d) => d.cls === "crit");
  if (dnsBad) return { cls: "warn", key: "dns_issue", entity: dnsBad.entity };
  const valid = first((c) => c.kind === "valid");
  if (valid) return pick(valid, "ok", "all_valid");
  const answering = first((c) => c.answer?.up);
  if (answering) return pick(answering, "ok", "all_ok");
  // DNS checks only: all answering.
  if (!certs.length && dns.length && dns.every((d) => d.cls === "ok")) return { cls: "ok", key: "all_ok", entity: dns[0].entity };
  const allUnknown = certs.length > 0 && certs.every((c) => c.kind === "unknown");
  return { cls: "idle", key: allUnknown ? "state_unknown" : "state_unavailable", entity: (certs[0] || dns[0])?.entity };
};

export const problem = (c) => c.cls === "crit" || c.cls === "warn";

// ---------------------------------------------------------------------------
// Illustrated header: a notary's office, framed certificates over a desk with a padlock, at the right of a 90 px banner
// (a 230 × 80 picture above a 10 px floor strip, edge to edge). The left of the banner is plain wall: the icon, the
// title and the status sit there, and the picture fades in after them (fitScene). The picture follows the overall status (the padlock and the icon take its colour:
// green, amber, red or grey):
// - valid: green seals, sparkles;
// - expiring (expiring soon, DNS issue): an amber seal, an hourglass on the desk, its sand running;
// - expired (expired, invalid): the padlock open, the certificate askew with a red seal and stamp on it;
// - idle (unknown, unavailable): grey padlock and seals, nothing moves.
// ---------------------------------------------------------------------------

export const DEFAULTS = { illustration: true, animations: true, illustration_theme: "auto" };
export const opt = (config, key) => config?.[key] ?? DEFAULTS[key];

// Night picture: forced by illustration_theme, else Home Assistant's dark mode alone (a light theme keeps the day
// picture after sunset).
export const isNight = (hass, config) => {
  const theme = opt(config, "illustration_theme");
  if (theme === "night") return true;
  if (theme === "day") return false;
  return !!hass?.themes?.darkMode;
};

// A four-pointed sparkle centred on (x, y).
export const sparkle = (x, y, r, cls) =>
  `<path class="cc-spark ${cls}" d="M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z"/>`;

// The hourglass standing on the desk (expiring soon): sand running from the top bulb to the bottom one.
export const hourglass = (uid) => `<g class="cc-hourglass" transform="translate(317 62) scale(1.1)">
    <clipPath id="cc-top-${uid}"><path d="M-5 -21H5L0.6 -12.2H-0.6Z"/></clipPath>
    <clipPath id="cc-bot-${uid}"><path d="M-0.6 -11.8H0.6L5 -3H-5Z"/></clipPath>
    <path class="cc-glass" d="M-5.4 -21.6H5.4L0.8 -12L5.4 -2.4H-5.4L-0.8 -12Z"/>
    <g clip-path="url(#cc-top-${uid})"><rect class="cc-sand cc-sand-top" x="-6" y="-21" width="12" height="9"/></g>
    <g clip-path="url(#cc-bot-${uid})"><rect class="cc-sand cc-sand-bot" x="-6" y="-12" width="12" height="9"/></g>
    <path class="cc-stream" d="M0 -12.4V-3.4"/>
    <rect class="cc-wood" x="-7" y="-24" width="14" height="2.4" rx=".8"/><rect class="cc-wood" x="-7" y="-2.4" width="14" height="2.4" rx=".8"/>
    <path class="cc-post" d="M-6 -21.6V-2.4M6 -21.6V-2.4"/>
  </g>`;

// The picture shown for a status key of summary().
export const sceneKind = (key) =>
  ({ all_valid: "valid", all_ok: "valid", expiring: "expiring", renew_soon: "expiring", dns_issue: "expiring", expired: "expired", invalid: "expired", site_down: "expired" })[key] ?? "idle";

// The whole picture, 230 × 80 (x 200 to 430): three framed certificates over a notary's desk with a letter, a wax stamp, the
// padlock and a lamp. The third certificate follows the status. `uid` keeps each card's clip paths and gradients apart on a page with
// several cards.
export const certSceneSvg = (kind, uid) => {
  const crit = kind === "expired";
  const tone = { valid: "ok", expiring: "soon", expired: "bad" }[kind] ?? "none";
  const mark = { ok: "M-2 0l1.5 1.5l3 -3", soon: "M0 -2.6v3M0 2.6v.1", bad: "M-2 -2l4 4M2 -2l-4 4", none: "M-1.6 0h3.2" };
  const frame = (x, w, h, seal) =>
    `<rect class="cc-wood" x="${x}" y="6" width="${w}" height="${h}" rx="1.5"/><rect class="cc-paper" x="${x + 3}" y="9" width="${w - 6}" height="${h - 6}"/>` +
    `<path class="cc-head" d="M${x + 8} 15H${x + w - 8}"/><path class="cc-lines" d="M${x + 8} 20H${x + w - 14}M${x + 8} 24H${x + w - 18}"/>` +
    `<g class="cc-s-${seal}" transform="translate(${x + w - 11} ${h - 5})"><path class="cc-ribbon" d="M-3 3l-1 7l4 -2l4 2l-1 -7Z"/><circle class="cc-seal" r="4.5"/><path class="cc-mark" d="${mark[seal]}"/></g>`;
  const rest = tone === "none" ? "none" : "ok";
  // Open padlock: the shackle lifted and swung out on its right leg.
  const shackle = crit
    ? `<g class="cc-open"><path class="cc-shackle" d="M343 43v-6a6 6 0 0 1 12 0v3" transform="rotate(-20 355 43)"/></g>`
    : `<path class="cc-shackle" d="M343 44v-6a6 6 0 0 1 12 0v6"/>`;
  return `<svg class="cc-scene" viewBox="200 0 230 80" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
    <rect class="cc-panel" x="200" y="54" width="230" height="26"/><path class="cc-panels" d="M200 54H430M228 58v18M268 58v18M308 58v18M348 58v18M388 58v18"/>
    ${frame(226, 44, 34, rest)}${frame(278, 44, 34, rest)}
    <g class="cc-frame">${frame(332, 46, 36, tone)}${crit ? '<g class="cc-stamp" transform="translate(350 21) rotate(-14)"><circle r="8"/><path d="M-3.6 -3.6L3.6 3.6M3.6 -3.6L-3.6 3.6"/></g>' : ""}</g>
    <rect class="cc-desk" x="236" y="62" width="176" height="5" rx="1"/><rect class="cc-desk-b" x="244" y="67" width="160" height="13"/>
    <path class="cc-paper" d="M262 62l22 -5l20 3l-22 5Z"/><path class="cc-lines" d="M270 60l16 -3M273 61.5l16 -3"/><circle cx="294" cy="60" r="3" fill="#c92a2a"/>
    ${kind === "expiring" ? hourglass(uid) : '<rect x="312" y="52" width="9" height="10" rx="1" fill="#a87447"/><circle cx="316.5" cy="49" r="4.5" fill="#8a5a34"/><rect x="310" y="60" width="13" height="2.5" rx="1" fill="#c92a2a"/>'}
    <path class="cc-brass" d="M392 61V41"/><rect x="384" y="60" width="17" height="3" rx="1" fill="#c9a227"/><defs><radialGradient id="cc-light-${uid}"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs><ellipse class="cc-light" cx="392" cy="46" rx="28" ry="20" fill="url(#cc-light-${uid})"/><path class="cc-shade" d="M378 42q0 -10 14 -10t14 10Z"/>
    <g class="cc-lock">${shackle}<rect class="cc-body" x="338" y="43" width="22" height="19" rx="3"/><rect class="cc-shine" x="340.5" y="45" width="3" height="14" rx="1.5"/><circle class="cc-hole" cx="349" cy="51" r="2.2"/><rect class="cc-hole" x="348" y="51.5" width="2" height="5" rx="1"/></g>
    ${kind === "valid" ? `${sparkle(366, 45, 5, "s1")}${sparkle(332, 47, 3.6, "s2")}${sparkle(274, 11, 3.4, "s3")}${sparkle(327, 14, 3.8, "s2")}` : ""}
  </svg>`;
};

// The banner: wall colour, floor strip, the picture's colours and animations, day and night.
export const SCENE_STYLE = `
  .banner { position: relative; overflow: hidden; height: 90px; --g: 10px; color: #10283f; background: linear-gradient(180deg, #e7efe9, #cbdad0);
            --lock: #2f9e50; }
  .banner.night { color: #fff; background: linear-gradient(180deg, #22342c, #2e463b); }
  .banner.st-warn { --lock: #f5a623; } .banner.st-crit { --lock: #e5484d; } .banner.st-idle { --lock: #9aa3ae; }
  .night.st-idle { --lock: #6f7887; }
  /* The floor: a 10 px strip under the whole banner, edge to edge. */
  .ground { position: absolute; left: 0; right: 0; bottom: 0; height: var(--g); background: repeating-linear-gradient(90deg, #c79a6b 0 40px, #a57a4e 40px 41px); box-shadow: inset 0 1px 0 #a57a4e; }
  .night .ground { background: repeating-linear-gradient(90deg, #5b4130 0 40px, #43301f 40px 41px); box-shadow: inset 0 1px 0 #6b4d3a; }
  .cc-scene { position: absolute; right: 0; bottom: var(--g); height: calc(100% - var(--g)); width: 230px; overflow: visible;
              -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px)); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px)); }
  .cc-wood { fill: #8a6038; } .night .cc-wood { fill: #6b4a30; }
  .cc-paper { fill: #fffaf0; } .night .cc-paper { fill: #cfc9bb; }
  .cc-head { stroke: #59636f; stroke-width: 1.5; stroke-linecap: round; }
  .cc-lines { stroke: #b9b3a4; stroke-width: 1.1; stroke-linecap: round; fill: none; } .night .cc-lines { stroke: #9a9484; }
  .cc-panel { fill: #b98a5c; } .night .cc-panel { fill: #5b4130; } .cc-panels { stroke: #94693f; stroke-width: 1; fill: none; } .night .cc-panels { stroke: #43301f; }
  .cc-desk { fill: #7a4e2c; } .cc-desk-b { fill: #5f3b20; } .night .cc-desk { fill: #3d2a1a; } .night .cc-desk-b { fill: #2e2014; }
  .cc-brass { stroke: #c9a227; stroke-width: 2.4; } .cc-shade { fill: #2f8f5a; } .night .cc-shade { fill: #25794c; }
  .cc-light { opacity: .5; } .night .cc-light { opacity: .7; }
  .cc-ribbon { fill: #23853f; } .cc-seal { fill: #2fae54; } .cc-mark { fill: none; stroke: #fff; stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }
  .cc-s-soon .cc-ribbon { fill: #b35a00; } .cc-s-soon .cc-seal { fill: #f08c1a; }
  .cc-s-bad .cc-ribbon { fill: #b2272a; } .cc-s-bad .cc-seal { fill: #e5383b; }
  .cc-s-none .cc-ribbon { fill: #7d8794; } .cc-s-none .cc-seal { fill: #9aa3ae; }
  .cc-body { fill: var(--lock); } .cc-shackle { fill: none; stroke: var(--lock); stroke-width: 3; }
  .cc-shine { fill: #fff; opacity: .22; } .cc-hole { fill: #fff; } .night .cc-hole { fill: #f1f3f6; }
  .cc-spark { fill: #f5b400; transform-box: fill-box; transform-origin: center; animation: cc-twinkle 2.4s ease-in-out infinite; }
  .cc-spark.s2 { animation-delay: -.8s; } .cc-spark.s3 { animation-delay: -1.6s; }
  .night .cc-spark { fill: #ffd54f; }
  /* Expiring soon: the hourglass's sand runs down, again and again. */
  .cc-glass { fill: rgba(255,255,255,.55); stroke: #8e97a3; stroke-width: .6; } .night .cc-glass { fill: rgba(255,255,255,.08); stroke: #7d879a; }
  .cc-post { stroke: #8a6646; stroke-width: 1; } .cc-sand { fill: #f5a623; }
  .cc-sand-top { transform-box: fill-box; transform-origin: 50% 100%; animation: cc-empty 4s linear infinite; }
  .cc-sand-bot { transform-box: fill-box; transform-origin: 50% 100%; animation: cc-fill 4s linear infinite; }
  .cc-stream { stroke: #f5a623; stroke-width: .8; stroke-dasharray: 1.4 1.2; animation: cc-run .5s linear infinite; }
  /* Expired: the certificate hangs askew, its red stamp pulsing; the open shackle wobbles. */
  .cc-frame { transform-box: view-box; transform-origin: 354px 6px; }
  .sc-expired .cc-frame { transform: rotate(5deg); }
  .cc-stamp circle { fill: rgba(229,72,77,.1); stroke: #e5484d; stroke-width: 1.6; }
  .cc-stamp path { stroke: #e5484d; stroke-width: 2; stroke-linecap: round; }
  .cc-stamp { animation: cc-pulse 2.4s ease-in-out infinite; }
  .cc-open { transform-box: view-box; transform-origin: 355px 43px; animation: cc-wobble 3s ease-in-out infinite; }
  @keyframes cc-twinkle { 0%, 100% { transform: scale(.55); opacity: .45; } 50% { transform: scale(1); opacity: 1; } }
  @keyframes cc-empty { from { transform: scaleY(1); } to { transform: scaleY(.08); } }
  @keyframes cc-fill { from { transform: scaleY(.08); } to { transform: scaleY(1); } }
  @keyframes cc-run { to { stroke-dashoffset: -2.6; } }
  @keyframes cc-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }
  @keyframes cc-wobble { 0%, 70%, 100% { transform: rotate(0); } 80% { transform: rotate(-6deg); } 90% { transform: rotate(3deg); } }
  /* The text on the wall, left of the picture: the round icon (status colour), the title, the next expiry, the status. */
  .htext { position: absolute; z-index: 1; left: 12px; top: 6px; bottom: calc(var(--g) + 4px); right: calc(min(200px, 56%) + 4px);
           display: flex; align-items: center; gap: 10px; min-width: 0; }
  .htext .titles { flex: 1 1 auto; display: flex; flex-direction: column; align-items: flex-start; gap: 1px; min-width: 0; }
  .htext .titles > * { max-width: 100%; }
  .banner .logo { position: relative; background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 22%, transparent); }
  .banner.night .logo { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
  .banner.night .logo.idle { color: #9aa3ae; }
  .htext .name { font-size: 16px; font-weight: 500; }
  .htext .sub { color: #3d5670; }
  .night .htext .sub { color: rgba(255,255,255,.78); }
  .banner .chip { line-height: 16px; overflow: hidden; background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
  .banner.night .chip { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
  .banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; margin: 0; width: 24px; height: 24px; border-radius: 50%; color: #33506b;
                  background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
  .banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
  .banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
  .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
  .banner + .content { padding-top: 12px; }
  /* Narrow card: no room for the picture beside the text, the wall and the floor stay. */
  @container (max-width: 299px) { .cc-scene { display: none; } .htext { right: 36px; } }
`;

// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
export const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".cc-scene")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const from = Math.round(Math.min(Math.max(end - box.left - 4, 0), box.width * limit));
  banner.style.setProperty("--sf0", `${from}px`);
  banner.style.setProperty("--sf1", `${from + Math.round(box.width * 0.15)}px`);
};
