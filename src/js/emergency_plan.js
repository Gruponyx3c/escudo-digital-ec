/**
 * Estación 02 · Protocolo «Ya caí» (Contención primeros 15 minutos + Constancia)
 * y Modo Pánico SÍ/NO ante llamadas o chats en vivo.
 */

import { clearEl, copyToClipboard, createEl } from "./safe_dom.js";

export const PANIC_QUESTIONS = [
  "¿Te están pidiendo un código que acaba de llegar por SMS, tu clave bancaria o tu código dactilar?",
  "¿Te amenazan con bloquear tu cuenta o cédula hoy, o te prometen un bono o devolución inmediata?",
  "¿Te piden transferir dinero, instalar una aplicación o enviar foto de tu cédula por WhatsApp?"
];

/**
 * Construye una línea de tiempo ordenada de contención para los primeros 15 minutos.
 */
export function buildEmergencyTimeline(checkedKeys) {
  const checked = Array.isArray(checkedKeys) ? checkedKeys : [];
  if (!checked.length) return [];

  const timeline = [];
  if (checked.includes("bank") || checked.includes("transfer")) {
    timeline.push([
      "MINUTO 01",
      "Bloquea de inmediato tu banca móvil y tarjetas llamando al número oficial del reverso de tu tarjeta. Pide bloqueo preventivo y número de ticket."
    ]);
  }
  if (checked.includes("apk")) {
    timeline.push([
      "MINUTO 02",
      "Activa Modo Avión o apaga Wi-Fi/datos para cortar el control remoto. Desinstala la app .apk desconocida y NO abras banca móvil hasta restaurar el equipo."
    ]);
  }
  if (checked.includes("otp")) {
    timeline.push([
      "MINUTO 03",
      "Si diste el código de 6 dígitos de WhatsApp: vuelve a registrar tu número en WhatsApp para expulsar al atacante y activa Verificación en dos pasos (PIN). Si era OTP bancario, llama al banco ahora."
    ]);
  }
  if (checked.includes("id")) {
    timeline.push([
      "MINUTO 06",
      "No respondas más al estafador. Desactiva acceso biométrico en apps sensibles, activa alertas push bancarias y revisa tu historial en equifax.com.ec/miscreditos."
    ]);
  }
  timeline.push([
    "MINUTO 10",
    "Cambia la contraseña de tu correo principal y activa doble factor (2FA) con app autenticadora."
  ]);
  timeline.push([
    "MINUTO 15",
    "Guarda capturas de pantalla (número, hora, mensajes, comprobantes) sin borrar el chat. Presenta denuncia formal en la Fiscalía General del Estado (fiscalia.gob.ec) y reporta uso indebido de datos en spdp.gob.ec."
  ]);
  return timeline;
}

/**
 * Genera una constancia editable de hechos para banco, Fiscalía o SPDP.
 */
export function buildIncidentStatement(checkedKeys, dateStr) {
  const nowStr = dateStr || new Date().toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" });
  return [
    "CONSTANCIA PERSONAL DE INCIDENTE / PRESUNTA ESTAFA DIGITAL (ECUADOR)",
    `Fecha y hora de registro: ${nowStr}`,
    `Eventos reportados: ${(checkedKeys || []).join(", ").toUpperCase()}`,
    "Número / correo / enlace del remitente (desarmado): [anotar aquí]",
    "Entidad afectada / banco / número de ticket de bloqueo: [anotar aquí]",
    "Evidencias resguardadas: capturas de pantalla de chat, registro de llamadas y comprobantes.",
    "Nota: borrador generado localmente en Escudo Digital Ecuador (ONYXGROUP) como apoyo ciudadano."
  ].join("\n");
}

