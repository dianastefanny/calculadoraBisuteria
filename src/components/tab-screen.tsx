import { useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/components/app-header";
import { BottomNav, type TabKey } from "@/components/bottom-nav";
import { AppColors, CANVAS_BG } from "@/constants/app-theme";

export type TabScreenProps = {
  active: TabKey;
  children: ReactNode;
  scroll?: boolean;
  // Habilita "deslizar para actualizar": se invoca al jalar la pantalla
  // hacia abajo y el indicador de carga se mantiene hasta que se resuelve.
  onRefresh?: () => Promise<void> | void;
};

/**
 * Estructura común de las pantallas con pestañas: encabezado de la marca
 * (AppHeader), contenido desplazable y barra de navegación inferior
 * (BottomNav) con la pestaña activa resaltada.
 */
export function TabScreen({
  active,
  children,
  scroll = true,
  onRefresh,
}: TabScreenProps) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View className={`flex-1 ${CANVAS_BG}`}>
      {/* El fondo del encabezado se extiende bajo la barra de estado para
          que no quede una franja de otro color sobre él. */}
      <View style={{ paddingTop: insets.top }} className="bg-brand-input">
        <AppHeader />
      </View>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="px-7 pb-6"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[AppColors.turquoise, AppColors.green]}
                tintColor={AppColors.turquoise}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 px-7">{children}</View>
      )}
      <BottomNav active={active} />
    </View>
  );
}
