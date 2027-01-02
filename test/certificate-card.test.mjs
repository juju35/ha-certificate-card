import assert from "node:assert/strict";
import { test } from "node:test";
import { devices, entities, NOW, states } from "../scripts/mock-states.mjs";
import { load } from "./load.mjs";

const { findCerts, findDomains, findDns, certInfo, dnsInfo, sortCerts, summary, nameOf, thresholds, fmtLeft, fmtWhen, fmtFor, fmtLong, withoutDomainRecords, CertificateCard, CertificateMiniCard } = load(
  "certificate-card.js",
  ["findCerts", "findDomains", "findDns", "certInfo", "dnsInfo", "sortCerts", "summary", "nameOf", "thresholds", "fmtLeft", "fmtWhen", "fmtFor", "fmtLong", "withoutDomainRecords", "CertificateCard", "CertificateMiniCard"]
);

const DAY = 864e5;
// Objects built in the card's vm context have another Object prototype: compared as plain data.
const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, msg);
const hass = (over = {}) => ({ states, entities, devices, language: "en", locale: { language: "en" }, config: { time_zone: "UTC" }, ...over });
const iso = (days) => new Date(NOW + days * DAY).toISOString();
const one = (state, attributes = {}) => ({
  states: { "sensor.x": { entity_id: "sensor.x", state, attributes: { friendly_name: "example.org Cert expiry", ...attributes } } },
});
const info = (state, attributes, config = {}) => certInfo(one(state, attributes), config, { entity: "sensor.x" }, NOW);

test("discovery: every Certificate Expiry sensor from the registry, whatever its entity id", () => {
  const ids = findCerts(hass()).map((i) => i.entity);
  assert.equal(ids.length, 6);
  assert.ok(ids.every((id) => entities[id].platform === "cert_expiry"));
});

test("discovery: entities, exclude and the entity id fallback without a registry", () => {
  same(
    findCerts(hass(), { entities: ["sensor.a", { entity: "sensor.b", name: "B" }, 3, null] }),
    [{ entity: "sensor.a" }, { entity: "sensor.b", name: "B" }]
  );
  const ex = Object.keys(entities).find((id) => id.startsWith("sensor.vpn"));
  assert.ok(!findCerts(hass(), { exclude: [ex] }).some((i) => i.entity === ex));
  const bare = { states: { "sensor.cert_expiry_timestamp_example_org": { state: iso(10), attributes: {} }, "sensor.other": { state: "1", attributes: {} } } };
  same(findCerts(bare).map((i) => i.entity), ["sensor.cert_expiry_timestamp_example_org"]);
});

test("discovery: the registry scan follows a new registry, and the states of the same one", () => {
  const reg = { "sensor.a": { entity_id: "sensor.a", platform: "cert_expiry" } };
  const st = { "sensor.a": { state: iso(10), attributes: {} } };
  same(findCerts({ entities: reg, states: st }).map((i) => i.entity), ["sensor.a"]);
  // Same registry, entity gone from the states: not listed.
  same(findCerts({ entities: reg, states: {} }), []);
  // A new registry object (an entity added): scanned again.
  const reg2 = { ...reg, "sensor.b": { entity_id: "sensor.b", platform: "cert_expiry" } };
  const st2 = { ...st, "sensor.b": { state: iso(20), attributes: {} } };
  same(findCerts({ entities: reg2, states: st2 }).map((i) => i.entity), ["sensor.a", "sensor.b"]);
});

