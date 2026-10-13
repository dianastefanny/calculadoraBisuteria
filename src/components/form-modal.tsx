import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { FieldDensityContext } from "@/components/field-density";
import { CANVAS_BG, INK_TEXT, MUTED_TEXT } from "@/constants/app-theme";

export type FormModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  // Texto de la acción principal ("Crear", "Guardar cambios"...).
  submitLabel: string;
  onSubmit: () => void;
  submitting?: boolean;
  // Contenido desplazable del formulario.
  children: ReactNode;
  // Modales secundarios abiertos desde el formulario (por ejemplo, crear un
  // tipo nuevo); se renderizan dentro del mismo Modal para quedar encima.
  after?: ReactNode;
};

/**
 * Contenedor modal común a todos los formularios de la app. Centraliza las
 * reglas de presentación para pantallas pequeñas:
 *
 * - Altura máxima del 92 % de la pantalla: el contenido se desplaza y el
 *   título y las acciones permanecen visibles.
 * - El fondo es una capa independiente que cierra el formulario al tocarla.
 *   La tarjeta no se anida en un Pressable porque competiría con el
 *   ScrollView por el gesto y el desplazamiento se trabaría.
 * - Provee la densidad compacta a los campos (FieldDensityContext).
 */
export function FormModal({
  visible,
  onClose,
  title,
  submitLabel,
  onSubmit,
  submitting = false,
  children,
  after,
}: FormModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center p-6">
        <Pressable onPress={onClose} className="absolute inset-0 bg-black/50" />
        <View
          className={`w-full max-w-sm rounded-2xl p-5 shadow-md shadow-black/20 ${CANVAS_BG}`}
          style={{ maxHeight: "92%" }}
        >
          <Text className={`mb-3 text-lg font-extrabold ${INK_TEXT}`}>{title}</Text>

          <FieldDensityContext.Provider value="compact">
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
              {children}
            </ScrollView>
          </FieldDensityContext.Provider>

          <View className="mt-2 flex-row items-center justify-end gap-4">
            <Pressable onPress={onClose} hitSlop={8}>
              <Text className={`font-bold ${MUTED_TEXT}`}>Cancelar</Text>
            </Pressable>
            {/* shrink permite que un texto largo se ajuste sin desplazar
                "Cancelar" fuera de la tarjeta. */}
            <Button
              label={submitLabel}
              onPress={onSubmit}
              loading={submitting}
              className="shrink px-6 py-3"
            />
          </View>
        </View>
      </View>
      {after}
    </Modal>
  );
}
