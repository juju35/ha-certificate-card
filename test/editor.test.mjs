import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "./load.mjs";

const { CertificateCardEditor, CertificateMiniCardEditor, CertificateCard, CertificateMiniCard, STRINGS, document } = load("certificate-card.js", [
  "STRINGS",
  "document",
  "CertificateCardEditor",
  "CertificateMiniCardEditor",
  "CertificateCard",
  "CertificateMiniCard",
]);

// Arrays built in the card's vm context: compared as plain data.
const names = (schema) => JSON.parse(JSON.stringify(schema.flatMap((s) => (s.schema ? names(s.schema) : [s.name]))));

test("editor: every option of the README is in the form of its card", () => {
  const full = new CertificateCardEditor();
  full._config = {};
  assert.deepEqual(names(full._schema()), [
    "title", "entities", "exclude", "domain_entities", "illustration", "animations", "show_title", "show_subtitle", "show_counts", "show_date", "only_problems", "show_domains", "show_dns",
    "expand_dns", "warning_days", "critical_days", "dns_entities", "illustration_theme", "language",
  ]);
  const mini = new CertificateMiniCardEditor();
  mini._config = {};
  assert.deepEqual(names(mini._schema()), [
    "title", "entities", "exclude", "domain_entities", "illustration", "animations", "show_title", "show_subtitle", "show_counts", "show_date", "only_problems", "show_domains", "show_dns",
    "expand_dns", "zoom", "warning_days", "critical_days", "max_items",
    "dns_entities", "illustration_theme", "language",
  ]);
});

test("editor: the entity pickers offer Certificate Expiry, Whois and DNS IP entities", () => {
  const e = new CertificateCardEditor();
  e._config = {};
  const by = Object.fromEntries(e._schema().filter((s) => s.name).map((s) => [s.name, s]));
  assert.ok(by.entities.selector.entity.filter.some((f) => f.integration === "cert_expiry"));
  assert.ok(by.dns_entities.selector.entity.filter.some((f) => f.integration === "dnsip"));
  assert.ok(by.domain_entities.selector.entity.filter.some((f) => f.integration === "whois"));
  assert.ok(by.exclude.selector.entity.filter.some((f) => f.integration === "whois"));
  assert.equal(by.entities.selector.entity.multiple, true);
});

test("cards: each card names its own editor", () => {
  assert.match(String(CertificateCard.getConfigElement), /"certificate-card-editor"/);
  assert.match(String(CertificateMiniCard.getConfigElement), /"certificate-mini-card-editor"/);
});

test("editor: the mini card's editor offers the full-card options its detailed view uses", () => {
  const mini = new CertificateMiniCardEditor();
  mini._config = {};
  const shown = names(mini._schema());
  for (const key of ["show_counts", "show_date", "only_problems", "expand_dns"]) assert.ok(shown.includes(key), key);
});

test("editor: schema and labels set again once the language's translations are in", () => {
  let form;
  document.createElement = (tag) => (form = { tag, addEventListener() {} });
  // Until its file has loaded, a language reads the English texts (scripts/i18n-split.mjs).
  const fr = { ...STRINGS.fr };
  for (const k of Object.keys(fr)) STRINGS.fr[k] = STRINGS.en[k];
  try {
    const ed = new CertificateCardEditor();
    ed.appendChild = () => {};
    const config = { type: "custom:certificate-card", language: "fr" };
    ed.setConfig(config);
    ed.hass = { states: {}, entities: {}, language: "en", locale: { language: "en" } };
    const [schema, label] = [form.schema, form.computeLabel];
    assert.equal(label({ name: "language" }), STRINGS.en.language);
    Object.assign(STRINGS.fr, fr);
    // The redraw the translations loader asks for once the file is in.
    ed.setConfig(config);
    assert.notEqual(form.schema, schema);
    assert.notEqual(form.computeLabel, label);
    assert.ok(JSON.stringify(form.schema).includes(JSON.stringify(fr.lang_auto)));
    assert.equal(form.computeLabel({ name: "language" }), fr.language);
  } finally {
    Object.assign(STRINGS.fr, fr);
    delete document.createElement;
  }
});