test("discovery: Uptime Kuma certificate sensors, except unknown ones and hosts already in Certificate Expiry", () => {
  const e = (id, platform, translation_key, device_id) => ({ entity_id: id, platform, translation_key, device_id });
  const reg = {
    "sensor.a": e("sensor.a", "cert_expiry", undefined, "d1"),
    "sensor.k_a": e("sensor.k_a", "uptime_kuma", "cert_days_remaining", "d2"),
    "sensor.k_b": e("sensor.k_b", "uptime_kuma", "cert_days_remaining", "d3"),
    "sensor.k_none": e("sensor.k_none", "uptime_kuma", "cert_days_remaining", "d4"),
    "sensor.k_rt": e("sensor.k_rt", "uptime_kuma", "response_time", "d3"),
  };
  const st = {
    "sensor.a": { state: iso(10), attributes: {} },
    "sensor.k_a": { state: "40", attributes: {} },
    "sensor.k_b": { state: "60", attributes: {} },
    "sensor.k_none": { state: "unknown", attributes: {} },
    "sensor.k_rt": { state: "12", attributes: {} },
  };
  const devices = { d1: { name: "a.example.org" }, d2: { name: "a.example.org" }, d3: { name: "b.example.org" }, d4: { name: "c.example.org" } };
  same(findCerts({ entities: reg, states: st, devices }).map((i) => i.entity), ["sensor.a", "sensor.k_b"]);
  same(findCerts({ entities: reg, states: st, devices }, { exclude: ["sensor.k_b"] }).map((i) => i.entity), ["sensor.a"]);
});

test("discovery: DNS IP sensors by default, dns_entities by hand, none with show_dns: false", () => {
  assert.equal(findDns(hass()).length, 3);
  same(findDns(hass(), { dns_entities: ["binary_sensor.passerelle"] }), [{ entity: "binary_sensor.passerelle" }]);
  same(findDns(hass(), { show_dns: false }), []);
});

test("names: item name, then device name, then the friendly name without its suffix", () => {
  const id = Object.keys(entities).find((i) => i.startsWith("sensor.nas"));
  assert.equal(nameOf(hass(), { entity: id }), "nas.example.org");
  assert.equal(nameOf(hass(), { entity: id, name: "NAS" }), "NAS");
  assert.equal(nameOf(one(iso(1)), { entity: "sensor.x" }), "example.org");
  assert.equal(nameOf({ states: {} }, { entity: "sensor.gone" }), "sensor.gone");
});

test("status: valid, expiring (orange then red), expired, invalid, unavailable", () => {
  assert.equal(info(iso(60)).kind, "valid");
  assert.equal(info(iso(60)).cls, "ok");
  same([info(iso(20)).kind, info(iso(20)).cls], ["expiring", "warn"]);
  same([info(iso(3)).kind, info(iso(3)).cls], ["expiring", "crit"]);
  same([info(iso(-1)).kind, info(iso(-1)).cls], ["expired", "crit"]);
  const bad = info(iso(50), { is_valid: false, error: "Hostname mismatch" });
  same([bad.kind, bad.cls, bad.error], ["invalid", "crit", "Hostname mismatch"]);
  same([info("unavailable").kind, info("unavailable").cls], ["unavailable", "idle"]);
  assert.equal(info("unknown").kind, "unknown");
  assert.equal(info("garbage").cls, "idle");
});

test("status: thresholds are configurable, and a numeric sensor gives the days left", () => {
  assert.equal(info(iso(20), {}, { warning_days: 14 }).cls, "ok");
  assert.equal(info(iso(10), {}, { critical_days: 12 }).cls, "crit");
  // Red above orange: orange is raised to red.
  same(thresholds({ warning_days: 5, critical_days: 10 }), [10, 10]);
  same(thresholds({ warning_days: "" }), [30, 7]);
  const n = info("12", { unit_of_measurement: "d" });
  assert.equal(n.kind, "expiring");
  assert.equal(Math.round(n.left / DAY), 12);
});

test("sort: soonest expiry first, certificates without a date last", () => {
  const h = hass();
  const list = sortCerts(findCerts(h).map((i) => certInfo(h, {}, i, NOW)));
  same(
    list.map((c) => c.name),
    ["legacy.example.com", "vpn.example.net", "nas.example.org", "mail.example.com", "home.example.org", "cloud.example.org"]
  );
  const withGone = sortCerts([{ name: "b", expiry: null }, { name: "a", expiry: 5 }]);
  same(withGone.map((c) => c.name), ["a", "b"]);
});

