import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextStyle,
  type TextInputProps,
} from "react-native";

import { useCompactField } from "@/components/field-density";
import { INK_TEXT, useThemeColors } from "@/constants/app-theme";

export type TextFieldProps = {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  placeholder?: string;
  secureTextEntry?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  className?: string;
  inputClassName?: string;
  placeholderColor?: string;
  // Color del texto vía style y no vía className: en algunos dispositivos la
  // clase text-* no prevalece de forma fiable y el texto escrito queda
  // invisible.
  inputStyle?: TextStyle;
  // Fuerza la variante compacta. Si se omite, se hereda de FieldDensityContext
  // (compacta dentro de un FormModal, normal en el resto).
  compact?: boolean;
} & Omit<
  TextInputProps,
  "value" | "onChangeText" | "style" | "placeholderTextColor"
>;

/**
 * Campo de texto base de todos los formularios: etiqueta opcional, ícono a
 * la izquierda, mensaje de error y, en campos de contraseña, un control
 * para mostrar u ocultar el valor.
 */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  secureTextEntry = false,
  icon,
  className = "",
  inputClassName = "",
  placeholderColor,
  inputStyle,
  compact: compactProp,
  ...inputProps
}: TextFieldProps) {
  const compact = useCompactField(compactProp);
  // Visibilidad de la contraseña; solo aplica cuando secureTextEntry es true.
  const [hidden, setHidden] = useState(secureTextEntry);
  const hasError = Boolean(error);
  const theme = useThemeColors();

  return (
    <View className={`mb-4 ${className}`}>
      {label && <Text className={`mb-2 font-bold ${INK_TEXT}`}>{label}</Text>}
      <View className="relative justify-center">
        {icon && (
          <View className="absolute left-3 z-10">
            <Ionicons name={icon} size={18} color={theme.mutedInk} />
          </View>
        )}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={placeholderColor ?? theme.mutedInk}
          secureTextEntry={secureTextEntry && hidden}
          style={inputStyle ?? { color: theme.ink }}
          className={`rounded-[9px] border bg-brand-input ${compact ? "px-3 py-2" : "p-[13px]"} ${
            icon ? "pl-10" : ""
          } ${secureTextEntry ? "pr-10" : ""} ${
            hasError ? "border-brand-error" : "border-brand-input-border"
          } ${inputClassName}`}
          {...inputProps}
        />
        {secureTextEntry && (
          // Alterna entre mostrar y ocultar la contraseña.
          <Pressable
            onPress={() => setHidden((h) => !h)}
            className="absolute right-3"
            hitSlop={8}
          >
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={18}
              color={theme.mutedInk}
            />
          </Pressable>
        )}
      </View>
      {hasError && <Text className="mt-1 text-brand-error">{error}</Text>}
    </View>
  );
}
