import type { ReactNode } from "react";
import { View } from "react-native";

export type CardProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Contenedor visual con el fondo, borde y radio de la marca. Es puramente
 * presentacional: agrupa contenido (un material, un resumen, una sección)
 * sin imponer estructura interna.
 */
export function Card({ children, className = "" }: CardProps) {
  return (
    <View
      className={`rounded-2xl border border-brand-input-border bg-brand-input p-[18px] ${className}`}
    >
      {children}
    </View>
  );
}