test("domains: every Whois days-until-expiration sensor, its exact date and registrar, exclude and show_domains", () => {
  const h = hass();
  const ids = findDomains(h).map((i) => i.entity);
  same(ids, ["sensor.example_com_jours_avant_expiration", "sensor.example_net_jours_avant_expiration", "sensor.example_org_jours_avant_expiration", "sensor.home_example_io_jours_avant_expiration"]);
  const net = certInfo(h, {}, findDomains(h)[1], NOW);
  same([net.name, net.type, net.kind, net.cls, net.registrar], ["example.net", "domain", "expiring", "warn", "Example Registrar"]);
  // The date without a time zone is read as UTC, to the second (not the floored days of the state).
  assert.equal(net.expiry, NOW + Math.round(24.4 * DAY / 1000) * 1000);
  assert.equal(findDomains(h, { exclude: [ids[0]] }).length, 3);
  same(findDomains(h, { show_domains: false }), []);
  same(findDomains(h, { domain_entities: ["sensor.d"] }).map((d) => [d.entity, d.type]), [["sensor.d", "domain"]]);
  // Without a translation key in the registry: the Whois sensor in days.
  const bare = { ...h, entities: Object.fromEntries(Object.entries(entities).map(([k, v]) => [k, { ...v, translation_key: undefined }])) };
  assert.equal(findDomains(bare).length, 4);
});

test("domains: own section on the full card, in the counters and the header, mixed in the mini card", () => {
  const { html } = render(CertificateCard);
  assert.match(html, /Domain names<span class="count">3\/4<\/span>/);
  assert.match(html, /class="item domain[^"]*"[^>]*data-entity="sensor\.example_net_jours_avant_expiration"/);
  assert.match(html, /Expires on Dec 7, 2026 · Example Registrar/);
  assert.match(html, /class="count-tile ok"[\s\S]*?<span class="v">3<\/span>/);
  const p = render(CertificateCard, { only_problems: true }).html;
  assert.match(p, /example\.net/);
  assert.doesNotMatch(p, /class="title">example\.org</);
  assert.doesNotMatch(render(CertificateCard, { show_domains: false }).html, /Domain names/);
  const mini = render(CertificateMiniCard, { max_items: 8 }).html;
  assert.equal([...mini.matchAll(/class="icon web"/g)].length, 2);
  const only = render(CertificateCard, { entities: ["sensor.none"], show_dns: false }, { ...hass(), states: Object.fromEntries(Object.entries(states).filter(([k]) => k.includes("jours"))) }).html;
  assert.match(only, /Next expiry in 24 days/);
});

// Domains with their checks: example.net with its A and MX records and an HTTP code (auto-renew off), example.org
// missing its MX, home.example.io not answering for 12 minutes, solo.example.dev with no Whois.
const CHECKED = {
  domains: [
    { domain: "example.net", records: ["sensor.example_net_a", { entity: "sensor.example_net_mx", type: "MX" }], answer: "sensor.example_net_http", response_time: "sensor.example_net_response_time", auto_renew: false },
    { domain: "example.org", records: ["sensor.example_org_a", { entity: "sensor.example_org_mx", type: "MX" }], answer: "sensor.example_org_http", response_time: "sensor.example_org_response_time" },
    { domain: "home.example.io", records: ["sensor.home_example_io_a"], answer: "binary_sensor.home_example_io" },
    { domain: "solo.example.dev", answer: "sensor.example_org_http" },
  ],
};

