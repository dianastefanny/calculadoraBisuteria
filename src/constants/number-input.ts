// -----------------------------------------------------------------------
// Interpretación de los números ingresados por el usuario (costos, stock,
// salario, porcentajes, cantidades). Admite las dos convenciones de
// separadores más comunes:
//
//   "8.000"    → 8000     (punto como separador de miles, como en Colombia)
//   "8,000"    → 8000     (coma como separador de miles, como en EE. UU.)
//   "2,50"     → 2.5      (coma decimal)
//   "2.50"     → 2.5      (punto decimal)
//   "1.234,56" → 1234.56  (miles con punto y decimales con coma)
//   "1,234.56" → 1234.56  (miles con coma y decimales con punto)
//
// Con un único separador: si lo siguen exactamente 3 dígitos (y la parte
// entera no es "0"), se trata como separador de miles; en otro caso, como
// decimal. Así, "1.5" y "0.500" son decimales y "1.500" es mil quinientos.
//
// Sin esta normalización, la API interpretaba "8.000" como 8 (un precio
// mil veces menor) y rechazaba "2,50" por no ser numérico.
// -----------------------------------------------------------------------

const THOUSANDS_GROUPS = (sep: string) =>
  new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`);

/** Devuelve el valor numérico del texto, o null si no es un número válido. */
export function parseNumberInput(text: string | number | null | undefined): number | null {
  if (typeof text === "number") return Number.isFinite(text) ? text : null;
  if (text == null) return null;

  // Descarta espacios y símbolos o códigos de moneda.
  const s = text.replace(/[\s$€]/g, "").replace(/^(COP|USD|US|EUR)/i, "");
  if (!s || !/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  let normalized: string;

  if (lastDot !== -1 && lastComma !== -1) {
    // Ambos separadores: el último es el decimal y el otro, el de miles.
    const decimalSep = lastDot > lastComma ? "." : ",";
    const thousandsSep = decimalSep === "." ? "," : ".";
    const [intPart, decPart, ...rest] = s.split(decimalSep);
    if (rest.length || !decPart || !/^\d+$/.test(decPart)) return null;
    if (!/^\d+$/.test(intPart) && !THOUSANDS_GROUPS(thousandsSep).test(intPart)) return null;
    normalized = `${intPart.split(thousandsSep).join("")}.${decPart}`;
  } else if (lastDot !== -1 || lastComma !== -1) {
    const sep = lastDot !== -1 ? "." : ",";
    const parts = s.split(sep);
    if (parts.length > 2) {
      // Separador repetido: solo es válido como agrupación de miles.
      if (!THOUSANDS_GROUPS(sep).test(s)) return null;
      normalized = parts.join("");
    } else {
      const [intPart, decPart] = parts;
      if (!intPart && !decPart) return null;
      const looksLikeThousands = THOUSANDS_GROUPS(sep).test(s) && intPart !== "0";
      normalized = looksLikeThousands
        ? `${intPart}${decPart}`
        : `${intPart || "0"}.${decPart || "0"}`;
    }
  } else {
    normalized = s;
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * Prepara un valor para la API: el número interpretado o undefined si está
 * vacío. Un texto no interpretable se envía sin cambios, para que la
 * validación del backend lo rechace en lugar de guardar un valor erróneo.
 */
export function toApiNumber(value: string | number | null | undefined) {
  if (value == null || value === "") return undefined;
  const parsed = parseNumberInput(value);
  return parsed ?? value;
}

/**
 * Convierte un valor de la API ("8000.00", "1.50") en texto para un campo
 * de formulario, sin ceros sobrantes ("8000", "1.5"). Como la API usa como
 * máximo 2 decimales, el resultado nunca se confunde con un separador de
 * miles al volver a interpretarse con parseNumberInput.
 */
export function toInputValue(value: string | number | null | undefined): string {
  if (value == null || value === "") return "";
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : String(value);
}
