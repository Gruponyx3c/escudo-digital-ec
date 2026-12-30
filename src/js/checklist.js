/**
 * Plan anti-suplantación persistente en localStorage + Modo Lectura Grande (Familia).
 */

import { clearEl, copyToClipboard, createEl } from "./safe_dom.js";

export const STORAGE_CHECKLIST = "onyx_escudo_checklist_v1";
export const STORAGE_FAMILY = "onyx_escudo_family_v1";

export const CHECKLIST_GROUPS = [
  {
    group: "Autenticación (2FA y Claves)",
    items: [
      { id: "auth-1", text: "Activar verificación en dos pasos (2FA) con app autenticadora en tu correo principal." },
      { id: "auth-2", text: "Activar la verificación en dos pasos (PIN) en WhatsApp." },
      { id: "auth-3", text: "Usar contraseñas únicas y fuertes (no repetir claves ni usar cédula o fecha de nacimiento)." }
    ]
  },
  {
    group: "Biometría y KYC",
    items: [
      { id: "bio-1", text: "Desactivar el acceso biométrico en apps sensibles donde prefieras contraseña o PIN fuerte." },
      { id: "bio-2", text: "No enviar fotos de tu cédula ni selfies a enlaces recibidos por WhatsApp, SMS o correo." }
    ]
  },
  {
    group: "Operadora y SIM Swap",
    items: [
      { id: "sim-1", text: "Configurar un PIN de tarjeta SIM en tu teléfono." },
      { id: "sim-2", text: "Si pierdes señal sin motivo durante mucho tiempo, llama de inmediato a tu operadora desde otro número." }
    ]
  },
  {
    group: "Bancos y Alertas",
    items: [
      { id: "bank-1", text: "Activar notificaciones push/correo por cada movimiento, transferencia o ingreso en tus bancos." },
      { id: "bank-2", text: "Revisar periódicamente tu historial crediticio en canales oficiales (equifax.com.ec/miscreditos)." }
    ]
  },
  {
    group: "Si sospechas estafa",
    items: [
      { id: "scam-1", text: "No responder, no abrir enlaces y tomar capturas de pantalla como evidencia." },
      { id: "scam-2", text: "Verificar siempre llamando al número oficial del reverso de tu tarjeta o entrando manualmente a .gob.ec." }
    ]
  }
];

function loadChecklistState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_CHECKLIST) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveChecklistState(state) {
  try {
    localStorage.setItem(STORAGE_CHECKLIST, JSON.stringify(state));
  } catch {
    // Modo privado o sin cuota
  }
}

export function initFamilyMode(toggles = []) {
  const validToggles = toggles.filter(Boolean);

  function applyFamilyMode(enabled) {
    document.body.classList.toggle("family-mode", enabled);
    for (const toggle of validToggles) {
      toggle.checked = enabled;
    }
    try {
      localStorage.setItem(STORAGE_FAMILY, enabled ? "1" : "0");
    } catch {
      // Ignorar si localStorage está restringido
    }
  }

  let initial = false;
  try {
    initial = localStorage.getItem(STORAGE_FAMILY) === "1";
  } catch {
    initial = false;
  }
  applyFamilyMode(initial);

  for (const toggle of validToggles) {
    toggle.addEventListener("change", () => {
      applyFamilyMode(toggle.checked);
    });
  }
}

export function initChecklist() {
  const container = document.getElementById("checklistContainer");
  const progressText = document.getElementById("progressText");
  const progressCount = document.getElementById("progressCount");
  const progressFill = document.getElementById("progressFill");
  const btnReset = document.getElementById("btnResetChecklist");
  const btnPrint = document.getElementById("btnPrintChecklist");
  const btnCopyWa = document.getElementById("btnCopyWaMsg");
  const waMsg = document.getElementById("whatsappMsg");
  const waNotice = document.getElementById("waNotice");

  function render() {
    clearEl(container);
    const state = loadChecklistState();
    let total = 0;
    let done = 0;

    CHECKLIST_GROUPS.forEach((grp, idx) => {
      const leftRail = createEl("div", {}, [
        createEl("span", {
          className: "check-chapter-num",
          text: `CAPÍTULO ${String(idx + 1).padStart(2, "0")}`
        }),
        createEl("h3", { className: "check-chapter-title", text: grp.group })
      ]);

      const rightList = createEl("div");
      for (const item of grp.items) {
        total++;
        const checked = Boolean(state[item.id]);
        if (checked) done++;

        const cb = createEl("input", { attrs: { type: "checkbox" } });
        cb.checked = checked;
        cb.addEventListener("change", () => {
          const next = loadChecklistState();
          next[item.id] = cb.checked;
          saveChecklistState(next);
          render();
        });

        rightList.appendChild(
          createEl("label", { className: `check-item${checked ? " done" : ""}` }, [
            cb,
            createEl("span", { className: "check-text", text: item.text })
          ])
        );
      }

      container.appendChild(createEl("section", { className: "check-chapter" }, [leftRail, rightList]));
    });

    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    progressText.textContent = `${pct}%`;
    progressCount.textContent = `${done} de ${total} acciones completadas`;
    progressFill.value = pct;
    progressFill.textContent = `${pct}%`;
  }

  btnReset?.addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_CHECKLIST);
    } catch {
      // Ignorar
    }
    render();
  });

  btnPrint?.addEventListener("click", () => {
    window.print();
  });

  btnCopyWa?.addEventListener("click", () => {
    copyToClipboard(waMsg.value, waNotice, "Mensaje copiado. Listo para pegar en WhatsApp.");
  });

  render();
}