test("domain checks: records, answer and response time from `domains`, a domain without Whois listed all the same", () => {
  const h = hass();
  const list = findDomains(h, CHECKED);
  same(list.map((d) => d.domain), ["example.com", "example.net", "example.org", "home.example.io", "solo.example.dev"]);
  const [, net, org, io, solo] = list.map((d) => certInfo(h, CHECKED, d, NOW));
  same([net.cls, net.missing, net.answer.up, net.answer.code, net.answer.ms], ["warn", [], true, 200, 84], "example.net: renewal near, all records, 200 in 84 ms");
  same(net.records.map((r) => [r.type, r.cls]), [["A", "ok"], ["MX", "ok"]]);
  same([org.cls, org.missing], ["warn", ["MX"]], "example.org: its MX missing");
  same([io.kind, io.cls, io.expCls, io.answer.up], ["valid", "crit", "ok", false], "home.example.io: not answering, its expiry far");
  assert.equal(io.answer.since, NOW - 12 * 6e4);
  same([net.autoRenew, org.autoRenew], [false, null]);
  same([solo.kind, solo.expCls, solo.expiry, solo.answer.up], ["unchecked", "idle", null, true], "solo.example.dev: no Whois, listed all the same");
  // The header: a domain name to renew soon comes first (after an expired or invalid certificate), then one not
  // answering.
  const st = summary([net, org, io], []);
  same([st.key, st.cls], ["renew_soon", "warn"]);
  same(summary([org, io], []).key, "site_down");
  same(summary([{ ...net, type: "cert" }], []).key, "expiring");
  same(summary([{ ...org, kind: "valid", cls: "warn" }], []).key, "dns_issue");
  assert.equal(fmtFor(12 * 6e4, "en"), "12 min");
  same([fmtLong(24.4 * DAY, "en"), fmtLong(400 * DAY, "en"), fmtLong(760 * DAY, "en")], ["24 days", "1 year", "2 years"]);
});

test("domain checks: found by themselves (DNS IP of the domain, Ping of its www), and an HTTP error code", () => {
  const h = hass();
  const st = { ...h.states };
  const en = { ...h.entities };
  const dv = { ...h.devices };
  const add = (id, platform, device, state, attributes = {}) => {
    dv[device] = { id: device, name: device };
    en[id] = { entity_id: id, platform, device_id: device };
    st[id] = { entity_id: id, state, attributes, last_changed: new Date(NOW).toISOString() };
  };
  add("sensor.net_ip", "dnsip", "example.net", "203.0.113.30", { querytype: "AAAA" });
  add("binary_sensor.net_ping", "ping", "www.example.net", "on", { round_trip_time_avg: 21.4 });
  const auto = { ...h, states: st, entities: en, devices: dv };
  const net = certInfo(auto, {}, findDomains(auto).find((d) => d.domain === "example.net"), NOW);
  // The DNS IP sensor shown on the domain's row is left out of the DNS checks.
  same(withoutDomainRecords(findDns(auto), findDomains(auto)).map((i) => i.entity).includes("sensor.net_ip"), false);
  assert.match(render(CertificateCard, { expand_dns: true }, auto).html, /data-section="dns"[^>]*>[\s\S]*?2\/3/);
  same([net.records.map((r) => r.type), net.answer.up, net.answer.ms], [["AAAA"], true, 21]);
  st["sensor.code"] = { entity_id: "sensor.code", state: "503", attributes: {}, last_changed: new Date(NOW - 3 * 36e5).toISOString() };
  const bad = certInfo(auto, {}, findDomains(auto, { domains: [{ domain: "example.net", answer: "sensor.code" }] }).find((d) => d.domain === "example.net"), NOW);
  same([bad.cls, bad.answer.up, bad.answer.code], ["crit", false, 503]);
});

