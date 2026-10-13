import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  deleteMaterial as deleteMaterialApi,
  fetchMaterials,
  getErrorMessage,
  getUnitLabel,
} from "@/api/client";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { FormError } from "@/components/form-error";
import {
  MaterialFormModal,
  type ApiMaterial,
} from "@/components/material-form-modal";
import { SearchField, matchesSearch } from "@/components/search-field";
import { TabScreen } from "@/components/tab-screen";
import { AppColors, INK_TEXT, MUTED_TEXT, useThemeColors } from "@/constants/app-theme";
import { formatAmount, useCurrency, type CurrencyOption } from "@/constants/currency-store";

// Estado de disponibilidad según el stock; un valor no numérico se trata
// como agotado.
function getMaterialStatus(material: ApiMaterial): "Disponible" | "Agotado" {
  const stockNumber = Number(material.stock);
  return Number.isFinite(stockNumber) && stockNumber > 0
    ? "Disponible"
    : "Agotado";
}

// Línea de detalle de la tarjeta: stock con su unidad y costo unitario.
function formatMaterialDetail(material: ApiMaterial, currency: CurrencyOption) {
  return `${material.stock} ${getUnitLabel(material.unit)} · ${currency.symbol}${formatAmount(material.unitCost, currency.code)} c/u`;
}

/**
 * Inventario de materiales: listado con búsqueda, estado de disponibilidad
 * y acciones de crear, editar y eliminar (GET/DELETE /materials).
 *
 * Creación y edición comparten MaterialFormModal; la eliminación requiere
 * confirmación.
 */
export default function Materiales() {
  const currency = useCurrency();
  const theme = useThemeColors();
  const [materials, setMaterials] = useState<ApiMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<ApiMaterial | null>(
    null,
  );
  const [deletingMaterial, setDeletingMaterial] = useState<ApiMaterial | null>(
    null,
  );
  const [search, setSearch] = useState("");

  // El indicador de carga solo se muestra la primera vez. Las recargas al
  // volver a la pestaña son silenciosas y mantienen el stock al día tras
  // registrar ventas en Historial.
  const hasLoadedOnce = useRef(false);

  const loadMaterials = useCallback(async () => {
    if (!hasLoadedOnce.current) setLoading(true);
    try {
      setMaterials(await fetchMaterials());
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      hasLoadedOnce.current = true;
      setLoading(false);
    }
  }, []);

  // useFocusEffect en lugar de useEffect: las pestañas permanecen montadas,
  // así que un useEffect solo se ejecutaría la primera vez que se abre.
  useFocusEffect(
    useCallback(() => {
      loadMaterials();
    }, [loadMaterials]),
  );

  const openCreate = () => {
    setEditingMaterial(null);
    setFormVisible(true);
  };

  const openEdit = (material: ApiMaterial) => {
    setEditingMaterial(material);
    setFormVisible(true);
  };

  const filteredMaterials = materials.filter((material) =>
    matchesSearch(material.name, search),
  );

  const confirmDelete = async () => {
    if (deletingMaterial) {
      try {
        await deleteMaterialApi(deletingMaterial.id);
        await loadMaterials();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    }
    setDeletingMaterial(null);
  };

  return (
    <TabScreen active="materiales" onRefresh={loadMaterials}>
      <View className="mb-6 flex-row items-center gap-2">
        <Ionicons name="cube-outline" size={26} color={AppColors.green} />
        <View className="flex-1">
          <Text className={`text-xl font-extrabold ${INK_TEXT}`}>
            Materiales
          </Text>
          <Text className="text-brand-green">
            Materiales y existencias disponibles para tus piezas
          </Text>
        </View>
      </View>

      <Button label="+ Nuevo material" onPress={openCreate} className="mb-4" />

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar material..."
        className="mb-3"
      />

      <FormError message={error} />

      {loading && (
        <Text className={`mb-3 text-center ${MUTED_TEXT}`}>Cargando materiales...</Text>
      )}

      {!loading && materials.length === 0 && !error && (
        <EmptyState message="Aún no has creado ningún material." />
      )}

      {!loading && materials.length > 0 && filteredMaterials.length === 0 && (
        <EmptyState message="No se encontró ningún material con ese nombre." />
      )}

      {filteredMaterials.map((material) => {
        const status = getMaterialStatus(material);
        const isAvailable = status === "Disponible";
        return (
          <Card key={material.id} className="mb-3">
            <View className="flex-row items-start justify-between gap-2">
              <View className="flex-1">
                <Text className={`text-[17px] font-extrabold ${INK_TEXT}`}>
                  {material.name}
                </Text>
                <Text className="text-sm text-brand-turquoise">
                  {material.categoryName}
                </Text>
              </View>
              <View
                className={`rounded-full px-2 py-1 ${
                  isAvailable ? "bg-brand-green" : "bg-brand-error"
                }`}
              >
                <Text className="text-[10px] font-extrabold text-white">
                  {status}
                </Text>
              </View>
              <Pressable
                onPress={() => openEdit(material)}
                hitSlop={8}
                className="ml-1"
              >
                <Ionicons
                  name="pencil"
                  size={16}
                  color={theme.mutedInk}
                />
              </Pressable>
              <Pressable
                onPress={() => setDeletingMaterial(material)}
                hitSlop={8}
                className="ml-2"
              >
                <Ionicons name="trash" size={16} color={theme.mutedInk} />
              </Pressable>
            </View>
            <Text className={`mt-1 ${MUTED_TEXT}`}>
              {formatMaterialDetail(material, currency)}
            </Text>
          </Card>
        );
      })}

      <MaterialFormModal
        visible={formVisible}
        material={editingMaterial}
        onClose={() => setFormVisible(false)}
        onSaved={loadMaterials}
      />

      <ConfirmDialog
        visible={Boolean(deletingMaterial)}
        title="Eliminar material"
        message={`¿Seguro que deseas eliminar "${deletingMaterial?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeletingMaterial(null)}
      />
    </TabScreen>
  );
}
