import Ionicons from "@expo/vector-icons/Ionicons";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Share, Switch, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";

import { calculatePieceCost, fetchDesigns, fetchPackagings, getErrorMessage, getUnitLabel } from "@/api/client";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { type ApiDesign } from "@/components/design-form-modal";
import { FormError } from "@/components/form-error";
import { type ApiPackaging } from "@/components/packaging-form-modal";
import { QuoteShareCard, useQuoteImageReady } from "@/components/quote-share-card";
import { SelectField } from "@/components/select-field";
import { TabScreen } from "@/components/tab-screen";
import { TextField } from "@/components/text-field";
import {
  AppColors,
  INK_TEXT,
  MUTED_TEXT,
  useFieldTintProps,
} from "@/constants/app-theme";
import { formatAmount, useCurrency, type CurrencyOption } from "@/constants/currency-store";
import { parseNumberInput } from "@/constants/number-input";

type SectionProps = {
  step: number;
  title: string;
  right?: React.ReactNode;
  className?: string;
  circleClassName?: string;
  circleTextClassName?: string;
  children: React.ReactNode;
};

/** Sección numerada del cotizador (indicador de paso + título + contenido). */
function Section({
  step,
  title,
  right,
  className = "",
  circleClassName = "bg-brand-green",
  circleTextClassName = "text-white",
  children,
}: SectionProps) {
  return (
    <View className={`mb-6 ${className}`}>
      <View className="mb-3 flex-row items-center gap-2">
        <View
          className={`h-6 w-6 items-center justify-center rounded-full ${circleClassName}`}
        >
          <Text className={`text-xs font-extrabold ${circleTextClassName}`}>
            {step}
          </Text>
        </View>
        <Text className={`flex-1 text-base font-extrabold ${INK_TEXT}`}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

// Resultado de POST /calculations normalizado por client.js. Todos los
// valores los calcula el backend; la pantalla solo los presenta.
type FinalCalculationResult = {
  materialsCost: number;
  packagingCost: number;
  laborCost: number;
  indirectCostsTotal: number;
  legalBenefitsCost: number;
  totalCost: number;
  // Margen aplicado, en porcentaje (35 = 35 %).
  profitMargin: number;
  // Precio sugerido: el margen se calcula sobre el precio de venta, no sobre
  // el costo (costo / (1 - margen)).
  salePrice: number;
  // Piezas cotizadas. Los costos ya vienen multiplicados por esta cantidad,
  // salvo el empaque: se asume uno solo por pedido.
  quantity: number;
  // Porcentaje de descuento aplicado; null si no hubo descuento.
  discountPercentage: number | null;
  // Precio cobrado al cliente; igual a salePrice cuando no hay descuento.
  finalPrice: number;
  // Fin de la vigencia de la cotización (5 días desde el cálculo).
  validUntil: string;
  // Fecha y hora del cálculo (created_at).
  createdAt: string;
};

// Descompone los segundos transcurridos en horas, minutos y segundos con
// dos dígitos, para la pantalla del cronómetro.
function splitElapsedTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return { hours: pad(hours), minutes: pad(minutes), seconds: pad(seconds) };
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
  // valid_until es una fecha sin hora (medianoche UTC). Se formatea en UTC
  // porque en la zona local un dispositivo detrás de UTC la mostraría como
  // el día anterior.
  return new Date(value).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Resumen de la receta del diseño para el selector: "material (cantidad unidad)".
function formatDesignMaterialsSummary(design: ApiDesign) {
  return design.materials
    .map((item) => {
      const unit = item.materialUnit ? ` ${getUnitLabel(item.materialUnit)}` : "";
      return `${item.materialName || "Material eliminado"} (${item.quantity}${unit})`;
    })
    .join(", ");
}

// Disponibilidad y costo unitario del empaque, para el selector.
function formatPackagingDetail(packaging: ApiPackaging, currency: CurrencyOption) {
  return `${packaging.stock} disponibles · ${currency.symbol}${formatAmount(packaging.unitCost, currency.code)} c/u`;
}

/**
 * Cotizador de piezas. Reúne los datos de entrada (diseño, empaque, tiempo
 * de mano de obra, inclusión de costos indirectos y prestaciones, cantidad
 * y descuento) y los envía a POST /calculations.
 *
 * El cálculo completo se realiza en el backend; esta pantalla solo presenta
 * el desglose y permite compartir la cotización. Cada cálculo queda
 * registrado en el Historial.
 */
export default function Calculos() {
  const currency = useCurrency();
  const fieldProps = useFieldTintProps();
  const shareCardRef = useRef<View>(null);
  const { onImagePending, onImageSettled, waitForImage } = useQuoteImageReady();

  const [designs, setDesigns] = useState<ApiDesign[]>([]);
  const [packagingOptions, setPackagingOptions] = useState<ApiPackaging[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [selectedDesignId, setSelectedDesignId] = useState<string | null>(null);
  const [selectedPackagingId, setSelectedPackagingId] = useState<string | null>(
    null,
  );
  // Método de registro del tiempo de mano de obra; solo uno está activo.
  const [timeEntryMode, setTimeEntryMode] = useState<"stopwatch" | "manual">(
    "stopwatch",
  );

  // Estado del cronómetro: segundos acumulados y si está en marcha.
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [stopwatchFinished, setStopwatchFinished] = useState(false);

  // Tiempo ingresado manualmente.
  const [manualHours, setManualHours] = useState("");
  const [manualMinutes, setManualMinutes] = useState("");

  // Pedidos de varias piezas iguales: el tiempo y los materiales se
  // registran por pieza y el backend los multiplica por la cantidad (el
  // empaque no). El descuento es opcional.
  const [quantity, setQuantity] = useState("1");
  const [discountPercentage, setDiscountPercentage] = useState("");

  // Inclusión, en este cálculo, de los costos indirectos y las prestaciones
  // configurados en la cuenta.
  const [includeIndirectCosts, setIncludeIndirectCosts] = useState(true);
  const [includeBenefits, setIncludeBenefits] = useState(true);

  // Resultado del último cálculo; null mientras no se haya calculado.
  const [calculationResult, setCalculationResult] =
    useState<FinalCalculationResult | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [calculationError, setCalculationError] = useState<string | null>(
    null,
  );


  // El indicador de carga solo se muestra la primera vez; las recargas
  // posteriores son silenciosas.
  const hasLoadedOnce = useRef(false);

  const loadOptions = useCallback(async () => {
    if (!hasLoadedOnce.current) setLoadingOptions(true);
    try {
      const [designsData, packagingsData] = await Promise.all([
        fetchDesigns(),
        fetchPackagings(),
      ]);
      setDesigns(designsData);
      setPackagingOptions(packagingsData);
      setOptionsError(null);
    } catch (err) {
      setOptionsError(getErrorMessage(err));
    } finally {
      hasLoadedOnce.current = true;
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  // Restablece el cotizador a su estado inicial. El cálculo anterior no se
  // pierde: ya quedó registrado en el Historial.
  const resetCalculator = () => {
    setSelectedDesignId(null);
    setSelectedPackagingId(null);
    setTimeEntryMode("stopwatch");
    setIsRunning(false);
    setStopwatchFinished(false);
    setElapsedSeconds(0);
    setManualHours("");
    setManualMinutes("");
    setQuantity("1");
    setDiscountPercentage("");
    setIncludeIndirectCosts(true);
    setIncludeBenefits(true);
    setCalculationResult(null);
    setCalculationError(null);
  };

  // Deslizar para actualizar: recarga diseños y empaques (por cambios hechos
  // en otras pestañas) y reinicia el cotizador. Si el cronómetro tiene
  // tiempo acumulado sin calcular, se conserva: el gesto puede hacerse por
  // accidente y ese tiempo no se puede recuperar.
  const refreshCalculator = async () => {
    const stopwatchInProgress =
      calculationResult === null && (isRunning || elapsedSeconds > 0);
    if (!stopwatchInProgress) resetCalculator();
    await loadOptions();
  };

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setElapsedSeconds((seconds) => seconds + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const time = splitElapsedTime(elapsedSeconds);

  const selectTimeEntryMode = (mode: "stopwatch" | "manual") => {
    setTimeEntryMode(mode);
    // Al pasar a registro manual se pausa el cronómetro, conservando el
    // tiempo acumulado.
    if (mode === "manual") setIsRunning(false);
  };

  const startTimer = () => {
    setIsRunning(true);
    setStopwatchFinished(false);
  };

  const pauseTimer = () => setIsRunning(false);

  const finishTimer = () => {
    setIsRunning(false);
    setStopwatchFinished(true);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setStopwatchFinished(false);
    setElapsedSeconds(0);
  };

  const designOptions = designs.map((design) => ({
    id: design.id,
    label: design.name,
    sublabel: formatDesignMaterialsSummary(design),
  }));
  const selectedDesign = designs.find(
    (design) => design.id === selectedDesignId,
  );

  // Opción "Ninguno" para deseleccionar el empaque, que es opcional.
  const NO_PACKAGING_ID = "none";
  const packagingSelectOptions = [
    {
      id: NO_PACKAGING_ID,
      label: "Ninguno",
      sublabel: "Continuar sin empaque",
    },
    ...packagingOptions.map((option) => ({
      id: option.id,
      label: option.name,
      sublabel: formatPackagingDetail(option, currency),
    })),
  ];
  const selectedPackaging = packagingOptions.find(
    (option) => option.id === selectedPackagingId,
  );

  const manualTimeSeconds =
    (parseInt(manualHours, 10) || 0) * 3600 +
    (parseInt(manualMinutes, 10) || 0) * 60;

  // Tiempo efectivo según el método de registro activo.
  const laborTimeSeconds =
    timeEntryMode === "stopwatch" ? elapsedSeconds : manualTimeSeconds;

  // Requisitos mínimos para calcular: un diseño y un tiempo mayor que cero.
  // El resto de los datos es opcional.
  const canCalculateFinalCost = Boolean(selectedDesign) && laborTimeSeconds > 0;

  // Texto alternativo de la cotización (nombre, materiales y precio, sin
  // costos internos), usado en la web o si falla la captura de imagen.
  const buildShareText = () => {
    if (!calculationResult || !selectedDesign) return "";
    const materialNames = selectedDesign.materials
      .map((item) => item.materialName)
      .filter(Boolean);
    const materialsLine =
      materialNames.length > 0 ? `\nMateriales: ${materialNames.join(", ")}` : "";
    return `${selectedDesign.name} — Precio de venta: ${currency.symbol}${formatAmount(calculationResult.finalPrice, currency.code)}${materialsLine}`;
  };

  // En el celular comparte la tarjeta QuoteShareCard como imagen, esperando
  // antes a que cargue la foto. En la web comparte texto sin ningún await
  // previo: la Web Share API exige invocarse de forma síncrona dentro del
  // gesto del usuario y rechaza la llamada después de una espera.
  const shareCalculation = async () => {
    if (!calculationResult || !selectedDesign) return;

    const shareText = buildShareText();

    if (Platform.OS === "web") {
      Share.share({ message: shareText });
      return;
    }

    try {
      const canShareImage =
        (await Sharing.isAvailableAsync()) && shareCardRef.current;
      if (canShareImage) {
        await waitForImage(selectedDesign.imageUrl);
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
    }

    Share.share({ message: shareText });
  };

  // Valida y normaliza los datos de entrada y solicita el cálculo a la API.
  // El tiempo se envía en minutos enteros, con un mínimo de 1.
  const requestFinalCalculation = async () => {
    if (!canCalculateFinalCost || !selectedDesignId) return;

    // parseNumberInput admite separadores de miles y decimales en cualquier
    // convención ("1.000", "10,5"); un valor no interpretable detiene el cálculo.
    const parsedQuantity = quantity.trim() ? parseNumberInput(quantity) : 1;
    const parsedDiscount = discountPercentage.trim()
      ? parseNumberInput(discountPercentage)
      : undefined;
    if (parsedQuantity === null) {
      setCalculationError("La cantidad de piezas no es un número válido.");
      return;
    }
    if (parsedDiscount === null) {
      setCalculationError("El descuento no es un número válido.");
      return;
    }

    setCalculationError(null);
    setCalculating(true);
    try {
      const result = await calculatePieceCost({
        designId: selectedDesignId,
        packagingId: selectedPackagingId,
        productionTimeMinutes: Math.max(1, Math.round(laborTimeSeconds / 60)),
        packagingQuantity: 1,
        quantity: Math.max(1, Math.round(parsedQuantity)),
        discountPercentage: parsedDiscount,
        includeIndirectCosts,
        includeBenefits,
      });
      setCalculationResult(result);
    } catch (err) {
      setCalculationError(getErrorMessage(err));
    } finally {
      setCalculating(false);
    }
  };

  return (
    <TabScreen active="calculos" onRefresh={refreshCalculator}>
      <View className="mb-6 flex-row items-center gap-2">
        <Ionicons name="calculator-outline" size={26} color={AppColors.green} />
        <View className="flex-1">
          <Text className={`text-xl font-extrabold ${INK_TEXT}`}>
            Calculadora de costos
          </Text>
          <Text className="text-brand-green">
            Calcula el costo de materiales y el precio sugerido de venta
          </Text>
        </View>
      </View>

      <FormError message={optionsError} />

      {loadingOptions && (
        <Text className={`mb-3 text-center ${MUTED_TEXT}`}>Cargando diseños y empaques...</Text>
      )}

      {/* 1. Seleccionar diseño */}
      <Card className="mb-6">
        <Section step={1} title="Seleccionar diseño" className="mb-0">
          <Text className={`mb-3 ${MUTED_TEXT}`}>
            Elige el diseño que quieres calcular
          </Text>

          <SelectField
            label="Diseño"
            value={selectedDesignId}
            placeholder="Escoger diseño..."
            options={designOptions}
            onSelect={setSelectedDesignId}
            trigger={(open) => (
              <Button
                label={selectedDesign ? selectedDesign.name : "Escoger diseño"}
                icon="sparkles-outline"
                onPress={() => {
                  if (designs.length > 0) open();
                }}
              />
            )}
          />

          {!loadingOptions && designs.length === 0 && (
            <Card className="mt-3">
              <Text className={`text-center ${MUTED_TEXT}`}>
                Aún no has creado ningún diseño. Ve a la pestaña Diseños para
                crear uno.
              </Text>
            </Card>
          )}

          {selectedDesign && selectedDesign.materials.length > 0 && (
            <Card className="mt-3">
              <Text className={`font-extrabold ${INK_TEXT}`}>
                {selectedDesign.name}
              </Text>
              <Text className={`mt-1 text-sm ${MUTED_TEXT}`}>
                {formatDesignMaterialsSummary(selectedDesign)}
              </Text>
            </Card>
          )}
        </Section>
      </Card>

      {/* 2. Empaques y Presentación */}
      <Card className="mb-6">
        <Section step={2} title="Empaques y Presentación" className="mb-0">
          <Text className={`mb-3 ${MUTED_TEXT}`}>
            Elige un empaque para esta pieza (opcional)
          </Text>

          <SelectField
            label="Empaque"
            value={selectedPackagingId ?? NO_PACKAGING_ID}
            placeholder="Escoger empaque (opcional)..."
            options={packagingSelectOptions}
            onSelect={(id) =>
              setSelectedPackagingId(id === NO_PACKAGING_ID ? null : id)
            }
            trigger={(open) => (
              <Button
                label={
                  selectedPackaging
                    ? selectedPackaging.name
                    : "Escoger empaque (opcional)"
                }
                icon="gift-outline"
                onPress={() => {
                  if (packagingOptions.length > 0) open();
                }}
              />
            )}
          />

          {!loadingOptions && packagingOptions.length === 0 && (
            <Card className="mt-3">
              <Text className={`text-center ${MUTED_TEXT}`}>
                Aún no has creado ningún empaque. Ve a la pestaña Empaques para
                crear uno.
              </Text>
            </Card>
          )}

          {selectedPackaging && (
            <Card className="mt-3">
              <Text className={`font-extrabold ${INK_TEXT}`}>
                {selectedPackaging.name}
              </Text>
              <Text className={`mt-1 text-sm ${MUTED_TEXT}`}>
                {formatPackagingDetail(selectedPackaging, currency)}
              </Text>
            </Card>
          )}
        </Section>
      </Card>

      {/* 3. Tiempo de mano de obra */}
      <Card className="mb-6">
        <Section step={3} title="Tiempo de mano de obra" className="mb-0">
          <Text className={`mb-3 ${MUTED_TEXT}`}>
            Registra el tiempo que te toma elaborar esta pieza: cronométralo
            mientras la haces, o escríbelo si ya lo conoces.
          </Text>

          <View className="mb-3 flex-row gap-3">
            {(
              [
                { key: "stopwatch", label: "Cronómetro" },
                { key: "manual", label: "Registro manual" },
              ] as const
            ).map((option) => {
              const isSelected = timeEntryMode === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => selectTimeEntryMode(option.key)}
                  className="flex-1"
                >
                  <Card
                    className={`items-center px-3 py-3 ${isSelected ? "border-brand-turquoise" : ""}`}
                  >
                    <View className="flex-row items-center gap-1">
                      {isSelected && (
                        <Ionicons
                          name="checkmark-circle"
                          size={14}
                          color={AppColors.turquoise}
                        />
                      )}
                      <Text className={`font-extrabold ${INK_TEXT}`}>
                        {option.label}
                      </Text>
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>

          {timeEntryMode === "stopwatch" ? (
            <Card className="items-center">
              <View className="mb-4 flex-row gap-6">
                {[
                  { label: "HORAS", value: time.hours },
                  { label: "MINUTOS", value: time.minutes },
                  { label: "SEGUNDOS", value: time.seconds },
                ].map((unit) => (
                  <View key={unit.label} className="items-center">
                    <Text className={`text-2xl font-extrabold ${INK_TEXT}`}>
                      {unit.value}
                    </Text>
                    <Text className={`text-[10px] ${MUTED_TEXT}`}>
                      {unit.label}
                    </Text>
                  </View>
                ))}
              </View>
              <View className="w-full flex-row gap-3">
                <Button
                  label={isRunning ? "Pausar" : "Iniciar"}
                  icon={isRunning ? "pause" : "play"}
                  onPress={isRunning ? pauseTimer : startTimer}
                  disabled={stopwatchFinished}
                  className="flex-1"
                />
                <Button
                  label="Finalizar"
                  icon="checkmark-done"
                  onPress={finishTimer}
                  disabled={stopwatchFinished || elapsedSeconds === 0}
                  className="flex-1"
                />
              </View>
              <Button
                label="Reset"
                onPress={resetTimer}
                disabled={elapsedSeconds === 0 && !stopwatchFinished}
                className="mt-3 w-full"
              />
              {stopwatchFinished && (
                <Text className="mt-3 text-sm text-brand-turquoise">
                  Tiempo finalizado, listo para usarse en el cálculo.
                </Text>
              )}
            </Card>
          ) : (
            <Card>
              <Text className={`mb-3 ${MUTED_TEXT}`}>
                Escribe el tiempo estimado o el que ya conoces.
              </Text>
              <View className="flex-row gap-3">
                <TextField
                  label="Horas"
                  value={manualHours}
                  onChangeText={setManualHours}
                  keyboardType="numeric"
                  placeholder="0"
                  {...fieldProps}
                  className="mb-0 flex-1"
                />
                <TextField
                  label="Minutos"
                  value={manualMinutes}
                  onChangeText={setManualMinutes}
                  keyboardType="numeric"
                  placeholder="0"
                  {...fieldProps}
                  className="mb-0 flex-1"
                />
              </View>
            </Card>
          )}
        </Section>
      </Card>

      {/* 4. Costos indirectos */}
      <Card className="mb-6">
        <Section step={4} title="Costos indirectos" className="mb-0">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className={`font-bold ${INK_TEXT}`}>
                Incluir costos indirectos
              </Text>
              <Text className={`mt-1 text-sm ${MUTED_TEXT}`}>
                Suma automáticamente los costos indirectos mensuales que ya
                tienes configurados, prorrateados según tu producción mensual.
              </Text>
            </View>
            <Switch
              value={includeIndirectCosts}
              onValueChange={setIncludeIndirectCosts}
              trackColor={{ false: AppColors.softText, true: AppColors.green }}
              thumbColor={AppColors.white}
            />
          </View>
        </Section>
      </Card>

      {/* 5. Prestaciones legales */}
      <Card className="mb-6">
        <Section step={5} title="Prestaciones legales" className="mb-0">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className={`font-bold ${INK_TEXT}`}>
                Incluir prestaciones legales
              </Text>
              <Text className={`mt-1 text-sm ${MUTED_TEXT}`}>
                Suma automáticamente todas las prestaciones que ya tienes
                configuradas y activas (ARL, salud, pensión, etc.).
              </Text>
            </View>
            <Switch
              value={includeBenefits}
              onValueChange={setIncludeBenefits}
              trackColor={{ false: AppColors.softText, true: AppColors.green }}
              thumbColor={AppColors.white}
            />
          </View>
        </Section>
      </Card>

      {/* 6. Costo final de la pieza */}
      <Card className="mb-6">
        <Section step={6} title="Costo final de la pieza" className="mb-0">
          <FormError message={calculationError} />

          {!canCalculateFinalCost && (
            <Text className={`mb-3 text-sm ${MUTED_TEXT}`}>
              Selecciona un diseño y registra el tiempo de mano de obra
              (cronómetro o manual) para poder calcular. Si quieres, también
              puedes agregar un empaque, costos indirectos y prestaciones
              legales: son opcionales.
            </Text>
          )}

          <Text className={`mb-1 ${MUTED_TEXT}`}>
            ¿Te pidieron varias piezas iguales? Indica cuántas y, si quieres,
            un descuento por pedido grande.
          </Text>
          <View className="mb-3 flex-row gap-3">
            <TextField
              label="Cantidad de piezas"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="numeric"
              placeholder="1"
              {...fieldProps}
              className="mb-0 flex-1"
            />
            <TextField
              label="Descuento (%) opcional"
              value={discountPercentage}
              onChangeText={setDiscountPercentage}
              keyboardType="numeric"
              placeholder="0"
              {...fieldProps}
              className="mb-0 flex-1"
            />
          </View>

          <Button
            label="Calcular costo"
            icon="calculator-outline"
            onPress={requestFinalCalculation}
            disabled={!canCalculateFinalCost}
            loading={calculating}
          />

          <Card className="mt-4">
            {calculationResult === null ? (
              <Text className={`text-center ${MUTED_TEXT}`}>
                Aún no se ha calculado el costo de esta pieza.
              </Text>
            ) : (
              <View className="gap-1">
                <Text className={INK_TEXT}>
                  Costo de materiales: {currency.symbol}
                  {formatAmount(calculationResult.materialsCost, currency.code)}
                </Text>
                <Text className={INK_TEXT}>
                  Costo del empaque: {currency.symbol}
                  {formatAmount(calculationResult.packagingCost, currency.code)}
                </Text>
                <Text className={INK_TEXT}>
                  Costo de mano de obra: {currency.symbol}
                  {formatAmount(calculationResult.laborCost, currency.code)}
                </Text>
                <Text className={INK_TEXT}>
                  Costos indirectos: {currency.symbol}
                  {formatAmount(calculationResult.indirectCostsTotal, currency.code)}
                </Text>
                <Text className={INK_TEXT}>
                  Prestaciones legales: {currency.symbol}
                  {formatAmount(calculationResult.legalBenefitsCost, currency.code)}
                </Text>
                {calculationResult.quantity > 1 && (
                  <Text className={INK_TEXT}>
                    Cantidad de piezas: {calculationResult.quantity}
                  </Text>
                )}
                <Text className="mt-2 text-lg font-extrabold text-brand-turquoise">
                  Costo total: {currency.symbol}
                  {formatAmount(calculationResult.totalCost, currency.code)}
                </Text>
                <Text className="font-extrabold text-brand-green">
                  Margen de ganancia: {calculationResult.profitMargin}%
                </Text>
                <Text className="mt-1 text-lg font-extrabold text-brand-turquoise">
                  Precio de venta sugerido: {currency.symbol}
                  {formatAmount(calculationResult.salePrice, currency.code)}
                </Text>
                {calculationResult.discountPercentage != null && (
                  <>
                    <Text className="font-extrabold text-brand-green">
                      Descuento aplicado: {calculationResult.discountPercentage}%
                    </Text>
                    <Text className="text-lg font-extrabold text-brand-turquoise">
                      Precio final con descuento: {currency.symbol}
                      {formatAmount(calculationResult.finalPrice, currency.code)}
                    </Text>
                  </>
                )}
                <Button
                  label="Compartir cotización"
                  icon="share-social-outline"
                  variant="secondary"
                  onPress={shareCalculation}
                  className="mt-3"
                />
                <Button
                  label="Nuevo cálculo"
                  icon="refresh"
                  onPress={resetCalculator}
                  className="mt-2"
                />
              </View>
            )}
          </Card>
        </Section>
      </Card>

      {/* Tarjeta fuera de pantalla que shareCalculation captura como
          imagen al compartir. */}
      {calculationResult && selectedDesign && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: -9999, left: 0 }}
        >
          <QuoteShareCard
            ref={shareCardRef}
            pieceName={selectedDesign.name}
            imageUrl={selectedDesign.imageUrl}
            onImagePending={onImagePending}
            onImageSettled={onImageSettled}
            materialNames={selectedDesign.materials
              .map((item) => item.materialName)
              .filter(Boolean)}
            salePrice={formatAmount(calculationResult.finalPrice, currency.code)}
            currencySymbol={currency.symbol}
            calculatedAt={formatCalculatedAt(calculationResult.createdAt)}
            validUntil={formatValidUntil(calculationResult.validUntil)}
          />
        </View>
      )}
    </TabScreen>
  );
}
