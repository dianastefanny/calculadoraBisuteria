import { Text } from "react-native";

import { MUTED_TEXT } from "@/constants/app-theme";

export type LinkTextProps = {
  label: string;
  actionLabel: string;
  onPress: () => void;
  className?: string;
};

/**
 * Texto con una acción en línea al final (ej. "¿No tienes cuenta?
 * Regístrate"). Solo `actionLabel` es tocable; `label` es texto estático.
 */
export function LinkText({
  label,
  actionLabel,
  onPress,
  className = "",
}: LinkTextProps) {
  return (
    <Text className={`text-center ${MUTED_TEXT} ${className}`}>
      {label}{" "}
      <Text
        onPress={onPress}
        className="font-bold text-brand-turquoise underline"
      >
        {actionLabel}
      </Text>
    </Text>
  );
}
