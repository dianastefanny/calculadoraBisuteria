import { Modal, Pressable, Text, View } from "react-native";

import { CANVAS_BG, INK_TEXT, MUTED_TEXT } from "@/constants/app-theme";

export type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  // Por defecto "Cancelar". Con null (no basta con omitirlo) el diálogo se
  // convierte en un aviso de un solo botón, para errores que el usuario debe
  // reconocer explícitamente.
  cancelLabel?: string | null;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
};

/**
 * Diálogo modal centrado para confirmaciones ("¿Seguro que deseas
 * eliminar...?") o avisos de un solo botón (ver `cancelLabel`).
 *
 * A diferencia de FormError, siempre queda visible aunque el usuario esté
 * desplazado en una lista larga. Es controlado: la pantalla gestiona
 * `visible` y define la acción de cada botón. Con `destructive`, el botón
 * de confirmar se muestra en rojo para acciones irreversibles.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const closeOnBackdrop = onCancel ?? onConfirm;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={closeOnBackdrop}
    >
      {/* Tocar fuera de la tarjeta equivale a cancelar o, en un aviso de
          un solo botón, a confirmar. */}
      <Pressable
        onPress={closeOnBackdrop}
        className="flex-1 items-center justify-center bg-black/50 p-6"
      >
        <Pressable
          className={`w-full max-w-sm rounded-2xl p-5 shadow-md shadow-black/20 ${CANVAS_BG}`}
        >
          <Text className={`text-lg font-extrabold ${INK_TEXT}`}>
            {title}
          </Text>
          <Text className={`mt-2 ${MUTED_TEXT}`}>{message}</Text>

          <View className="mt-5 flex-row justify-end gap-4">
            {cancelLabel && (
              <Pressable onPress={onCancel} hitSlop={8}>
                <Text className={`font-bold ${MUTED_TEXT}`}>
                  {cancelLabel}
                </Text>
              </Pressable>
            )}
            <Pressable onPress={onConfirm} hitSlop={8}>
              <Text
                className={`font-bold ${destructive ? "text-brand-error" : "text-brand-green"}`}
              >
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