test("domain checks: tiles, pills and the down time on the full card; names escaped", () => {
  const html = render(CertificateCard, CHECKED).html;
  assert.match(html, /class="dtile crit"><div class="k">Answering<\/div><div class="v">3 of 4<\/div>/);
  assert.match(html, /class="dtile warn"><div class="k">DNS<\/div><div class="v">1 to check<\/div>/);
  assert.match(html, /class="dtile warn"><div class="k">Next expiry<\/div><div class="v">24 days<\/div>/);
  assert.match(html, /by expiry<\/span>/);
  assert.match(html, /<div class="exp">24 days<\/div><div class="sub">auto-renew off<\/div>/);
  assert.match(html, /<div class="exp">1 year<\/div><div class="sub">Example Registrar<\/div>/);
  const order = [...html.matchAll(/class="item domain checked[^"]*"[^>]*aria-label="([^ ]+)/g)].map((m) => m[1]);
  same(order, ["example.net", "example.com", "example.org", "home.example.io", "solo.example.dev"]);
  assert.match(html, /<span class="chk ok">DNS ok<\/span><span class="chk ok">200 · 84 ms<\/span>/);
  assert.match(html, /<span class="chk warn">MX missing<\/span>/);
  assert.match(html, /<span class="chk crit">no answer<\/span>/);
  assert.match(html, /<div class="exp">2 years<\/div><div class="sub">down for 12 min<\/div>/);
  assert.match(html, /class="item domain checked clickable idle"[\s\S]*?<div class="exp">—<\/div>/);
  // No checks: no tiles, rows as before.
  assert.doesNotMatch(render(CertificateCard).html, /class="dtiles"/);
  const evil = render(CertificateCard, { domains: [{ domain: '<img src=x onerror="1">', answer: "binary_sensor.home_example_io" }] }).html;
  assert.doesNotMatch(evil, /<img src=x/);
});

test("DNS: resolved with its address, not resolved, Ping reachable or not", () => {
  const h = hass();
  const [home, legacy] = findDns(h).map((i) => dnsInfo(h, i));
  same([home.kind, home.value, home.name], ["resolved", "203.0.113.10", "home.example.org"]);
  same([legacy.kind, legacy.cls], ["not_resolved", "crit"]);
  assert.equal(dnsInfo(h, { entity: "binary_sensor.passerelle" }).kind, "reachable");
  const off = { states: { "binary_sensor.p": { state: "off", attributes: {} } } };
  assert.equal(dnsInfo(off, { entity: "binary_sensor.p" }).kind, "unreachable");
  assert.equal(dnsInfo({ states: {} }, { entity: "sensor.gone" }).cls, "idle");
});

test("summary: expired first, then invalid, expiring, DNS issue, all valid", () => {
  const c = (kind, cls, entity = kind) => ({ kind, cls, entity });
  assert.equal(summary([c("valid", "ok"), c("expired", "crit")], []).key, "expired");
  assert.equal(summary([c("invalid", "crit"), c("expiring", "warn")], []).key, "invalid");
  same(summary([c("expiring", "warn", "sensor.e")], []), { cls: "warn", key: "expiring", entity: "sensor.e" });
  assert.equal(summary([c("valid", "ok")], [{ cls: "crit", entity: "sensor.d" }]).key, "dns_issue");
  assert.equal(summary([c("valid", "ok")], []).key, "all_valid");
  assert.equal(summary([c("unavailable", "idle")], []).cls, "idle");
});

test("formats: compact days left and relative times", () => {
  assert.equal(fmtLeft(12.7 * DAY, "en"), "12d");
  assert.equal(fmtLeft(5.5 * 36e5, "en"), "5h");
  assert.equal(fmtWhen(4.2 * DAY, "en"), "in 4 days");
  assert.equal(fmtWhen(-2.5 * DAY, "en"), "2 days ago");
  assert.equal(fmtWhen(3 * 36e5, "en"), "in 3 hours");
  assert.match(fmtLeft(12 * DAY, "fr"), /^12\s?j$/);
});

const render = (Cls, config = {}, h = hass()) => {
  globalThis.__CERT_CARD_NOW__ = NOW;
  const card = new Cls();
  card._config = config;
  card._hass = h;
  return { card, html: card._render() };
};

