import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  analyzeInput,
  defangUrl,
  detectHomograph,
  extractUrls,
  isIpAddress,
  levenshtein
} from "../src/js/analyzer.js";
import { getRegistrableDomain, validatePublicDomain } from "../src/js/domain_check.js";

const rules = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/scam_rules_ec.json"), "utf8")
);
const officialDomains = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/official_domains_ec.json"), "utf8")
);

test("Phishing Registro Civil (.xyz + código dactilar + OTP + urgencia) resulta CRÍTICO", () => {
  const input =
    "ÚLTIMO AVISO Registro Civil: su cédula será bloqueada en 24 horas. Ingrese su código dactilar y código OTP en https://registro-civil-actualizacion.xyz/renovar";
  const result = analyzeInput(input, rules, officialDomains);
  const codes = result.signals.map((s) => s.code);

  assert.equal(result.risk_level, "critico");
  assert.ok(result.risk_score >= 75, `Esperado >=75, recibido ${result.risk_score}`);
  assert.ok(codes.includes("FAKE_GOV_PATTERN"));
  assert.ok(codes.includes("HIGH_ABUSE_TLD"));
  assert.ok(codes.includes("SENSITIVE_DATA_REQUEST"));
  assert.ok(codes.includes("URGENCY_COERCION"));
  assert.equal(result.defangedDomain, "registro-civil-actualizacion[.]xyz");
});

test("SMS bancario con bit.ly + HTTP + clave/token detecta acortador y protocolo inseguro", () => {
  const input =
    "Banco Pichincha: su cuenta será bloqueada en 24h si no valida su token y clave en http://bit.ly/validar-ec";
  const result = analyzeInput(input, rules, officialDomains);
  const codes = result.signals.map((s) => s.code);

  assert.ok(["alto", "critico"].includes(result.risk_level));
  assert.ok(codes.includes("URL_SHORTENER"));
  assert.ok(codes.includes("INSECURE_HTTP"));
  assert.ok(codes.includes("SENSITIVE_DATA_REQUEST"));
});

test("Homógrafo cirílico, truco '@', IP directa y puerto inusual se detectan juntos", () => {
  const input =
    "Alerta urgente IESS: reclame su devolución inmediata aquí https://admin@192.0.2.45:8443/pichincha-login/p\u0430cifico";
  const result = analyzeInput(input, rules, officialDomains);
  const codes = result.signals.map((s) => s.code);

  assert.equal(result.risk_level, "critico");
  assert.ok(codes.includes("RAW_IP_URL"));
  assert.ok(codes.includes("URL_AT_TRICK"));
  assert.ok(codes.includes("UNUSUAL_PORT"));
  assert.ok(codes.includes("HOMOGRAPH_PUNYCODE"));
  assert.ok(codes.includes("FAKE_GOV_PATTERN"));
  assert.ok(codes.includes("DECEPTIVE_PROMISE"));
});

test("Detección de punycode xn-- como homógrafo", () => {
  const input = "Verifique su trámite en https://xn--pacfico-9ya.com/login";
  const result = analyzeInput(input, rules, officialDomains);
  const codes = result.signals.map((s) => s.code);

  assert.ok(codes.includes("HOMOGRAPH_PUNYCODE"));
  assert.equal(detectHomograph(input, "xn--pacfico-9ya.com").hasPunycode, true);
});

test("Typosquatting y marca en dominio no oficial son detectados", () => {
  const typoResult = analyzeInput("Ingrese en https://p1chincha-seguridad.com/acceso", rules, officialDomains);
  assert.ok(typoResult.signals.some((s) => s.code === "TYPOSQUATTING"));

  const brandResult = analyzeInput("Actualice datos en https://produbanco-verificacion.net", rules, officialDomains);
  assert.ok(brandResult.signals.some((s) => s.code === "BRAND_IN_UNOFFICIAL_DOMAIN"));
});

test("Falsos positivos: aviso oficial spdp.gob.ec con advertencia defensiva puntúa 0 (BAJO)", () => {
  const input =
    "Información preventiva: puedes revisar las resoluciones vigentes y presentar consultas en https://spdp.gob.ec sin entregar claves ni códigos OTP.";
  const result = analyzeInput(input, rules, officialDomains);
  const codes = result.signals.map((s) => s.code);

  assert.equal(result.risk_score, 0);
  assert.equal(result.risk_level, "bajo");
  assert.deepEqual(codes, ["OFFICIAL_DOMAIN_MATCH"]);
});

test("Falsos positivos: mensaje cotidiano y dominio bancario oficial no se marcan como fraude", () => {
  const benign = analyzeInput(
    "Hola, te escribo con anticipación para confirmar nuestra opinión sobre la reunión de mañana.",
    rules,
    officialDomains
  );
  assert.equal(benign.risk_score, 0);
  assert.equal(benign.risk_level, "bajo");

  const bankOfficial = analyzeInput(
    "Consulta los canales verificados en https://www.pichincha.com para mayor información.",
    rules,
    officialDomains
  );
  assert.equal(bankOfficial.risk_score, 0);
  assert.equal(bankOfficial.risk_level, "bajo");
  assert.ok(bankOfficial.signals.some((s) => s.code === "OFFICIAL_DOMAIN_MATCH"));
});

test("Seguridad XSS y esquemas peligrosos: neutraliza y desarma javascript:/HTML", () => {
  const payload = `<img src=x onerror="alert(1)"><script>alert('xss')</script> javascript:alert(document.cookie)`;
  const result = analyzeInput(payload, rules, officialDomains);
  const codes = result.signals.map((s) => s.code);

  assert.ok(codes.includes("DANGEROUS_SCHEME"));
  assert.ok(result.urlInfo.defanged.startsWith("j[a]vascript:"));
  assert.equal(defangUrl("https://evil.xyz/a.b"), "hxxps://evil[.]xyz/a[.]b");
});

test("Utilidades de dominio y validación anti-SSRF local", () => {
  assert.equal(isIpAddress("192.0.2.45"), true);
  assert.equal(isIpAddress("spdp.gob.ec"), false);
  assert.equal(levenshtein("pichincha", "p1chincha"), 1);
  assert.equal(extractUrls("Visita hxxps://spdp[.]gob[.]ec hoy.").length, 1);

  assert.equal(validatePublicDomain("127.0.0.1").valid, false);
  assert.equal(validatePublicDomain("localhost").valid, false);
  assert.equal(validatePublicDomain("intranet.local").valid, false);
  assert.equal(validatePublicDomain("portal.spdp.gob.ec").valid, true);

  assert.equal(getRegistrableDomain("agencia.registrocivil.gob.ec"), "registrocivil.gob.ec");
  assert.equal(getRegistrableDomain("sub.ejemplo.com"), "ejemplo.com");
});
