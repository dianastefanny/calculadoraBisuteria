import { createContext, useContext } from "react";

// Densidad visual de TextField y SelectField:
// - "normal": tamaño estándar (autenticación, Cálculos...).
// - "compact": menor altura, para que los formularios modales con muchos
//   campos quepan en pantallas pequeñas.
// FormModal provee "compact" a todo su contenido, de modo que cualquier
// formulario nuevo adopta la variante sin configurarla campo por campo.
export type FieldDensity = "normal" | "compact";

export const FieldDensityContext = createContext<FieldDensity>("normal");

/** Resuelve la densidad: la prop explícita prevalece sobre el contexto. */
export function useCompactField(compactProp?: boolean) {
  const density = useContext(FieldDensityContext);
  return compactProp ?? density === "compact";
}
