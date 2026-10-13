import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { useCompactField } from "@/components/field-density";
import {
  CANVAS_BG,
  FIELD_TINT_BG,
  FIELD_TINT_BORDER,
  INK_TEXT,
  MUTED_TEXT,
  useThemeColors,
} from "@/constants/app-theme";

export type SelectFieldOption = {
  id: string;
  label: string;
  sublabel?: string;
};

export type SelectFieldProps = {
  label?: string;
  value: string | null;
  placeholder: string;
  options: SelectFieldOption[];
  onSelect: (id: string) => void;
  className?: string;
  // Render prop para reemplazar el campo por un disparador propio (por
  // ejemplo, un Button); recibe la función que abre la lista de opciones.
  trigger?: (open: () => void) => ReactNode;
  // Fuerza la variante compacta. Si se omite, se hereda de FieldDensityContext
  // (compacta dentro de un FormModal, normal en el resto).
  compact?: boolean;
};

/**
 * Selector de una opción. Las opciones se muestran en un modal en lugar de
 * un desplegable en línea, para no alterar la altura del formulario; al
 * elegir una, el modal se cierra.
 */
export function SelectField({
  label,
  value,
  placeholder,
  options,
  onSelect,
  className = "",
  trigger,
  compact: compactProp,
}: SelectFieldProps) {
  const compact = useCompactField(compactProp);
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value);
  const theme = useThemeColors();

  return (
    <View className={className}>
      {trigger ? (
        trigger(() => setOpen(true))
      ) : (
        <>
          {label && <Text className={`mb-1 font-bold ${INK_TEXT}`}>{label}</Text>}
          <Pressable
            onPress={() => setOpen(true)}
            className={`flex-row items-center justify-between rounded-[9px] border ${compact ? "px-3 py-2" : "p-[13px]"} ${FIELD_TINT_BORDER} ${FIELD_TINT_BG}`}
          >
            <Text
              className={selected ? INK_TEXT : MUTED_TEXT}
              numberOfLines={1}
            >
              {selected ? selected.label : placeholder}
            </Text>
            <Ionicons name="chevron-down" size={16} color={theme.mutedInk} />
          </Pressable>
        </>
      )}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View className="flex-1 items-center justify-center p-6">
          {/* El fondo es una capa independiente que cierra el modal al
              tocarla. La tarjeta no se anida en un Pressable: competiría con
              el ScrollView por el gesto y la lista se trabaría al
              desplazarla. */}
          <Pressable
            onPress={() => setOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <View
            className={`w-full max-w-xs rounded-2xl p-4 shadow-md shadow-black/20 ${CANVAS_BG}`}
          >
            {label && (
              <Text className={`mb-3 text-center font-extrabold ${INK_TEXT}`}>
                {label}
              </Text>
            )}
            <ScrollView style={{ maxHeight: 320 }}>
              {options.map((option) => (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    onSelect(option.id);
                    setOpen(false);
                  }}
                  className={`rounded-[9px] p-3 ${
                    option.id === value ? "bg-brand-input" : ""
                  }`}
                >
                  <Text className={`font-bold ${INK_TEXT}`}>
                    {option.label}
                  </Text>
                  {option.sublabel && (
                    <Text className={`text-sm ${MUTED_TEXT}`}>
                      {option.sublabel}
                    </Text>
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
