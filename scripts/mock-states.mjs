// Mock Home Assistant registries and states shaped like the Certificate Expiry and DNS IP integrations, used to render
// the screenshots. Host names are neutral examples; entity ids are in French on purpose: the cards never rely on them.
// The screenshots are taken at a fixed time (NOW), so the days left do not change from one run to the next.
export const NOW = Date.parse("2026-11-13T09:00:00Z");
const DAY = 864e5;

export const states = {};
export const entities = {};
export const devices = {};

const entity = (entity_id, platform, device, state, attributes = {}, translation_key = null) => {
  devices[device] ??= { id: device, name: device, name_by_user: null };
  entities[entity_id] = { entity_id, platform, device_id: device, translation_key };
  states[entity_id] = { entity_id, state: String(state), attributes };
};

const iso = (days) => new Date(NOW + days * DAY).toISOString().replace(".000Z", "+00:00");
const cert = (host, days, extra = {}) =>
  entity(`sensor.${host.replace(/\W/g, "_")}_expiration_du_certificat`, "cert_expiry", host, iso(days), {
    device_class: "timestamp",
    friendly_name: `${host} Cert expiry`,
    is_valid: true,
    error: "None",
    ...extra,
  });

cert("home.example.org", 62.3);
cert("cloud.example.org", 78.6);
cert("nas.example.org", 18.4);
cert("vpn.example.net", 4.2);
cert("legacy.example.com", -2.5);
cert("mail.example.com", 40.1, { is_valid: false, error: "Hostname mismatch" });

const dns = (host, ip) =>
  entity(`sensor.${host.replace(/\W/g, "_")}_ipv4`, "dnsip", `dns:${host}`, ip ?? "unknown", { friendly_name: `${host} IPv4` });
dns("home.example.org", "203.0.113.10");
dns("vpn.example.net", "203.0.113.24");
dns("legacy.example.com", null);
for (const h of ["home.example.org", "vpn.example.net", "legacy.example.com"]) devices[`dns:${h}`].name = h;

// A Ping binary sensor (connectivity), listed with dns_entities.
entity("binary_sensor.passerelle", "ping", "gateway", "on", { device_class: "connectivity", friendly_name: "Gateway" });
devices.gateway.name = "Gateway";

// Whois: per domain, the "days until expiration" sensor (expiry date and registrar as attributes, the date without a
// time zone, as the integration gives it) and the expiration date sensor, which the cards do not list.
const whois = (domain, days, registrar) => {
  const id = domain.replace(/\W/g, "_");
  const naive = new Date(NOW + days * DAY).toISOString().slice(0, 19);
  entity(`sensor.${id}_jours_avant_expiration`, "whois", `whois:${domain}`, Math.floor(days), {
    unit_of_measurement: "d",
    friendly_name: `${domain} Jours avant expiration`,
    expires: naive,
    registrar,
  }, "days_until_expiration");
  entity(`sensor.${id}_date_d_expiration`, "whois", `whois:${domain}`, iso(days), { device_class: "timestamp" }, "expiration_date");
  devices[`whois:${domain}`].name = domain;
};
whois("example.net", 24.4, "Example Registrar");
whois("example.com", 210.4, "Example Registrar");
whois("example.org", 400.4, "Example Registrar");
whois("home.example.io", 760.4, "Example Registrar");

// Checks of the domains (`domains`): their records (template sensors holding the answer, or nothing), whether they
// answer (an HTTP code, a connectivity binary sensor) and their response time in ms. home.example.io stopped
// answering 12 minutes ago.
const check = (entity_id, state, attributes = {}, ago = 0) => {
  entities[entity_id] = { entity_id, platform: "template", device_id: null, translation_key: null };
  states[entity_id] = { entity_id, state: String(state), attributes, last_changed: new Date(NOW - ago).toISOString() };
};
check("sensor.example_net_a", "203.0.113.30");
check("sensor.example_net_mx", "mx.example.net");
check("sensor.example_net_http", "200");
check("sensor.example_net_response_time", "84", { unit_of_measurement: "ms" });
check("sensor.example_com_a", "203.0.113.32");
check("sensor.example_com_mx", "mx.example.com");
check("sensor.example_com_http", "200");
check("sensor.example_com_response_time", "61", { unit_of_measurement: "ms" });
check("sensor.example_org_a", "203.0.113.31");
check("sensor.example_org_mx", "unknown");
check("sensor.example_org_http", "200");
check("sensor.example_org_response_time", "140", { unit_of_measurement: "ms" });
check("sensor.home_example_io_a", "203.0.113.40");
check("binary_sensor.home_example_io", "off", { device_class: "connectivity", friendly_name: "home.example.io" }, 12 * 6e4);

export const iso_in = iso;
