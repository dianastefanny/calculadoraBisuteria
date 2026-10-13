import { useEffect, useState } from "react";
import { Text } from "react-native";

import {
  createCostType,
  createIndirectCost,
  fetchCostTypes,
  getErrorMessage,
  updateIndirectCost,
} from "@/api/client";
import {
  EditFieldModal,
  type EditFieldModalField,
} from "@/components/edit-field-modal";
import { FormError } from "@/components/form-error";
import { FormModal } from "@/components/form-modal";
import { SelectField } from "@/components/select-field";
import { TextField } from "@/components/text-field";
import { INK_TEXT, useFieldTintProps } from "@/constants/app-theme";
import { parseNumberInput } from "@/constants/number-input";

// Identificador de la opción "+ Crear nuevo tipo de costo..." del selector:
// al elegirla se abre el formulario de tipo nuevo en lugar de seleccionarse.
const NEW_COST_TYPE_ID = "__new__";

// Costo indirecto normalizado por client.js (mapIndirectCostFromApi).
export type ApiIndirectCost = {
  id: string;
  costTypeId: string;
  costTypeName: string;
  name: string;
  monthlyAmount: string;
};

export type IndirectCostFormModalProps = {
  visible: boolean;
  onClose: () => void;
  // Con un costo el formulario funciona en modo edición; sin él, en modo creación.
  indirectCost?: ApiIndirectCost | null;
  // Se invoca tras guardar con éxito, para que la pantalla recargue la lista.
  onSaved: () => void;
};

/**
 * Formulario de creación y edición de costos indirectos: tipo, nombre y
 * valor mensual.
 *
 * Consume POST/PUT /indirect-costs y GET/POST /cost-types. Además de los
 * tipos creados con la cuenta, el usuario puede registrar uno nuevo desde
 * el propio selector sin salir del formulario.
 */
export function IndirectCostFormModal({
  visible,
  onClose,
  indirectCost,
  onSaved,
}: IndirectCostFormModalProps) {
  const isEditing = Boolean(indirectCost);
  const fieldProps = useFieldTintProps();

  const [costTypes, setCostTypes] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [costTypeId, setCostTypeId] = useState("");
  const [name, setName] = useState("");
  const [monthlyAmount, setMonthlyAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Estado del formulario secundario para crear un tipo de costo.
  const [creatingCostType, setCreatingCostType] = useState(false);
  const newCostTypeField: EditFieldModalField[] = [
    {
      key: "name",
      label: "Nombre del tipo de costo",
      value: "",
      placeholder: "Ej. Arriendo",
    },
  ];

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setCostTypeId(indirectCost?.costTypeId ?? "");
    setName(indirectCost?.name ?? "");
    setMonthlyAmount(indirectCost?.monthlyAmount ?? "");

    fetchCostTypes()
      .then(setCostTypes)
      .catch((err) => setError(getErrorMessage(err)));
  }, [visible, indirectCost]);

  const costTypeOptions = [
    { id: NEW_COST_TYPE_ID, label: "+ Crear nuevo tipo de costo..." },
    ...costTypes.map((costType) => ({
      id: costType.id,
      label: costType.name,
    })),
  ];

  // La opción de crear tipo abre el formulario secundario; cualquier otra
  // se selecciona normalmente.
  const handleSelectCostType = (id: string) => {
    if (id === NEW_COST_TYPE_ID) {
      setCreatingCostType(true);
      return;
    }
    setCostTypeId(id);
  };

  // Crea el tipo, lo agrega a las opciones y lo deja seleccionado.
  const saveCostType = async (values: Record<string, string>) => {
    try {
      const created = await createCostType({ name: values.name.trim() });
      setCostTypes((current) => [...current, created]);
      setCostTypeId(created.id);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  // Valida los campos obligatorios y que el valor mensual sea
  // interpretable antes de enviar.
  const save = async () => {
    if (!costTypeId || !name.trim() || !monthlyAmount) {
      setError("Completa el tipo de costo, el nombre y el valor mensual.");
      return;
    }
    if (parseNumberInput(monthlyAmount) === null) {
      setError("El valor mensual no es un número válido.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = { costTypeId, name: name.trim(), monthlyAmount };
      if (isEditing && indirectCost) {
        await updateIndirectCost(indirectCost.id, payload);
      } else {
        await createIndirectCost(payload);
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
      title={isEditing ? "Editar costo indirecto" : "Nuevo costo indirecto"}
      submitLabel={isEditing ? "Guardar cambios" : "Crear"}
      onSubmit={save}
      submitting={submitting}
      after={
        <EditFieldModal
          visible={creatingCostType}
          title="Nuevo tipo de costo"
          fields={newCostTypeField}
          validate={(v) => (!v.name.trim() ? "Ingresa un nombre." : null)}
          onSave={saveCostType}
          onClose={() => setCreatingCostType(false)}
        />
      }
    >
      <FormError message={error} />

      <SelectField
        label="Tipo de costo"
        value={costTypeId || null}
        placeholder="Seleccionar tipo de costo..."
        options={costTypeOptions}
        onSelect={handleSelectCostType}
        className="mb-3"
      />

      <Text className={`mb-1 font-bold ${INK_TEXT}`}>Nombre</Text>
      <TextField
        value={name}
        onChangeText={setName}
        placeholder="Ej. Arriendo local"
        className="mb-3"
        autoCorrect={false}
        {...fieldProps}
      />

      <Text className={`mb-1 font-bold ${INK_TEXT}`}>
        Valor mensual
      </Text>
      <TextField
        value={monthlyAmount}
        onChangeText={setMonthlyAmount}
        keyboardType="numeric"
        placeholder="0"
        className="mb-3"
        {...fieldProps}
      />
    </FormModal>
  );
}
