/**
 * Validador matemático oficial de Cédula y RUC del Ecuador (Módulo 10 / Módulo 11)
 * y Escudo automático de Datos Personales (PII: cédulas, RUC, celulares EC y tarjetas Luhn).
 * Módulo puro 100% local (compatible con navegador y Node.js).
 */

export const PROVINCIAS_EC = {
  "01": "Azuay",
  "02": "Bolívar",
  "03": "Cañar",
  "04": "Carchi",
  "05": "Cotopaxi",
  "06": "Chimborazo",
  "07": "El Oro",
  "08": "Esmeraldas",
  "09": "Guayas",
  "10": "Imbabura",
  "11": "Loja",
  "12": "Los Ríos",
  "13": "Manabí",
  "14": "Morona Santiago",
  "15": "Napo",
  "16": "Pastaza",
  "17": "Pichincha",
  "18": "Tungurahua",
  "19": "Zamora Chinchipe",
  "20": "Galápagos",
  "21": "Sucumbíos",
  "22": "Orellana",
  "23": "Santo Domingo de los Tsáchilas",
  "24": "Santa Elena",
  "30": "Ecuatorianos en el exterior"
};

function validateCedulaMod10(digits10) {
  const coeff = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let val = Number(digits10[i]) * coeff[i];
    if (val >= 10) val -= 9;
    sum += val;
  }
  return (10 - (sum % 10)) % 10 === Number(digits10[9]);
}

function validateMod11(digits, coeff, checkIndex) {
  let sum = 0;
  for (let i = 0; i < coeff.length; i++) {
    sum += Number(digits[i]) * coeff[i];
  }
  const rem = sum % 11;
  const verifier = rem === 0 ? 0 : 11 - rem;
  return verifier === Number(digits[checkIndex]);
}

/**
 * Valida la estructura y el dígito verificador de una Cédula (10) o RUC (13) de Ecuador.
 */
export function validateEcuadorId(raw) {
  const clean = String(raw || "").replace(/[\s-]/g, "");
  if (!/^\d{10}$|^\d{13}$/.test(clean)) {
    return {
      valid: false,
      reason: "Debe tener exactamente 10 dígitos (Cédula) o 13 dígitos (RUC)."
    };
  }

  const provCode = clean.slice(0, 2);
  const provincia = PROVINCIAS_EC[provCode];
  if (!provincia) {
    return {
      valid: false,
      reason: `Código de provincia inválido (${provCode}). En Ecuador va de 01 a 24 o 30.`
    };
  }

  const third = Number(clean[2]);
  const isRuc = clean.length === 13;
  const estab = isRuc ? clean.slice(10) : null;
  if (isRuc && Number(estab) < 1) {
    return {
      valid: false,
      reason: "El establecimiento del RUC (últimos 3 dígitos) no puede ser 000."
    };
  }

  if (third >= 0 && third <= 5) {
    const ok = validateCedulaMod10(clean.slice(0, 10));
    return {
      valid: ok,
      type: isRuc ? "RUC Persona Natural" : "Cédula de Ciudadanía",
      provincia: `${provCode} · ${provincia}`,
      estab,
      reason: ok
        ? "El dígito verificador (Módulo 10) es matemáticamente correcto."
        : "Dígito verificador incorrecto (Módulo 10): el número fue mal escrito o inventado."
    };
  }

  if (isRuc && third === 6) {
    const ok = validateMod11(clean, [3, 2, 7, 6, 5, 4, 3, 2], 8) && clean.slice(9, 13) !== "0000";
    return {
      valid: ok,
      type: "RUC Entidad Pública",
      provincia: `${provCode} · ${provincia}`,
      estab,
      reason: ok
        ? "El dígito verificador (Módulo 11 — Sector Público) es válido."
        : "No supera la validación Módulo 11 de entidad pública."
    };
  }

  if (isRuc && third === 9) {
    const ok = validateMod11(clean, [4, 3, 2, 7, 6, 5, 4, 3, 2], 9);
    return {
      valid: ok,
      type: "RUC Sociedad Privada / Extranjera",
      provincia: `${provCode} · ${provincia}`,
      estab,
      reason: ok
        ? "El dígito verificador (Módulo 11 — Sociedad) es válido."
        : "No supera la validación Módulo 11 de sociedad privada."
    };
  }

  return {
    valid: false,
    reason: `El tercer dígito (${third}) no corresponde a una cédula ni RUC válido en Ecuador.`
  };
}

/**
 * Validación de algoritmo de Luhn para detectar números de tarjeta bancaria.
 */
export function passesLuhn(numStr) {
  const d = String(numStr || "").replace(/\D/g, "");
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

/**
 * Detecta y enmascara automáticamente datos personales ecuatorianos en un texto
 * antes de compartir alertas por WhatsApp o redes.
 */
export function detectAndMaskPii(text) {
  const found = [];
  let masked = String(text || "");

  // Tarjetas bancarias (Luhn, evaluar primero para no confundir subcadenas)
  masked = masked.replace(/\b(?:\d[ -]?){15,16}\b/g, (m) => {
    if (passesLuhn(m)) {
      found.push("Número de tarjeta bancaria");
      const digits = m.replace(/\D/g, "");
      return "•••• •••• •••• " + digits.slice(-4);
    }
    return m;
  });

  // Cédulas y RUCs válidos en Ecuador
  masked = masked.replace(/\b(\d{10}|\d{13})\b/g, (m) => {
    if (validateEcuadorId(m).valid) {
      found.push(m.length === 13 ? "RUC ecuatoriano" : "Cédula ecuatoriana");
      return m.slice(0, 2) + "••••••" + m.slice(-2);
    }
    return m;
  });

  // Teléfonos celulares de Ecuador (09XXXXXXXX o +593 9XXXXXXXX)
  masked = masked.replace(/(?:\+593\s?9\d{8}|\b09\d{8}\b)/g, (m) => {
    found.push("Teléfono celular EC");
    return m.slice(0, 3) + "•••••" + m.slice(-2);
  });

  return { found: Array.from(new Set(found)), masked };
}
