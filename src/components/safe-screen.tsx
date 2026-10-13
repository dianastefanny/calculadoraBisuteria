import { cssInterop } from "nativewind";
import type { ReactNode } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { CANVAS_BG } from "@/constants/app-theme";

// Habilita className en el SafeAreaView de react-native-safe-area-context:
// al ser un componente de terceros, NativeWind no lo soporta por defecto.
cssInterop(SafeAreaView, { className: "style" });

export type SafeScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  className?: string;
  contentContainerClassName?: string;
};

/**
 * Contenedor base de las pantallas fuera de la navegación por pestañas
 * (inicio de sesión, registro, recuperación de contraseña).
 *
 * Aplica el fondo del tema y respeta las áreas seguras del dispositivo
 * (barra de estado, notch y barra de navegación del sistema). Con `scroll`,
 * el contenido se desplaza cuando no cabe en pantalla.
 */
export function SafeScreen({
  children,
  scroll = false,
  edges = ["top", "bottom"],
  className = "",
  contentContainerClassName = "",
}: SafeScreenProps) {
  if (scroll) {
    return (
      <SafeAreaView edges={edges} className={`flex-1 ${CANVAS_BG} ${className}`}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName={`px-7 pb-8 pt-6 ${contentContainerClassName}`}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={edges}
      className={`flex-1 ${CANVAS_BG} px-7 pb-8 pt-6 ${className}`}
    >
      {children}
    </SafeAreaView>
  );
}
