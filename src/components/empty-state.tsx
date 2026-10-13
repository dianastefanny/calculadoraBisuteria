import { Text } from "react-native";

import { Card } from "@/components/card";
import { MUTED_TEXT } from "@/constants/app-theme";

export type EmptyStateProps = {
  message: string;
  className?: string;
};

/**
 * Mensaje para listas sin contenido: tanto cuando el usuario aún no ha
 * registrado nada como cuando una búsqueda no arroja resultados.
 */
export function EmptyState({ message, className = "mb-3" }: EmptyStateProps) {
  return (
    <Card className={className}>
      <Text className={`text-center ${MUTED_TEXT}`}>{message}</Text>
    </Card>
  );
}
