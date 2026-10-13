import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { INK_TEXT, MUTED_TEXT, useThemeColors } from "@/constants/app-theme";

// En modo oscuro la barra usa el tinte del encabezado para destacarse sobre
// el fondo azul; en modo claro basta el blanco con sombra.
const NAV_BG = "bg-white dark:bg-brand-input";

export type TabKey =
  | "inicio"
  | "materiales"
  | "empaques"
  | "disenos"
  | "calculos"
  | "historial"
  | "configuraciones";

export type BottomNavProps = {
  active: TabKey;
};

type TabDef = {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: `/${TabKey}`;
};

const TABS: TabDef[] = [
  { key: "materiales", label: "Materiales", icon: "cube-outline", route: "/materiales" },
  { key: "empaques", label: "Empaques", icon: "gift-outline", route: "/empaques" },
  { key: "disenos", label: "Diseños", icon: "sparkles-outline", route: "/disenos" },
  { key: "inicio", label: "Inicio", icon: "home-outline", route: "/inicio" },
  { key: "calculos", label: "Cálculos", icon: "calculator-outline", route: "/calculos" },
  { key: "historial", label: "Historial", icon: "time-outline", route: "/historial" },
  { key: "configuraciones", label: "Configuraciones", icon: "settings-outline", route: "/configuraciones" },
];

/**
 * Barra de navegación inferior de la marca. Reemplaza a la barra nativa del
 * navegador de pestañas, que se oculta en (tabs)/_layout.tsx.
 *
 * Navega con router.navigate y no con router.replace: dentro del navegador
 * de pestañas, navigate reutiliza la pantalla ya montada en lugar de
 * recrearla, por lo que conserva su estado.
 */
export function BottomNav({ active }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();

  return (
    <View
      style={{ paddingBottom: insets.bottom || 10 }}
      className={`flex-row rounded-t-3xl pt-2 shadow-md shadow-black/20 ${NAV_BG}`}
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => !isActive && router.navigate(tab.route)}
            className="flex-1 items-center gap-1 px-0.5 py-1"
            hitSlop={4}
          >
            <Ionicons
              name={tab.icon}
              size={22}
              color={isActive ? theme.ink : theme.mutedInk}
            />
            {/* Con 7 pestañas, cada etiqueta dispone de unos 50 px en un
                teléfono angosto. Se fija un tamaño único en una sola línea y
                los nombres que no caben se truncan con "…". Se descartó el
                ajuste automático de fuente porque reducía cada etiqueta en
                distinta proporción y la barra quedaba irregular. */}
            <Text
              numberOfLines={1}
              className={`text-[10px] ${
                isActive ? `font-extrabold ${INK_TEXT}` : `font-medium ${MUTED_TEXT}`
              }`}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
