import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { FormError } from "@/components/form-error";
import { FormModal } from "@/components/form-modal";
import { TextField, type TextFieldProps } from "@/components/text-field";
import { MUTED_TEXT, useFieldTintProps } from "@/constants/app-theme";

export type EditFieldModalField = Pick<
  TextFieldProps,
  "icon" | "keyboardType" | "autoCapitalize" | "secureTextEntry"
> & {
  key: string;
  // Se omite cuando el título del modal ya identifica el campo.
  label?: string;
  value: string;
  placeholder?: string;
  // Indicación bajo el campo (por ejemplo, los requisitos de la contraseña).
  helperText?: string;
};

export type EditFieldModalProps = {
  visible: boolean;
  title: string;
  fields: EditFieldModalField[];
  saveLabel?: string;
  // Devuelve el mensaje de error o null si los valores son válidos.
  validate?: (values: Record<string, string>) => string | null;
  onSave: (values: Record<string, string>) => void;
  onClose: () => void;
};

/**
 * Formulario genérico para editar uno o varios campos relacionados (nombre
 * y apellido, cambio de contraseña, un valor de configuración...).
 *
 * Trabaja sobre un borrador local: los cambios solo se entregan a `onSave`
 * si pasan la validación, y cancelar los descarta.
 */
export function EditFieldModal({
  visible,
  title,
  fields,
  saveLabel = "Guardar",
  validate,
  onSave,
  onClose,
}: EditFieldModalProps) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const fieldProps = useFieldTintProps();

  // Inicializa el borrador al abrir. Depende solo de `visible`: `fields`
  // cambia de referencia en cada render y reiniciaría lo que el usuario está
  // escribiendo.
  useEffect(() => {
    if (!visible) return;
    const initial: Record<string, string> = {};
    fields.forEach((field) => {
      initial[field.key] = field.value;
    });
    setDraft(initial);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const save = () => {
    const validationError = validate?.(draft) ?? null;
    if (validationError) {
      setError(validationError);
      return;
    }
    onSave(draft);
    onClose();
  };

  return (
    <FormModal
      visible={visible}
      onClose={onClose}
      title={title}
      submitLabel={saveLabel}
      onSubmit={save}
    >
      <FormError message={error} />

      {fields.map((field) => (
        <View key={field.key}>
          <TextField
            label={field.label}
            value={draft[field.key] ?? ""}
            onChangeText={(text) =>
              setDraft((current) => ({ ...current, [field.key]: text }))
            }
            placeholder={field.placeholder}
            icon={field.icon}
            keyboardType={field.keyboardType}
            autoCapitalize={field.autoCapitalize}
            secureTextEntry={field.secureTextEntry}
            autoCorrect={false}
            {...fieldProps}
          />
          {field.helperText && (
            <Text className={`-mt-3 mb-4 text-sm ${MUTED_TEXT}`}>
              {field.helperText}
            </Text>
          )}
        </View>
      ))}
    </FormModal>
  );
}
