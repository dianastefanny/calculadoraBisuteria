import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";

import {
  deleteHistoryEntry as deleteHistoryEntryApi,
  fetchHistory,
  getErrorMessage,
  markCalculationSold,
} from "@/api/client";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { FormError } from "@/components/form-error";
import { QuoteShareCard, useQuoteImageReady } from "@/components/quote-share-card";
import { SearchField, matchesSearch } from "@/components/search-field";
import { TabScreen } from "@/components/tab-screen";
import { AppColors, INK_TEXT, MUTED_TEXT, useThemeColors } from "@/constants/app-theme";
import { formatAmount, useCurrency } from "@/constants/currency-store";

export type HistoryEntry = {
  id: string;
  pieceName: string;
  pieceReference: string;
  // Foto del diseño para la tarjeta compartida; null si no tiene.
  pieceImageUrl: string | null;
  materialNames: string[];
  materialsCost: number;
  packagingCost: number;
  laborCost: number;
  indirectCostsTotal: number;
  legalBenefitsCost: number;
  totalCost: number;
  profitMargin: number;
  salePrice: number;
  // Piezas iguales incluidas en la cotización.
  quantity: number;
  // Porcentaje de descuento aplicado; null si no hubo descuento.
  discountPercentage: number | null;
  // Precio cobrado al cliente; igual a salePrice cuando no hay descuento.
  finalPrice: number;
  // Venta registrada: el inventario ya se descontó y la acción no puede
  // repetirse.
  isSold: boolean;
  // Fin de la vigencia de la cotización (5 días). Es independiente de la
  // permanencia del registro, que el backend elimina a los 30 días.
  validUntil: string;
  // Fecha y hora del cálculo (created_at).
  createdAt: string;
};

/**
 * Indica si la cotización ya venció, comparando días de calendario y no
 * instantes. valid_until llega como fecha en UTC ("2026-09-28T00:00:00Z"),
 * así que se toma su parte de fecha y se compara con la fecha local de hoy
 * en formato AAAA-MM-DD (que ordena correctamente como texto). Comparar
 * marcas de tiempo completas haría vencer la cotización horas antes de la
 * medianoche en zonas detrás de UTC, como Colombia.
 */
function isQuoteExpired(validUntil: string) {
  const validDateOnly = validUntil.slice(0, 10);
  const now = new Date();
  const todayLocalDateOnly = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return todayLocalDateOnly > validDateOnly;
}

