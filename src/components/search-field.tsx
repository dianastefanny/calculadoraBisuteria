import { TextField, type TextFieldProps } from "@/components/text-field";

export type SearchFieldProps = Omit<TextFieldProps, "icon" | "secureTextEntry">;

/**
 * Campo de búsqueda de los listados: un TextField con el ícono de lupa
 * fijo. El filtrado lo hace cada pantalla con matchesSearch.
 */
export function SearchField({
  placeholder = "Buscar...",
  ...props
}: SearchFieldProps) {
  return (
    <TextField icon="search-outline" placeholder={placeholder} {...props} />
  );
}

// Normaliza para comparar sin distinguir mayúsculas ni diacríticos: la
// descomposición NFD separa cada tilde de su letra y la expresión regular
// elimina esas marcas combinantes.
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Indica si `query` aparece dentro de `haystack`, sin distinguir mayúsculas
 * ni tildes. Una búsqueda vacía coincide con todo, de modo que la lista se
 * muestra completa mientras no se escriba nada.
 */
export function matchesSearch(haystack: string, query: string) {
  if (!query.trim()) return true;
  return normalize(haystack).includes(normalize(query));
}
