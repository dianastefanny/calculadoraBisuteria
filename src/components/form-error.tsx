import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View } from "react-native";

import { AppColors, CANVAS_BG, INK_TEXT } from "@/constants/app-theme";

export type FormErrorProps = {
  message?: string | null;
  variant?: "error" | "success";
  className?: string;
};

// Ícono y color asociados a cada tipo de aviso.
const VARIANT = {
  error: { icon: "warning" as const, color: AppColors.warning },
  success: { icon: "checkmark-circle" as const, color: AppColors.green },
};

/**
 * Aviso en línea dentro de un formulario, de error o de éxito. Se usa en
 * lugar de las alertas nativas para mantener el mensaje junto a los campos
 * y conservar el estilo de la app.
 *
 * Sin mensaje no renderiza nada, por lo que puede dejarse siempre montado y
 * controlarse solo con el estado del mensaje.
 */
export function FormError({
  message,
  variant = "error",
  className = "",
}: FormErrorProps) {
  if (!message) return null;

  const { icon, color } = VARIANT[variant];

  return (
    <View
      className={`mb-4 flex-row items-center gap-3 rounded-xl p-3 shadow-md shadow-black/20 ${CANVAS_BG} ${className}`}
    >
      <Ionicons name={icon} size={22} color={color} />
      <Text className={`flex-1 ${INK_TEXT}`}>{message}</Text>
    </View>
  );
}