// Fecha y hora del cálculo en la zona horaria del dispositivo.
function formatCalculatedAt(createdAt: string) {
  return new Date(createdAt).toLocaleString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatValidUntil(value: string) {
  // Se formatea en UTC porque es una fecha sin hora: en la zona local, un
  // dispositivo detrás de UTC la mostraría como el día anterior.
  return new Date(value).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Historial de cotizaciones (GET/DELETE /calculations). Cada tarjeta indica
 * la vigencia, permite desplegar el desglose de costos y ofrece compartir,
 * eliminar y registrar la venta (que descuenta el inventario).
 *
 * Al compartir solo se exponen el nombre, los materiales y el precio; nunca
 * el margen ni el desglose interno. El backend depura automáticamente las
 * cotizaciones con más de 30 días.
 */
export default function Historial() {
  const currency = useCurrency();
  const theme = useThemeColors();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  // Tarjetas con el desglose desplegado (colapsado por defecto).
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<HistoryEntry | null>(
    null,
  );
  const [markingSoldEntry, setMarkingSoldEntry] =
    useState<HistoryEntry | null>(null);
  // Error al registrar una venta (por ejemplo, stock insuficiente). Se
  // muestra en un diálogo y no en el aviso superior, que podría quedar fuera
  // de la vista si la tarjeta está más abajo en la lista.
  const [soldError, setSoldError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // Cotización en proceso de compartir; se renderiza fuera de pantalla en
  // QuoteShareCard para capturarla como imagen.
  const [sharingEntry, setSharingEntry] = useState<HistoryEntry | null>(null);
  const shareCardRef = useRef<View>(null);
  const { onImagePending, onImageSettled, waitForImage } = useQuoteImageReady();
  // El indicador de carga solo se muestra la primera vez; en las recargas
  // la lista anterior permanece visible hasta recibir la nueva.
  const hasLoadedOnce = useRef(false);

  const loadHistory = useCallback(async () => {
    if (!hasLoadedOnce.current) setLoading(true);
    try {
      setHistory(await fetchHistory());
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      hasLoadedOnce.current = true;
      setLoading(false);
    }
  }, []);

  // Recarga cada vez que la pestaña recibe el foco, para incluir los
  // cálculos hechos en Cálculos. Con useEffect solo se cargaría una vez,
  // porque las pestañas permanecen montadas.
  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  const filteredHistory = history.filter(
    (entry) =>
      matchesSearch(entry.pieceName, search) ||
      matchesSearch(entry.pieceReference, search),
  );

  const confirmDelete = async () => {
    if (deletingEntry) {
      try {
        await deleteHistoryEntryApi(deletingEntry.id);
        await loadHistory();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    }
    setDeletingEntry(null);
  };

  // Registra la venta en la API (descuenta materiales y empaque) y recarga
  // la lista. Los rechazos, como el stock insuficiente, se muestran en un diálogo.
  const confirmMarkSold = async () => {
    if (markingSoldEntry) {
      try {
        await markCalculationSold(markingSoldEntry.id);
        await loadHistory();
      } catch (err) {
        setSoldError(getErrorMessage(err));
      }
    }
    setMarkingSoldEntry(null);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Texto alternativo de la cotización, usado en la web o si falla la
  // captura de imagen.
  const buildShareText = (entry: HistoryEntry) => {
    const materialsLine =
      entry.materialNames.length > 0
        ? `\nMateriales: ${entry.materialNames.join(", ")}`
        : "";
    return `${entry.pieceName} — Precio de venta: ${currency.symbol}${formatAmount(entry.finalPrice, currency.code)}${materialsLine}`;
  };

  // En la web se comparte texto de inmediato: la Web Share API exige
  // invocarse de forma síncrona dentro del gesto del usuario, y esperar a
  // que se renderice la tarjeta lo impediría. En el celular se monta la
  // tarjeta y el efecto siguiente la captura como imagen.
  const shareEntry = (entry: HistoryEntry) => {
    if (Platform.OS === "web") {
      Share.share({ message: buildShareText(entry) });
      return;
    }
    setSharingEntry(entry);
  };

  // Con la tarjeta ya montada: espera a que cargue la foto, la captura como
  // PNG y abre el menú nativo de compartir. Ante cualquier fallo, comparte
  // el texto alternativo.
  useEffect(() => {
    if (!sharingEntry) return;

    const shareText = buildShareText(sharingEntry);

    (async () => {
      try {
        const canShareImage =
          (await Sharing.isAvailableAsync()) && shareCardRef.current;
        if (canShareImage) {
          await waitForImage(sharingEntry.pieceImageUrl);
          const uri = await captureRef(shareCardRef, {
            format: "png",
            quality: 1,
          });
          await Sharing.shareAsync(uri, {
            mimeType: "image/png",
            dialogTitle: "Compartir cotización",
          });
          return;
        }
      } catch {
        // Se continúa con el texto alternativo.
      } finally {
        setSharingEntry(null);
      }
      Share.share({ message: shareText });
    })();
  }, [sharingEntry, currency.symbol]);

  return (
    <TabScreen active="historial" onRefresh={loadHistory}>
      <View className="mb-6 flex-row items-center gap-2">
        <Ionicons name="time-outline" size={26} color={AppColors.green} />
        <View className="flex-1">
          <Text className={`text-xl font-extrabold ${INK_TEXT}`}>
            Historial
          </Text>
          <Text className="text-brand-green">
            Piezas que has cotizado anteriormente
          </Text>
        </View>
      </View>

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar por nombre o referencia..."
        className="mb-3"
      />

      <FormError message={error} />

      {loading && (
        <Text className={`mb-3 text-center ${MUTED_TEXT}`}>Cargando historial...</Text>
      )}

      {!loading && history.length === 0 && !error && (
        <EmptyState message="Aún no has cotizado ninguna pieza." />
      )}

      {!loading && history.length > 0 && filteredHistory.length === 0 && (
        <EmptyState message="No se encontró ninguna pieza con ese nombre o referencia." />
      )}

      {filteredHistory.map((entry) => {
        const expired = isQuoteExpired(entry.validUntil);
        return (
        <Card key={entry.id} className="mb-3">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className={`text-[17px] font-extrabold ${INK_TEXT}`}>
                {entry.pieceName}
              </Text>
              {!!entry.pieceReference && (
                <Text className="text-sm text-brand-turquoise">
                  Ref: {entry.pieceReference}
                </Text>
              )}
            </View>
            <View
              className={`rounded-full px-2 py-1 ${
                expired ? "bg-brand-error" : "bg-brand-green"
              }`}
            >
              <Text className="text-[10px] font-extrabold text-white">
                {expired ? "Vencida" : "Vigente"}
              </Text>
            </View>
            <Pressable
              onPress={() => shareEntry(entry)}
              hitSlop={8}
              className="ml-1"
            >
              <Ionicons
                name="share-social-outline"
                size={16}
                color={theme.mutedInk}
              />
            </Pressable>
            <Pressable
              onPress={() => setDeletingEntry(entry)}
              hitSlop={8}
              className="ml-2"
            >
              <Ionicons name="trash" size={16} color={theme.mutedInk} />
            </Pressable>
          </View>
          <Text className={`text-xs ${MUTED_TEXT}`}>
            Calculado el {formatCalculatedAt(entry.createdAt)}
          </Text>
          {entry.materialNames.length > 0 && (
            <Text className={`mt-1 text-sm ${MUTED_TEXT}`}>
              {entry.materialNames.join(", ")}
            </Text>
          )}

          <Text className="mt-2 text-lg font-extrabold text-brand-turquoise">
            Precio de venta: {currency.symbol}
            {formatAmount(entry.finalPrice, currency.code)}
          </Text>

          <Pressable
            onPress={() => toggleExpanded(entry.id)}
            className="mt-1 flex-row items-center gap-1 self-start"
            hitSlop={4}
          >
            <Text className="text-sm font-bold text-brand-turquoise">
              {expandedIds.has(entry.id)
                ? "Ocultar desglose"
                : "Ver desglose de costos"}
            </Text>
            <Ionicons
              name={
                expandedIds.has(entry.id) ? "chevron-up" : "chevron-down"
              }
              size={14}
              color={AppColors.turquoise}
            />
          </Pressable>

          {expandedIds.has(entry.id) && (
            <View className="mt-2 gap-0.5">
              {entry.quantity > 1 && (
                <Text className={INK_TEXT}>
                  Cantidad de piezas: {entry.quantity}
                </Text>
              )}
              <Text className={INK_TEXT}>
                Costo de materiales: {currency.symbol}
                {formatAmount(entry.materialsCost, currency.code)}
              </Text>
              <Text className={INK_TEXT}>
                Costo del empaque: {currency.symbol}
                {formatAmount(entry.packagingCost, currency.code)}
              </Text>
              <Text className={INK_TEXT}>
                Costo de mano de obra: {currency.symbol}
                {formatAmount(entry.laborCost, currency.code)}
              </Text>
              <Text className={INK_TEXT}>
                Costos indirectos: {currency.symbol}
                {formatAmount(entry.indirectCostsTotal, currency.code)}
              </Text>
              <Text className={INK_TEXT}>
                Prestaciones legales: {currency.symbol}
                {formatAmount(entry.legalBenefitsCost, currency.code)}
              </Text>
              <Text className="font-extrabold text-brand-turquoise">
                Costo total: {currency.symbol}
                {formatAmount(entry.totalCost, currency.code)}
              </Text>
              <Text className="font-extrabold text-brand-green">
                Margen de ganancia: {entry.profitMargin}%
              </Text>
              {entry.discountPercentage != null && (
                <Text className={INK_TEXT}>
                  Precio de venta sin descuento: {currency.symbol}
                  {formatAmount(entry.salePrice, currency.code)} (
                  {entry.discountPercentage}% de descuento)
                </Text>
              )}
            </View>
          )}

          {entry.isSold ? (
            <View className="mt-3 flex-row items-center gap-1 self-start rounded-full bg-brand-green px-3 py-1">
              <Ionicons name="checkmark-circle" size={14} color={AppColors.white} />
              <Text className="text-xs font-extrabold text-white">Vendida</Text>
            </View>
          ) : (
            <Button
              label="Marcar como vendida"
              icon="checkmark-done-outline"
              variant="secondary"
              onPress={() => setMarkingSoldEntry(entry)}
              className="mt-3 self-start px-4 py-2"
            />
          )}
        </Card>
        );
      })}

      <ConfirmDialog
        visible={Boolean(deletingEntry)}
        title="Eliminar del historial"
        message={`¿Seguro que deseas eliminar "${deletingEntry?.pieceName}" del historial? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeletingEntry(null)}
      />

      <ConfirmDialog
        visible={Boolean(markingSoldEntry)}
        title="Marcar como vendida"
        message={`¿Confirmas que ya vendiste "${markingSoldEntry?.pieceName}"? Se descontará del stock los materiales y el empaque que usaste, y no se puede deshacer.`}
        confirmLabel="Marcar como vendida"
        onConfirm={confirmMarkSold}
        onCancel={() => setMarkingSoldEntry(null)}
      />

      <ConfirmDialog
        visible={Boolean(soldError)}
        title="No se pudo marcar como vendida"
        message={soldError ?? ""}
        confirmLabel="Entendido"
        cancelLabel={null}
        onConfirm={() => setSoldError(null)}
      />

      {/* Tarjeta fuera de pantalla, montada solo mientras se comparte
          para capturarla como imagen. */}
      {sharingEntry && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: -9999, left: 0 }}
        >
          <QuoteShareCard
            ref={shareCardRef}
            pieceName={sharingEntry.pieceName}
            imageUrl={sharingEntry.pieceImageUrl}
            onImagePending={onImagePending}
            onImageSettled={onImageSettled}
            materialNames={sharingEntry.materialNames}
            salePrice={formatAmount(sharingEntry.finalPrice, currency.code)}
            currencySymbol={currency.symbol}
            calculatedAt={formatCalculatedAt(sharingEntry.createdAt)}
            validUntil={formatValidUntil(sharingEntry.validUntil)}
          />
        </View>
      )}
    </TabScreen>
  );
}
