import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import {
  createMaterial,
  fetchCategories,
  getErrorMessage,
  MATERIAL_UNIT_OPTIONS,
  updateMaterial,
} from "@/api/client";
import { FormError } from "@/components/form-error";
import { FormModal } from "@/components/form-modal";
import { SelectField } from "@/components/select-field";
import { TextField } from "@/components/text-field";
import { INK_TEXT, useFieldTintProps } from "@/constants/app-theme";
import { parseNumberInput } from "@/constants/number-input";

// Material normalizado por client.js (mapMaterialFromApi).
export type ApiMaterial = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  unit: string;
  unitCost: string;
  stock: string;
};

export type MaterialFormModalProps = {
  visible: boolean;
  onClose: () => void;
  // Con un material el formulario funciona en modo edición; sin él, en modo creación.
  material?: ApiMaterial | null;
  // Se invoca tras guardar con éxito, para que la pantalla recargue la lista.
  onSaved: () => void;
};

const UNIT_OPTIONS = MATERIAL_UNIT_OPTIONS.map((option) => ({
  id: option.value,
  label: option.label,
}));

/**
 * Formulario de creación y edición de materiales: categoría, nombre, unidad
 * de medida, costo unitario y stock.
 *
 * Consume POST/PUT /materials y carga las categorías del usuario desde
 * GET /material-categories cada vez que se abre.
 */
export function MaterialFormModal({
  visible,
  onClose,
  material,
  onSaved,
}: MaterialFormModalProps) {
  const isEditing = Boolean(material);
  const fieldProps = useFieldTintProps();

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [stock, setStock] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Al abrir: carga las categorías y precarga el material en edición o
  // reinicia el formulario en creación.
  useEffect(() => {
    if (!visible) return;
    setError(null);
    setCategoryId(material?.categoryId ?? "");
    setName(material?.name ?? "");
    setUnit(material?.unit ?? "");
    setUnitCost(material?.unitCost ?? "");
    setStock(material?.stock ?? "");

    fetchCategories()
      .then(setCategories)
      .catch((err) => setError(getErrorMessage(err)));
  }, [visible, material]);

  const categoryOptions = categories.map((category) => ({
    id: category.id,
    label: category.name,
  }));

  // Valida los campos obligatorios y que los valores numéricos sean
  // interpretables antes de enviar; los errores del backend se muestran en
  // el mismo formulario.
  const save = async () => {
    if (!categoryId || !name.trim() || !unit || !unitCost) {
      setError("Completa categoría, nombre, unidad y costo unitario.");
      return;
    }
    if (parseNumberInput(unitCost) === null) {
      setError("El costo unitario no es un número válido.");
      return;
    }
    if (stock.trim() && parseNumberInput(stock) === null) {
      setError("El stock no es un número válido.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = { categoryId, name: name.trim(), unit, unitCost, stock };
      if (isEditing && material) {
        await updateMaterial(material.id, payload);
      } else {
        await createMaterial(payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      visible={visible}
      onClose={onClose}
      title={isEditing ? "Editar material" : "Nuevo material"}
      submitLabel={isEditing ? "Guardar cambios" : "Crear"}
      onSubmit={save}
      submitting={submitting}
    >
      <FormError message={error} />

      <SelectField
        label="Categoría"
        value={categoryId || null}
        placeholder="Seleccionar categoría..."
        options={categoryOptions}
        onSelect={setCategoryId}
        className="mb-3"
      />

      <Text className={`mb-1 font-bold ${INK_TEXT}`}>
        Nombre del material
      </Text>
      <TextField
        value={name}
        onChangeText={setName}
        placeholder="Ej. Mostacilla plateada 4 mm"
        className="mb-3"
        autoCorrect={false}
        {...fieldProps}
      />

      <SelectField
        label="Unidad de medida"
        value={unit || null}
        placeholder="Seleccionar unidad..."
        options={UNIT_OPTIONS}
        onSelect={setUnit}
        className="mb-3"
      />

      <View className="flex-row gap-3">
        <View style={{ flex: 1 }}>
          <Text className={`mb-1 font-bold ${INK_TEXT}`}>
            Costo unitario
          </Text>
          <TextField
            value={unitCost}
            onChangeText={setUnitCost}
            keyboardType="numeric"
            placeholder="0"
            className="mb-3"
            {...fieldProps}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text className={`mb-1 font-bold ${INK_TEXT}`}>
            Stock / Cantidad
          </Text>
          <TextField
            value={stock}
            onChangeText={setStock}
            keyboardType="numeric"
            placeholder="0"
            className="mb-3"
            {...fieldProps}
          />
        </View>
      </View>
    </FormModal>
  );
}
