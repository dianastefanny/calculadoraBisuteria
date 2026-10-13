import { useColorScheme } from "nativewind";

import AppColorsRaw from "./app-colors.js";

/**
 * Paleta de la marca para uso desde código (íconos, estilos en línea).
 *
 * Los valores viven en app-colors.js porque tailwind.config.js también los
 * consume para generar las clases de color, y la configuración de Tailwind
 * no puede importar TypeScript.
 */
export const AppColors = AppColorsRaw;

// -----------------------------------------------------------------------
// Roles de color dependientes del tema. No agregan colores a la paleta:
// asignan los existentes según el modo claro u oscuro.
//
//   canvas   Fondo de pantallas y superficies elevadas (modales, avisos).
//            Oscuro: background · Claro: white.
//   ink      Texto e íconos principales sobre el canvas (su opuesto).
//            Oscuro: white · Claro: background.
//   mutedInk Texto e íconos secundarios (ayudas, acciones de lápiz/papelera).
//            Oscuro: softText · Claro: backgroundMuted (background al 55 %).
//
// Los colores de acento (verde, turquesa, rojo, amarillo) y el degradado
// de los botones no cambian con el tema y se usan directo desde AppColors.
// -----------------------------------------------------------------------

// Clases de Tailwind con su variante dark: ya resuelta para cada rol.
export const CANVAS_BG = "bg-white dark:bg-brand-background";
export const INK_TEXT = "text-brand-background dark:text-white";
export const MUTED_TEXT = "text-brand-background/55 dark:text-brand-soft-text";
// Caja sutil de un campo dentro del canvas (fondo/borde).
export const FIELD_TINT_BG = "bg-brand-background/[0.08] dark:bg-white/10";
export const FIELD_TINT_BORDER = "border-brand-background/20 dark:border-white/20";

/**
 * Roles de color resueltos al tema activo, para propiedades que no aceptan
 * className (el `color` de un ícono, `placeholderTextColor`, etc.). Incluye
 * también el resto de la paleta sin cambios.
 */
export function useThemeColors() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  return {
    ...AppColors,
    canvas: isDark ? AppColors.background : AppColors.white,
    ink: isDark ? AppColors.white : AppColors.background,
    mutedInk: isDark ? AppColors.softText : AppColors.backgroundMuted,
  };
}

/**
 * Props de estilo para un TextField ubicado sobre el canvas (formularios y
 * Cálculos): fondo y borde sutiles con el color de texto y de placeholder
 * correspondientes al tema activo.
 */
export function useFieldTintProps() {
  const theme = useThemeColors();

  return {
    inputClassName: `${FIELD_TINT_BORDER} ${FIELD_TINT_BG}`,
    inputStyle: { color: theme.ink },
    placeholderColor: theme.mutedInk,
  };
}
