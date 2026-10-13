import { useSyncExternalStore } from "react";

// -----------------------------------------------------------------------
// Moneda activa de la app, compartida mediante un store externo leído con
// useSyncExternalStore: todas las pantallas que muestran montos se
// actualizan en cuanto cambia, sin necesidad de un proveedor de contexto.
//
// Se persiste en la cuenta (configuration.currency, ver AppHeader) y se
// restaura al iniciar sesión (ver login.tsx).
//
// La moneda define la unidad en que el usuario registra y lee sus valores:
// no se realiza conversión cambiaria, solo cambian el símbolo y el formato.
// -----------------------------------------------------------------------

export type CurrencyCode = "COP" | "USD" | "EUR";

export type CurrencyOption = {
  code: CurrencyCode;
  symbol: string;
  trigger: string;
  label: string;
};

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: "COP", symbol: "COP $", trigger: "COP$", label: "PESOS (COP)" },
  { code: "USD", symbol: "US$", trigger: "USD$", label: "DÓLAR (USD)" },
  { code: "EUR", symbol: "€", trigger: "EUR€", label: "EURO (€)" },
];

let currency: CurrencyCode = "COP";
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCurrentCurrencyOption() {
  return (
    CURRENCY_OPTIONS.find((option) => option.code === currency) ??
    CURRENCY_OPTIONS[0]
  );
}

export function setCurrency(code: CurrencyCode) {
  currency = code;
  notify();
}

/** Devuelve la moneda activa y suscribe el componente a sus cambios. */
export function useCurrency() {
  return useSyncExternalStore(subscribe, getCurrentCurrencyOption);
}

const LOCALE_BY_CURRENCY: Record<CurrencyCode, string> = {
  COP: "es-CO",
  USD: "en-US",
  EUR: "es-ES",
};

/**
 * Formatea un monto con las convenciones locales de la moneda (separadores
 * de miles y decimales). Los pesos se muestran sin decimales, ya que los
 * centavos no se usan en la práctica; dólares y euros, con dos.
 */
export function formatAmount(
  value: number | string,
  currencyCode: CurrencyCode = "COP",
): string {
  const amount = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(amount)) return String(value);

  const decimals = currencyCode === "COP" ? 0 : 2;

  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currencyCode], {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}
