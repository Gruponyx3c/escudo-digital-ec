/**
 * Helpers estrictos para manipulación segura del DOM.
 * Regla del proyecto: CERO uso de innerHTML, outerHTML o insertAdjacentHTML.
 * Todo contenido de texto se inserta exclusivamente mediante textContent.
 */

export function clearEl(el) {
  if (!el) return;
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

/**
 * Crea un elemento DOM de forma segura.
 * @param {string} tag
 * @param {{ className?: string, text?: string, attrs?: Record<string, string> }} [options]
 * @param {Array<Node|string|null|undefined>} [children]
 * @returns {HTMLElement}
 */
export function createEl(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  if (options.className) {
    node.className = options.className;
  }
  if (options.text !== undefined && options.text !== null) {
    node.textContent = String(options.text);
  }
  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value !== undefined && value !== null) {
        node.setAttribute(key, String(value));
      }
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    if (typeof child === "string") {
      node.appendChild(document.createTextNode(child));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function showNotice(el, message) {
  if (!el) return;
  el.textContent = String(message || "");
  el.classList.add("show");
}

export function hideNotice(el) {
  if (!el) return;
  el.textContent = "";
  el.classList.remove("show");
}

export function copyToClipboard(text, noticeEl, okMsg) {
  const payload = String(text ?? "");
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(payload).then(
      () => {
        showNotice(noticeEl, okMsg);
        return true;
      },
      () => fallbackCopy(payload, noticeEl, okMsg)
    );
  }
  return Promise.resolve(fallbackCopy(payload, noticeEl, okMsg));
}

function fallbackCopy(text, noticeEl, okMsg) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.className = "sr-only";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (ok) {
      showNotice(noticeEl, okMsg);
      return true;
    }
  } catch {
    // Continúa al aviso manual
  }
  showNotice(noticeEl, "No se pudo copiar automáticamente. Copia el texto de forma manual.");
  return false;
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
