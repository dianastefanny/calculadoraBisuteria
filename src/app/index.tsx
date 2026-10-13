import { Redirect } from "expo-router";

/**
 * Ruta raíz de la app. No renderiza contenido propio: redirige de inmediato
 * al inicio de sesión, que es el punto de entrada de toda sesión.
 */
export default function Index() {
  return <Redirect href="/login" />;
}
