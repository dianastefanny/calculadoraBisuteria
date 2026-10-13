import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { cssInterop } from "nativewind";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from "react-native";

import { AppColors } from "@/constants/app-theme";

// Habilita className en LinearGradient: al ser un componente de terceros,
// NativeWind no lo soporta por defecto.
cssInterop(LinearGradient, { className: "style" });

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "light";
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  // "sm": variante compacta (menos relleno y texto más pequeño) para
  // acciones secundarias dentro de formularios densos.
  size?: "md" | "sm";
  className?: string;
} & Omit<PressableProps, "onPress" | "style" | "children" | "disabled">;

/**
 * Botón de la marca con tres variantes:
 * - primary: degradado turquesa → verde, para la acción principal.
 * - secondary: verde sólido, para acciones secundarias.
 * - light: fondo blanco, para usar sobre superficies de color.
 *
 * Con `loading` muestra un indicador de actividad en lugar del texto y se
 * deshabilita, lo que evita envíos duplicados mientras se espera la
 * respuesta del servidor.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  size = "md",
  className = "",
  ...pressableProps
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const isLight = variant === "light";
  const isSmall = size === "sm";
  // Relleno interno; en la variante primaria se aplica al degradado.
  const padding = isSmall ? "px-3 py-2" : "p-4";
  const content = loading ? (
    <ActivityIndicator color={isLight ? AppColors.background : AppColors.white} />
  ) : (
    <View className="flex-row items-center justify-center gap-2">
      {icon && (
        <Ionicons
          name={icon}
          size={isSmall ? 16 : 18}
          color={isLight ? AppColors.green : AppColors.white}
        />
      )}
      <Text
        className={`text-center font-extrabold ${isSmall ? "text-sm" : ""} ${isLight ? "text-brand-background" : "text-white"}`}
      >
        {label}
      </Text>
    </View>
  );

  if (isLight) {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        className={`rounded-2xl bg-white ${padding} ${isDisabled ? "opacity-60" : ""} ${className}`}
        {...pressableProps}
      >
        {content}
      </Pressable>
    );
  }

  if (variant === "secondary") {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        className={`rounded-[9px] bg-brand-green ${padding} ${isDisabled ? "opacity-60" : ""} ${className}`}
        {...pressableProps}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      className={`overflow-hidden rounded-[9px] ${isDisabled ? "opacity-60" : ""} ${className}`}
      {...pressableProps}
    >
      <LinearGradient
        colors={[AppColors.turquoise, AppColors.green]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        className={`rounded-[9px] ${padding}`}
      >
        {content}
      </LinearGradient>
    </Pressable>
  );
}
