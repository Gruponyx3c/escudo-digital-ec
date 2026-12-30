import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { analyzeInput } from "../src/js/analyzer.js";
import {
  auditPasswordLocally,
  buildBreachRemediationSteps,
  buildCanaryAlias,
  buildSpdpLeakClaim,
  normalizeXonBreaches,
  parseCanaryEmail,
  parsePwnedRangeBody
} from "../src/js/breach_tracker.js";
import { detectAndMaskPii, passesLuhn, validateEcuadorId } from "../src/js/ec_id_validator.js";
import { buildEmergencyTimeline, buildIncidentStatement } from "../src/js/emergency_plan.js";
import { buildTamperedDemoPngBytes, inspectImageBytes } from "../src/js/forensics.js";

const rules = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/scam_rules_ec.json"), "utf8")
);
const officialDomains = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/official_domains_ec.json"), "utf8")
);

test("Validador Cédula y RUC Ecuador (Módulo 10 y Módulo 11)", () => {
  const validCedula = validateEcuadorId("1710034065");
  assert.equal(validCedula.valid, true);
  assert.equal(validCedula.type, "Cédula de Ciudadanía");
  assert.ok(validCedula.provincia.includes("Pichincha"));

  const validRucSoc = validateEcuadorId("1790016919001");
  assert.equal(validRucSoc.valid, true);
  assert.equal(validRucSoc.type, "RUC Sociedad Privada / Extranjera");

  const validRucPub = validateEcuadorId("1760001550001");
  assert.equal(validRucPub.valid, true);
  assert.equal(validRucPub.type, "RUC Entidad Pública");

  assert.equal(validateEcuadorId("1712345678").valid, false);
  assert.equal(validateEcuadorId("9910034065").valid, false);
  assert.equal(validateEcuadorId("1710034065000").valid, false);
});

test("Escudo PII enmascara cédulas EC, celulares 09/+593 y tarjetas Luhn válidas", () => {
  assert.equal(passesLuhn("4532015112830366"), true);
  assert.equal(passesLuhn("4532015112830367"), false);

  const sample =
    "Mi cédula es 1710034065, celular 0991234567 y tarjeta 4532 0151 1283 0366.";
  const res = detectAndMaskPii(sample);
  assert.ok(res.found.includes("Cédula ecuatoriana"));
  assert.ok(res.found.includes("Teléfono celular EC"));
  assert.ok(res.found.includes("Número de tarjeta bancaria"));
  assert.ok(!res.masked.includes("1710034065"));
  assert.ok(!res.masked.includes("0991234567"));
  assert.ok(!res.masked.includes("4532 0151 1283 0366"));
});

test("Detector de suplantación de correos remitentes (@gmail suplantando entidad EC)", () => {
  const spoofed = analyzeInput(
    "De: alertas.registrocivil@gmail.com — Su cédula será bloqueada en 24h.",
    rules,
    officialDomains
  );
  assert.ok(spoofed.signals.some((s) => s.code === "SPOOFED_FREE_EMAIL"));
  assert.equal(spoofed.urls_detected, 0, "No debe confundir @gmail.com con una URL independiente");

  const nonGov = analyzeInput(
    "De: notificaciones@sri-ecuador-tramites.net — Aviso oficial del SRI sobre su impuesto.",
    rules,
    officialDomains
  );
  assert.ok(nonGov.signals.some((s) => s.code === "NON_GOV_EMAIL_FOR_PUBLIC_ENTITY"));

  const benignPersonal = analyzeInput(
    "Escríbeme a juan.perez@gmail.com para coordinar la cena del sábado.",
    rules,
    officialDomains
  );
  assert.equal(benignPersonal.risk_score, 0);
});

test("Inspector binario de comprobantes detecta Photoshop/Canva y maneja PNG limpio", () => {
  const tampered = inspectImageBytes(buildTamperedDemoPngBytes(), "pago.png", 148200, Date.now());
  assert.equal(tampered.format, "PNG");
  assert.equal(tampered.dims, "1080 × 1920 px");
  assert.ok(tampered.detectedEditors.includes("photoshop"));
  assert.ok(tampered.detectedEditors.includes("canva"));
  assert.equal(tampered.exifDates.length, 1);

  const cleanPng = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00
  ]);
  const cleanRes = inspectImageBytes(cleanPng, "limpio.png", 24, Date.now());
  assert.equal(cleanRes.detectedEditors.length, 0);
  assert.equal(cleanRes.dims, "256 × 256 px");
});

test("Rastreo de Fugas: normalización XON, k-Anonymity HIBP, auditoría local y Correo Trampa (+)", () => {
  const xon = normalizeXonBreaches({
    ExposedBreaches: {
      breaches_details: [
        {
          breach: "Canva",
          domain: "canva.com",
          xposed_date: "2019",
          xposed_data: "Email addresses;Passwords;Phone numbers",
          password_risk: "easytocrack",
          xposed_records: 137000000
        }
      ]
    }
  });
  assert.equal(xon.length, 1);
  assert.equal(xon[0].breach, "Canva");
  const steps = buildBreachRemediationSteps(xon);
  assert.ok(steps.some((s) => s.includes("SIM Swapping")));

  const weakAudit = auditPasswordLocally("ecuador2024");
  assert.equal(weakAudit.rating, "DÉBIL");
  const strongAudit = auditPasswordLocally("MitadDelMundo#00Latitud!94k");
  assert.equal(strongAudit.rating, "FUERTE");

  const sampleBody = "0018A45C4D1DEF81644B54AB7F969B88D65:1\r\nFE5CCB19BA61C4C0873D391E987982FBBD3:2266677\r\n";
  assert.equal(parsePwnedRangeBody(sampleBody, "fe5ccb19ba61c4c0873d391e987982fbbd3"), 2266677);
  assert.equal(parsePwnedRangeBody(sampleBody, "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"), 0);

  const alias = buildCanaryAlias("Maria.Lopez@gmail.com", "Farmacia Centro Quito");
  assert.equal(alias.valid, true);
  assert.equal(alias.alias, "maria.lopez+farmaciacentroquito@gmail.com");

  const parsed = parseCanaryEmail(alias.alias);
  assert.equal(parsed.tag, "farmaciacentroquito");
  assert.equal(parsed.baseEmail, "maria.lopez@gmail.com");

  const claim = buildSpdpLeakClaim({ ...alias, createdAt: "29 dic 2026" }, "29 de diciembre de 2026");
  assert.ok(claim.includes("LOPDP"));
  assert.ok(claim.includes("spdp.gob.ec"));
  assert.ok(claim.includes("maria.lopez+farmaciacentroquito@gmail.com"));
});

test("Protocolo «Ya caí» genera línea de tiempo priorizada y constancia editable", () => {
  const timeline = buildEmergencyTimeline(["bank", "apk", "otp"]);
  assert.ok(timeline.length >= 5);
  assert.equal(timeline[0][0], "MINUTO 01");
  const stmt = buildIncidentStatement(["bank", "otp"], "29 dic 2026");
  assert.ok(stmt.includes("BANK, OTP"));
  assert.ok(stmt.includes("CONSTANCIA PERSONAL"));
});
