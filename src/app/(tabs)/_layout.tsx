import { Tabs } from "expo-router";

/**
 * Navegación principal de la sesión iniciada (7 pestañas).
 *
 * Se usa el navegador de pestañas de Expo Router porque monta cada pantalla
 * una sola vez y la conserva en memoria: al cambiar de pestaña no se
 * destruye ni se recarga, y se mantiene el estado (por ejemplo, un cálculo
 * en curso).
 *
 * La barra nativa se oculta (tabBar={() => null}) porque cada pantalla
 * dibuja la barra de la marca a través de TabScreen -> BottomNav.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={() => null}
    >
      <Tabs.Screen name="materiales" />
      <Tabs.Screen name="empaques" />
      <Tabs.Screen name="disenos" />
      <Tabs.Screen name="inicio" />
      <Tabs.Screen name="calculos" />
      <Tabs.Screen name="historial" />
      <Tabs.Screen name="configuraciones" />
    </Tabs>
  );
}
