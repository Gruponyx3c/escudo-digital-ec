/**
 * Calculadora de plazos legales LOPDP 2026 (Ecuador) y generador local de avisos.
 * Basado en Art. 43 LOPDP (reforma mayo 2026), Res. SPDP-SPD-2026-0040-R
 * y Res. SPDP-SPD-2026-0039-R (plazo adecuación biométrica: 24 septiembre 2027).
 *
 * Las funciones de cálculo son puras para permitir pruebas unitarias determinísticas.
 */

import { clearEl, copyToClipboard, createEl, downloadJson } from "./safe_dom.js";

export const BIOMETRIC_DEADLINE_ISO = "2027-09-24T23:59:59-05:00";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Calcula días restantes hasta el plazo límite de adecuación biométrica (24 sept 2027, UTC-5).
 */
export function calculateBiometricDaysRemaining(referenceDate = new Date()) {
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(ref.getTime())) {
    throw new Error("Fecha de referencia inválida.");
  }
  const deadline = new Date(BIOMETRIC_DEADLINE_ISO);
  const diffMs = deadline.getTime() - ref.getTime();
  return Math.max(0, Math.ceil(diffMs / MS_PER_DAY));
}

/**
 * Suma días calendario exactos (en milisegundos, preservando hora exacta sin deriva).
 */
export function addCalendarDays(baseDate, days) {
  const base = baseDate instanceof Date ? baseDate : new Date(baseDate);
  if (Number.isNaN(base.getTime())) {
    throw new Error("Fecha base inválida.");
  }
  return new Date(base.getTime() + days * MS_PER_DAY);
}

/**
 * Calcula los plazos legales de referencia LOPDP 2026 a partir de la detección del incidente.
 */
export function calculateIncidentDeadlines(detectionDate, locale = "es-EC", timeZone = "America/Guayaquil") {
  const base = detectionDate instanceof Date ? detectionDate : new Date(detectionDate);
  if (Number.isNaN(base.getTime())) {
    return null;
  }

  const fmt = (date) =>
    date.toLocaleString(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone
    });

  const processorToController = addCalendarDays(base, 2);
  const controllerToAuthority = addCalendarDays(base, 5);
  const citizenRightsResponse = addCalendarDays(base, 15);

  return {
    detectedAt: base,
    detectedFormatted: fmt(base),
    processorToController: {
      days: 2,
      date: processorToController,
      formatted: fmt(processorToController),
      label: "Encargado → Responsable (máx. 2 días)"
    },
    controllerToAuthority: {
      days: 5,
      date: controllerToAuthority,
      formatted: fmt(controllerToAuthority),
      label: "Responsable → SPDP / SISPDP y CSIRT (máx. 5 días)"
    },
    dataSubjects: {
      days: null,
      date: null,
      formatted: "Sin dilación indebida",
      label: "Titulares (si existe riesgo para derechos y libertades)"
    },
    citizenRightsResponse: {
      days: 15,
      date: citizenRightsResponse,
      formatted: fmt(citizenRightsResponse),
      label: "Respuesta a derechos ciudadanos ARCO+ (máx. 15 días)"
    }
  };
}

/**
 * Genera borradores editables de avisos LOPDP con los plazos ya calculados.
 */
export function generateLopdpNotice(type, entityName, deadlines) {
  const entity = String(entityName || "").trim() || "[Nombre de la entidad / responsable]";
  const detected = deadlines?.detectedFormatted || "[fecha y hora de detección]";
  const limitAuthority = deadlines?.controllerToAuthority?.formatted || "[fecha límite 5 días]";
  const limitArco = deadlines?.citizenRightsResponse?.formatted || "[fecha límite 15 días]";

  if (type === "titulares") {
    return [
      `ASUNTO: Aviso preventivo de incidente de seguridad de datos personales — ${entity}`,
      "",
      `Estimado/a titular:`,
      "",
      `Conforme a la Ley Orgánica de Protección de Datos Personales (LOPDP), informamos que el ${detected} detectamos un incidente de seguridad que podría involucrar datos personales bajo responsabilidad de ${entity}.`,
      "",
      "1. Naturaleza del incidente: [describir brevemente qué ocurrió y qué categorías de datos podrían verse afectadas].",
      "2. Medidas inmediatas adoptadas: [contención, rotación de credenciales, bloqueo de accesos].",
      "3. Recomendaciones preventivas para el titular:",
      "   - No entregar códigos OTP, contraseñas ni código dactilar por SMS, correo o WhatsApp.",
      "   - Cambiar claves reutilizadas y activar doble factor (2FA).",
      "   - Verificar únicamente canales oficiales (.gob.ec en entidades públicas).",
      "4. Canal oficial de atención y Delegado de Protección de Datos (DPD): [correo/teléfono oficial].",
      "",
      "Borrador orientativo generado localmente con Escudo Digital EC (no sustituye asesoría legal)."
    ].join("\n");
  }

  if (type === "arco") {
    return [
      `ASUNTO: Ejercicio de derechos de protección de datos personales (LOPDP) — ${entity}`,
      "",
      `Señores ${entity} / Delegado de Protección de Datos:`,
      "",
      `Al amparo de la Ley Orgánica de Protección de Datos Personales (LOPDP), solicito formalmente ejercer mi derecho de [Acceso / Rectificación / Eliminación / Oposición / Suspensión] respecto de los datos personales que mantiene su entidad.`,
      "",
      "- Titular: [Nombres completos]",
      "- Identificación: [Número de cédula]",
      "- Correo para notificaciones: [Tu correo electrónico]",
      "- Detalle de la solicitud: [especificar qué información solicita confirmar, corregir o suprimir].",
      "",
      `Plazo legal de referencia para respuesta (15 días desde ${detected}): ${limitArco}.`,
      "",
      "Borrador orientativo generado localmente con Escudo Digital EC (no sustituye asesoría legal)."
    ].join("\n");
  }

  // Por defecto: notificación a SPDP / EcuCERT
  return [
    `ASUNTO: Notificación de vulneración de seguridad de datos personales (Art. 43 LOPDP) — ${entity}`,
    "",
    "Dirigido a: Superintendencia de Protección de Datos Personales (SPDP / SISPDP) y EcuCERT (CSIRT).",
    "",
    `1. Responsable del tratamiento: ${entity}`,
    `2. Fecha y hora de detección del incidente: ${detected}`,
    `3. Plazo máximo de notificación a la autoridad (5 días): ${limitAuthority}`,
    "4. Descripción preliminar del incidente: [vector de acceso, sistemas afectados, estado de contención].",
    "5. Categorías de datos y número aproximado de titulares afectados: [especificar si incluye datos sensibles o biométricos].",
    "6. Medidas técnicas y organizativas aplicadas: [aislamiento, preservación de evidencia, plan de mitigación].",
    "7. Contacto del Delegado de Protección de Datos / responsable técnico: [nombre, correo, teléfono].",
    "",
    "Borrador orientativo generado localmente con Escudo Digital EC (no sustituye asesoría legal)."
  ].join("\n");
}

function toDatetimeLocalValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * Inicializa la pestaña 4 (calculadora LOPDP, generador de avisos y visor JSON auditable).
 */
export function initLopdpCalculator({ rules, officialDomains }) {
  const bioCountdownEl = document.getElementById("bioCountdown");
  const incidentInput = document.getElementById("incidentDate");
  const calcResults = document.getElementById("calcResults");
  const noticeType = document.getElementById("noticeType");
  const noticeEntity = document.getElementById("noticeEntity");
  const noticeOutput = document.getElementById("noticeOutput");
  const btnCopyNotice = document.getElementById("btnCopyNotice");
  const btnPrintNotice = document.getElementById("btnPrintNotice");
  const lopdpNoticeStatus = document.getElementById("lopdpNoticeStatus");
  const rulesViewer = document.getElementById("rulesJsonViewer");
  const btnDownloadRules = document.getElementById("btnDownloadRules");
  const btnDownloadDomains = document.getElementById("btnDownloadDomains");

  const now = new Date();
  bioCountdownEl.textContent = String(calculateBiometricDaysRemaining(now));
  incidentInput.value = toDatetimeLocalValue(now);

  let currentDeadlines = null;

  function renderDeadlines() {
    clearEl(calcResults);
    const base = incidentInput.value ? new Date(incidentInput.value) : new Date();
    currentDeadlines = calculateIncidentDeadlines(base);
    if (!currentDeadlines) return;

    const cards = [
      { badge: "+2 DÍAS", ...currentDeadlines.processorToController },
      { badge: "+5 DÍAS", ...currentDeadlines.controllerToAuthority },
      { badge: "INMEDIATO", ...currentDeadlines.dataSubjects },
      { badge: "+15 DÍAS", ...currentDeadlines.citizenRightsResponse }
    ];

    for (const entry of cards) {
      const cell = createEl("div", { className: "timeline-cell" }, [
        createEl("div", { className: "timeline-badge", text: entry.badge }),
        createEl("div", { className: "timeline-label", text: entry.label }),
        createEl("div", { className: "timeline-value", text: entry.formatted })
      ]);
      calcResults.appendChild(cell);
    }

    renderNoticeDraft();
  }

  function renderNoticeDraft() {
    noticeOutput.value = generateLopdpNotice(noticeType.value, noticeEntity.value, currentDeadlines);
  }

  incidentInput.addEventListener("input", renderDeadlines);
  noticeType.addEventListener("change", renderNoticeDraft);
  noticeEntity.addEventListener("input", renderNoticeDraft);

  btnCopyNotice?.addEventListener("click", () => {
    copyToClipboard(noticeOutput.value, lopdpNoticeStatus, "Borrador LOPDP copiado al portapapeles.");
  });

  btnPrintNotice?.addEventListener("click", () => {
    window.print();
  });

  // Visor JSON auditable (reglas + dominios)
  const auditableBundle = {
    scam_rules_ec: rules,
    official_domains_ec: {
      schema_version: officialDomains.schema_version,
      updated_at: officialDomains.updated_at,
      official_gov_suffixes: officialDomains.official_gov_suffixes,
      official_trusted_domains: officialDomains.official_trusted_domains
    }
  };
  rulesViewer.textContent = JSON.stringify(auditableBundle, null, 2);

  btnDownloadRules?.addEventListener("click", () => {
    downloadJson(rules, "scam_rules_ec.json");
  });

  btnDownloadDomains?.addEventListener("click", () => {
    downloadJson(officialDomains, "official_domains_ec.json");
  });

  renderDeadlines();
}
