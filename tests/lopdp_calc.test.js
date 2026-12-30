import test from "node:test";
import assert from "node:assert/strict";

import {
  addCalendarDays,
  calculateBiometricDaysRemaining,
  calculateIncidentDeadlines,
  generateLopdpNotice
} from "../src/js/lopdp_calc.js";

test("Contador de adecuación biométrica (24 sept 2027) calcula días exactos y no baja de 0", () => {
  const onDec28 = calculateBiometricDaysRemaining(new Date("2026-12-28T12:00:00-05:00"));
  assert.equal(onDec28, 271);

  const sameDay = calculateBiometricDaysRemaining(new Date("2027-09-24T12:00:00-05:00"));
  assert.equal(sameDay, 1);

  const afterDeadline = calculateBiometricDaysRemaining(new Date("2027-10-01T00:00:00-05:00"));
  assert.equal(afterDeadline, 0);
});

test("Cálculo de plazos LOPDP 2026 suma +2, +5 y +15 días con cambio de mes/año correcto", () => {
  const detection = new Date("2026-12-28T10:30:00-05:00");
  const deadlines = calculateIncidentDeadlines(detection, "es-EC", "America/Guayaquil");

  assert.ok(deadlines);
  assert.equal(deadlines.processorToController.days, 2);
  assert.equal(deadlines.processorToController.date.toISOString(), "2026-12-30T15:30:00.000Z");

  assert.equal(deadlines.controllerToAuthority.days, 5);
  assert.equal(deadlines.controllerToAuthority.date.toISOString(), "2027-01-02T15:30:00.000Z");

  assert.equal(deadlines.dataSubjects.formatted, "Sin dilación indebida");

  assert.equal(deadlines.citizenRightsResponse.days, 15);
  assert.equal(deadlines.citizenRightsResponse.date.toISOString(), "2027-01-12T15:30:00.000Z");
});

test("addCalendarDays maneja año bisiesto y fechas inválidas correctamente", () => {
  const feb27Leap = addCalendarDays(new Date("2028-02-27T08:00:00Z"), 2);
  assert.equal(feb27Leap.toISOString(), "2028-02-29T08:00:00.000Z");

  assert.equal(calculateIncidentDeadlines("fecha-invalida"), null);
  assert.throws(() => calculateBiometricDaysRemaining("invalida"));
});

test("Generador de avisos LOPDP produce plantillas válidas para SPDP, titulares y ARCO+", () => {
  const deadlines = calculateIncidentDeadlines(
    new Date("2026-12-28T10:30:00-05:00"),
    "es-EC",
    "America/Guayaquil"
  );

  const spdpDraft = generateLopdpNotice("spdp", "Cooperativa Ejemplo", deadlines);
  assert.ok(spdpDraft.includes("Art. 43 LOPDP"));
  assert.ok(spdpDraft.includes("Cooperativa Ejemplo"));
  assert.ok(spdpDraft.includes(deadlines.controllerToAuthority.formatted));

  const titularesDraft = generateLopdpNotice("titulares", "", deadlines);
  assert.ok(titularesDraft.includes("[Nombre de la entidad / responsable]"));
  assert.ok(titularesDraft.includes("código dactilar"));

  const arcoDraft = generateLopdpNotice("arco", "Banco Ejemplo", deadlines);
  assert.ok(arcoDraft.includes("15 días"));
  assert.ok(arcoDraft.includes(deadlines.citizenRightsResponse.formatted));
});