export function initEmergencyHub({ speakText, stopSpeaking }) {
  const emergencyOut = document.getElementById("emergencyPlanOut");
  let lastSpeech = "";

  function renderPlan() {
    const checked = Array.from(document.querySelectorAll("#compromiseChecks input:checked")).map((c) => c.value);
    clearEl(emergencyOut);
    if (!checked.length) {
      emergencyOut.appendChild(
        createEl("div", {
          className: "inline-notice show",
          text: "Marca al menos una opción de lo que ocurrió para armar tu plan personalizado."
        })
      );
      emergencyOut.classList.remove("hidden");
      return;
    }

    const timeline = buildEmergencyTimeline(checked);
    const planBox = createEl("div", { className: "verdict-monument verdict-critico" });
    planBox.appendChild(createEl("div", { className: "verdict-kicker", text: "PLAN DE CONTENCIÓN INMEDIATA · PRÓXIMOS 15 MINUTOS" }));
    planBox.appendChild(createEl("h3", { className: "verdict-word", text: "Actúa en este orden exacto." }));

    const listWrap = createEl("div", { className: "mt-4" });
    timeline.forEach(([min, txt]) => {
      listWrap.appendChild(
        createEl("div", { className: "timeline-row" }, [
          createEl("span", { className: "timeline-min", text: min }),
          createEl("p", { text: txt })
        ])
      );
    });
    planBox.appendChild(listWrap);

    const ta = createEl("textarea", { className: "textarea-sans mt-3" });
    ta.value = buildIncidentStatement(checked);
    const noticeEl = createEl("div", { className: "inline-notice" });
    const btnCopy = createEl("button", {
      className: "btn btn-primary btn-sm mt-3",
      text: "Copiar constancia para banco / Fiscalía",
      attrs: { type: "button" }
    });
    btnCopy.addEventListener("click", () => copyToClipboard(ta.value, noticeEl, "Constancia de hechos copiada."));

    planBox.appendChild(createEl("div", { className: "guidance-subhead mt-4", text: "Constancia de hechos (editable para banco o Fiscalía)" }));
    planBox.appendChild(ta);
    planBox.appendChild(btnCopy);
    planBox.appendChild(noticeEl);
    emergencyOut.appendChild(planBox);
    emergencyOut.classList.remove("hidden");

    lastSpeech = "Plan de emergencia para los próximos quince minutos. " + timeline.map(([m, t]) => `${m}: ${t}`).join(" ");
  }

  document.getElementById("btnBuildEmergencyPlan")?.addEventListener("click", renderPlan);
  document.getElementById("btnSpeakEmergency")?.addEventListener("click", () => {
    if (!lastSpeech) renderPlan();
    if (lastSpeech) speakText?.(lastSpeech);
  });

  // Modo Pánico SÍ/NO
  const container = document.getElementById("panicContainer");
  const btnReset = document.getElementById("btnPanicReset");

  function renderStep(stepIndex) {
    clearEl(container);
    stopSpeaking?.();
    if (stepIndex >= PANIC_QUESTIONS.length) {
      container.appendChild(
        createEl("div", { className: "verdict-monument verdict-bajo mt-2" }, [
          createEl("div", { className: "verdict-kicker", text: "SIN SEÑALES DE ROBO INMEDIATO" }),
          createEl("h3", { className: "verdict-word", text: "Tómate un minuto y confirma." }),
          createEl("p", {
            className: "mt-3",
            text: "No marcaste las tácticas más peligrosas de estafa en vivo. Aun así, si sientes presión o duda, cuelga y llama tú mismo al número oficial del reverso de tu tarjeta."
          })
        ])
      );
      return;
    }

    const question = PANIC_QUESTIONS[stepIndex];
    container.appendChild(
      createEl("div", { className: "mono small", text: `PREGUNTA 0${stepIndex + 1} DE 0${PANIC_QUESTIONS.length}` })
    );
    container.appendChild(createEl("h3", { className: "panic-question", text: question }));

    const btnYes = createEl("button", { className: "panic-choice choice-yes", text: "SÍ", attrs: { type: "button" } });
    const btnNo = createEl("button", { className: "panic-choice choice-no", text: "NO", attrs: { type: "button" } });

    btnYes.addEventListener("click", () => {
      clearEl(container);
      const alertText =
        "Cuelga ahora mismo. Es una estafa. Ningún banco, cooperativa ni institución pública del Ecuador pide códigos por llamada ni te amenaza con bloqueos inmediatos.";
      const box = createEl("div", { className: "verdict-monument verdict-critico mt-2" }, [
        createEl("div", { className: "verdict-kicker", text: "ALERTA INMEDIATA · ESTAFA EN CURSO" }),
        createEl("h3", { className: "verdict-word", text: "Cuelga o bloquea ahora." }),
        createEl("p", {
          className: "mt-3",
          text: "Ningún banco ni entidad pública del Ecuador pide códigos SMS, claves, transferencias ni código dactilar por llamada o WhatsApp."
        })
      ]);
      const hearBtn = createEl("button", {
        className: "btn btn-danger mt-4",
        text: "Escuchar alerta en voz alta",
        attrs: { type: "button" }
      });
      hearBtn.addEventListener("click", () => speakText?.(alertText));
      box.appendChild(hearBtn);
      container.appendChild(box);
      speakText?.(alertText);
    });

    btnNo.addEventListener("click", () => renderStep(stepIndex + 1));
    container.appendChild(createEl("div", { className: "panic-split" }, [btnYes, btnNo]));
    const speakQ = createEl("button", {
      className: "btn btn-ghost btn-sm mt-3",
      text: "Escuchar esta pregunta",
      attrs: { type: "button" }
    });
    speakQ.addEventListener("click", () => speakText?.(question));
    container.appendChild(speakQ);
  }

  btnReset?.addEventListener("click", () => renderStep(0));
  renderStep(0);
}