test("night picture: the dark theme alone, unless illustration_theme forces it", () => {
  const night = (sun, dark, config = {}) => {
    const h = hass({ states: { ...states, "sun.sun": { entity_id: "sun.sun", state: sun, attributes: {} } }, themes: { darkMode: dark } });
    return /class="banner [^"]*\bnight"/.test(render(CertificateCard, config, h).html);
  };
  assert.equal(night("above_horizon", true), true, "dark theme while the sun is up: night");
  assert.equal(night("above_horizon", false), false, "light theme while the sun is up: day");
  assert.equal(night("below_horizon", false), false, "light theme after sunset: day");
  assert.equal(night("below_horizon", true), true);
  assert.equal(night("unavailable", true), true);
  assert.equal(night("above_horizon", true, { illustration_theme: "day" }), false);
  assert.equal(night("above_horizon", false, { illustration_theme: "night" }), true);
});

test("full card: header, counters, rows sorted by expiry, DNS section folded", () => {
  const { html } = render(CertificateCard);
  assert.match(html, /class="logo crit"/);
  assert.match(html, />Expired<\/span>/);
  assert.match(html, /Next expiry in 4 days/);
  const order = [...html.matchAll(/class="item cert[^"]*"[^>]*data-entity="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(order.length, 6);
  assert.match(order[0], /legacy/);
  assert.match(html, /Expires on Nov 17, 2026/);
  assert.match(html, /Hostname mismatch/);
  assert.match(html, /class="count-tile ok"[\s\S]*?<span class="v">2<\/span>/);
  assert.match(html, /data-section="dns"[^>]*>[\s\S]*?2\/3/);
  assert.doesNotMatch(html, /item dns/, "DNS rows only once unfolded");
  assert.match(render(CertificateCard, { expand_dns: true }).html, /203\.0\.113\.10/);
});

test("full card: only_problems, show_counts, show_date, title and the empty states", () => {
  const p = render(CertificateCard, { only_problems: true, show_counts: false, show_dns: false }).html;
  assert.equal([...p.matchAll(/class="item cert/g)].length, 4);
  assert.doesNotMatch(p, /class="count-tile/);
  assert.doesNotMatch(p, /data-section="dns"/);
  assert.match(render(CertificateCard, { show_date: false }).html, /in 18 days/);
  assert.match(render(CertificateCard, { title: "TLS" }).html, /class="name">TLS</);
  const ok = render(CertificateCard, { only_problems: true, entities: ["sensor.home_example_org_expiration_du_certificat"], show_dns: false }).html;
  assert.match(ok, /Nothing to report/);
  assert.match(render(CertificateCard, {}, { states: {}, entities: {}, devices: {} }).html, /No certificate found/);
});

test("full card: translated, and dates in the language", () => {
  const { html } = render(CertificateCard, { language: "fr" });
  assert.match(html, /Prochaine expiration dans 4 jours/);
  assert.match(html, /Expire le 17 nov\. 2026/);
});

test("mini card: the most urgent certificates, counters and a detail button", () => {
  const { card, html } = render(CertificateMiniCard);
  assert.equal([...html.matchAll(/class="row clickable/g)].length, 3);
  assert.match(html, /\+7 more/);
  assert.match(html, /class="zoom"/);
  assert.match(html, /2\/3/);
  assert.doesNotMatch(render(CertificateMiniCard, { zoom: false }).html, /class="zoom"/);
  assert.equal([...render(CertificateMiniCard, { max_items: 6 }).html.matchAll(/class="row clickable/g)].length, 6);
  card._zoomed = true;
  assert.match(card._render(), /class="item cert/);
  same(card.getGridOptions(), { columns: 12, min_columns: 6, rows: "auto" });
});

test("folding: a tap elsewhere (pointer), not a press inside released outside; leaving the page folds back", () => {
  const { card } = render(CertificateCard);
  // No DOM here to morph into: the state is read through _render().
  card._update = () => {};
  card.connectedCallback();
  const dnsOpen = () => /item dns/.test(card._render());
  const unfold = () => card._onClick({ composedPath: () => [{ dataset: { action: "fold", section: "dns" } }], stopPropagation() {} });
  unfold();
  assert.ok(dnsOpen());
  // Pressed in the card and released outside: nothing folds.
  card._outside.tap({ composedPath: () => [card] });
  assert.ok(dnsOpen());
  // A tap in a Home Assistant dialog does not fold either.
  card._outside.tap({ composedPath: () => [{ localName: "ha-more-info-dialog" }] });
  assert.ok(dnsOpen());
  // A tap on a spot that sends no click (iOS): the pointer alone folds it.
  card._outside.tap({ composedPath: () => [] });
  assert.ok(!dnsOpen());
  // Left with the section open and back: folded.
  unfold();
  card.disconnectedCallback();
  card.connectedCallback();
  assert.ok(!dnsOpen());
  card.disconnectedCallback();
  // The mini card comes back compact.
  const { card: mini } = render(CertificateMiniCard);
  mini._update = () => {};
  mini.connectedCallback();
  mini._setZoom(true);
  assert.match(mini._render(), /class="item cert/);
  mini._unzoom.tap({ composedPath: () => [] });
  assert.equal(mini._zoomed, false);
  mini._setZoom(true);
  mini.disconnectedCallback();
  mini.connectedCallback();
  assert.equal(mini._zoomed, false);
  assert.doesNotMatch(mini._render(), /class="item cert/);
  mini.disconnectedCallback();
});

test("no update under a press: the click renders at once, a release without a click draws what was held", async () => {
  globalThis.__CERT_CARD_NOW__ = NOW;
  const card = new CertificateCard();
  card.setConfig({});
  card.hass = hass();
  card.connectedCallback();
  // The minute timer of the card is real here: always stopped, so that the test run ends.
  try {
  const html = () => card.shadowRoot.innerHTML;
  const before = html();
  card._pressing = true;
  card.hass = hass({ language: "fr", locale: { language: "fr" } });
  assert.equal(html(), before, "no update under the pointer");
  card._onClick({ composedPath: () => [{ dataset: { action: "fold", section: "dns" } }], stopPropagation() {} });
  assert.match(html(), /Prochaine expiration/, "the click renders at once");
  assert.match(html(), /item dns/);
  // Pressed and released elsewhere (no click): the held update is drawn after the release.
  card._pressing = true;
  card.hass = hass();
  assert.match(html(), /Prochaine expiration/);
  card._onPressEnd();
  await new Promise((r) => setTimeout(r, 0));
  assert.match(html(), /Next expiry/);
  } finally {
    card.disconnectedCallback();
  }
});

test("status pill: on the title line, right after the title, with and without the illustration, full and mini", () => {
  for (const Cls of [CertificateCard, CertificateMiniCard])
    for (const illustration of [true, false]) {
      const { html } = render(Cls, { illustration });
      assert.match(html, /<div class="trow"><div class="name">Certificates<\/div><span class="chip crit[^"]*"[^>]*><span class="dot"><\/span><span class="chip-label">Expired<\/span><\/span><\/div>/);
      assert.match(html, /title="Expired" aria-label="Expired"/, "label kept for the dot-only pill");
    }
});

test("header: the integration's brand as a badge on the round icon, full and mini card, both headers", () => {
  for (const Cls of [CertificateCard, CertificateMiniCard])
    for (const illustration of [true, false]) {
      const { html } = render(Cls, { illustration });
      assert.match(html, /<div class="logo [^"]*"[^>]*><svg class="icon "[^>]*>[\s\S]*?<\/svg><span class="brand cert" title="Certificate Expiry">/, `${Cls.name} ${illustration}`);
    }
  // Only domain names (no certificate): the Whois badge.
  const certIds = new Set(Object.entries(entities).filter(([, e]) => e.platform === "cert_expiry").map(([id]) => id));
  const keep = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => !certIds.has(id) && !/cert_expiry/.test(id)));
  const { html } = render(CertificateCard, { show_dns: false }, hass({ entities: keep(entities), states: keep(states) }));
  assert.match(html, /class="brand whois" title="Whois"/);
});
