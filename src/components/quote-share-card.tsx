import { LinearGradient } from "expo-linear-gradient";
import { forwardRef, useCallback, useEffect, useRef } from "react";
import { Image, Text, View } from "react-native";

import { AppColors } from "@/constants/app-theme";

// Tiempo máximo de espera por la foto antes de capturar la tarjeta. Si se
// agota (por ejemplo, con una conexión lenta), se comparte sin foto en lugar
// de bloquear la acción.
const IMAGE_WAIT_TIMEOUT_MS = 5000;

/**
 * Sincroniza la captura de la tarjeta con la carga de la foto remota.
 *
 * La tarjeta se convierte en imagen con captureRef, de modo que la foto debe
 * estar descargada y pintada antes de capturarla. La tarjeta notifica con
 * onImagePending / onImageSettled y la pantalla espera con waitForImage(url)
 * antes de capturar.
 */
export function useQuoteImageReady() {
  const settledUrlRef = useRef<string | null>(null);
  const waitersRef = useRef<(() => void)[]>([]);

  // Se invoca al montar la tarjeta o cambiar de foto. Reinicia el estado
  // incluso con la misma URL: una tarjeta recién montada aún no ha pintado
  // la imagen, aunque esta ya se hubiera cargado antes.
  const onImagePending = useCallback(() => {
    settledUrlRef.current = null;
  }, []);

  // Marca la foto como resuelta (cargada o con error) y libera las esperas.
  const onImageSettled = useCallback((url: string) => {
    settledUrlRef.current = url;
    waitersRef.current.splice(0).forEach((resolve) => resolve());
  }, []);

  // Resuelve de inmediato si no hay foto o ya está lista; si no, al cargar
  // la imagen o al agotarse IMAGE_WAIT_TIMEOUT_MS, lo que ocurra primero.
  const waitForImage = useCallback((url: string | null | undefined) => {
    if (!url || settledUrlRef.current === url) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, IMAGE_WAIT_TIMEOUT_MS);
      waitersRef.current.push(() => {
        clearTimeout(timer);
        // Margen breve para que el cuadro con la foto llegue a pintarse.
        setTimeout(resolve, 100);
      });
    });
  }, []);

  return { onImagePending, onImageSettled, waitForImage };
}

export type QuoteShareCardProps = {
  pieceName: string;
  // Foto del diseño; sin ella, la tarjeta omite el espacio de la imagen.
  imageUrl?: string | null;
  onImagePending?: () => void;
  onImageSettled?: (url: string) => void;
  // Solo nombres: los costos internos nunca se comparten con el cliente.
  materialNames?: string[];
  // Precio ya formateado por la pantalla (formatAmount); el componente no
  // conoce la moneda activa.
  salePrice: string;
  currencySymbol: string;
  // Fecha del cálculo y fin de su vigencia (valid_until, 5 días), ya
  // formateadas. Provienen del cálculo guardado, por lo que no cambian
  // aunque la cotización se comparta varias veces.
  calculatedAt: string;
  validUntil: string;
};

/**
 * Tarjeta de cotización para compartir con el cliente. Se renderiza fuera de
 * pantalla y se captura como imagen con react-native-view-shot desde
 * Cálculos e Historial.
 *
 * Incluye la foto del diseño, el nombre de la pieza, los materiales y el
 * precio de venta. Por diseño nunca expone costos internos ni el desglose:
 * se comparte lo que se cobra, no lo que cuesta producir.
 */
export const QuoteShareCard = forwardRef<View, QuoteShareCardProps>(
  function QuoteShareCard(
    {
      pieceName,
      imageUrl,
      onImagePending,
      onImageSettled,
      materialNames,
      salePrice,
      currencySymbol,
      calculatedAt,
      validUntil,
    },
    ref,
  ) {
    // Los efectos del hijo se ejecutan antes que los del padre: la foto ya
    // figura como pendiente cuando la pantalla invoca waitForImage.
    useEffect(() => {
      if (imageUrl) onImagePending?.();
    }, [imageUrl, onImagePending]);

    return (
      <View ref={ref} collapsable={false} style={{ width: 360 }}>
        <LinearGradient
          colors={[AppColors.turquoise, AppColors.green]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 28, borderRadius: 28 }}
        >
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <Image
              source={require("@/assets/images/logo-cc.png")}
              style={{ width: 72, height: 72 }}
              resizeMode="contain"
            />
            <Text
              style={{
                color: AppColors.white,
                fontWeight: "800",
                fontSize: 12,
                letterSpacing: 1.5,
                marginTop: 6,
              }}
            >
              CUENTA CUENTAS
            </Text>
          </View>

          <View
            style={{
              backgroundColor: "rgba(255,255,255,0.16)",
              borderRadius: 20,
              padding: 20,
            }}
          >
            {/* Se usa Image de react-native (no expo-image) porque es la que
                react-native-view-shot captura de forma fiable.
                - fadeDuration={0}: Android aplica un fundido de 300 ms; una
                  captura durante el fundido deja la foto semitransparente.
                - resizeMethod="scale": evita que Android la decodifique a
                  menor resolución y salga borrosa.
                - Tamaño fijo de 160 px para contener la altura de la tarjeta. */}
            {!!imageUrl && (
              <Image
                source={{ uri: imageUrl }}
                style={{
                  width: 160,
                  height: 160,
                  alignSelf: "center",
                  borderRadius: 14,
                  marginBottom: 16,
                }}
                resizeMode="cover"
                resizeMethod="scale"
                fadeDuration={0}
                onLoad={() => onImageSettled?.(imageUrl)}
                onError={() => onImageSettled?.(imageUrl)}
              />
            )}
            <Text style={{ color: AppColors.white, fontSize: 13, opacity: 0.85 }}>
              Cotización
            </Text>
            <Text
              style={{
                color: AppColors.white,
                fontSize: 22,
                fontWeight: "800",
                marginTop: 2,
              }}
            >
              {pieceName}
            </Text>

            {materialNames && materialNames.length > 0 && (
              <View style={{ marginTop: 6 }}>
                {materialNames.map((name, index) => (
                  <Text
                    key={`${name}-${index}`}
                    style={{
                      color: AppColors.white,
                      fontSize: 13,
                      opacity: 0.9,
                    }}
                  >
                    • {name}
                  </Text>
                ))}
              </View>
            )}

            <Text
              style={{
                color: AppColors.white,
                fontSize: 12,
                opacity: 0.85,
                marginTop: 20,
              }}
            >
              Precio de venta
            </Text>
            <Text style={{ color: AppColors.white, fontSize: 34, fontWeight: "800" }}>
              {currencySymbol}
              {salePrice}
            </Text>

            <Text
              style={{
                color: AppColors.white,
                fontSize: 11,
                opacity: 0.75,
                marginTop: 16,
              }}
            >
              Calculado el {calculatedAt}
            </Text>
            <Text style={{ color: AppColors.white, fontSize: 11, opacity: 0.75 }}>
              Válida hasta el {validUntil}
            </Text>
          </View>
        </LinearGradient>
      </View>
    );
  },
);
