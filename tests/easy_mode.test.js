import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { analyzeInput } from "../src/js/analyzer.js";
import { buildPlainVerdict, EASY_INSTRUCTIONS_SPEECH } from "../src/js/easy_mode.js";

const rules = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/scam_rules_ec.json"), "utf8")
);
const officialDomains = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/official_domains_ec.json"), "utf8")
);

const TECHNICAL_JARGON = /\b(?:punycode|tld|rdap|doh|heur[ií]stic\w*|xss|hom[oó]grafo|ssrf|json)\b/i;

test("Modo Sencillo traduce phishing crítico a PARE sin jerga técnica y genera guion hablado", () => {
  const analysis = analyzeInput(rules.quick_examples.regcivil, rules, officialDomains);
  const plain = buildPlainVerdict(analysis);

  assert.equal(plain.tone, "stop");
  assert.equal(plain.symbol, "✕");
  assert.ok(plain.badge.includes("PARE"));
  assert.equal(plain.steps.length, 3);
  assert.ok(plain.reasons.length >= 1 && plain.reasons.length <= 3);
  assert.ok(plain.spokenScript.includes("Paso 1:"));
  assert.ok(plain.familyShareText.includes("registro-civil-actualizacion[.]xyz"));

  // Garantiza cero jerga técnica en textos para personas con baja alfabetización
  assert.equal(TECHNICAL_JARGON.test(plain.spokenScript), false, `Jerga encontrada: ${plain.spokenScript}`);
  assert.equal(TECHNICAL_JARGON.test(plain.headline), false);
});

test("Modo Sencillo traduce un aviso oficial .gob.ec a estado tranquilo y recordatorio preventivo", () => {
  const analysis = analyzeInput(rules.quick_examples.official, rules, officialDomains);
  const plain = buildPlainVerdict(analysis);

  assert.equal(plain.tone, "calm");
  assert.equal(plain.symbol, "✓");
  assert.ok(plain.badge.includes("NO SE VEN SEÑALES"));
  assert.equal(plain.steps.length, 3);
  assert.equal(TECHNICAL_JARGON.test(plain.spokenScript), false);
});

test("Modo Sencillo traduce riesgo precaución a TEN CUIDADO sin jerga", () => {
  const analysis = analyzeInput(
    "Revisa esta promoción rápida en https://ofertas-express.xyz/bono",
    rules,
    officialDomains
  );
  const plain = buildPlainVerdict(analysis);

  assert.equal(plain.tone, "caution");
  assert.equal(plain.symbol, "▲");
  assert.ok(plain.badge.includes("TEN CUIDADO"));
  assert.equal(TECHNICAL_JARGON.test(plain.spokenScript), false);
});

test("Guion de instrucciones de Modo Sencillo está redactado en lenguaje cotidiano", () => {
  assert.ok(EASY_INSTRUCTIONS_SPEECH.includes("Paso uno"));
  assert.ok(EASY_INSTRUCTIONS_SPEECH.includes("Paso dos"));
  assert.equal(TECHNICAL_JARGON.test(EASY_INSTRUCTIONS_SPEECH), false);
});
