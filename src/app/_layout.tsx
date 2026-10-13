import "@/global.css";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useEffect } from "react";

import { AppColors } from "@/constants/app-theme";

/**
 * Layout raíz: carga los estilos globales, fija el tema inicial y declara
 * la pila de pantallas de la app (autenticación y la navegación por
 * pestañas). Las pantallas no usan el encabezado nativo porque cada una
 * dibuja el suyo, y la transición entre ellas es un fundido.
 */
export default function RootLayout() {
  const { colorScheme, setColorScheme } = useColorScheme();

  // La app arranca en modo oscuro (tema principal de la marca) sin importar
  // el tema del sistema; al iniciar sesión se aplica el que el usuario
  // guardó en su cuenta.
  //
  // Se ejecuta una sola vez: setColorScheme cambia de referencia cuando el
  // usuario alterna el tema, y como dependencia volvería a forzar el modo
  // oscuro en ese mismo momento.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setColorScheme("dark");
  }, []);

  return (
    <>
      {/* Contraste de los íconos de la barra de estado según el tema. */}
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />

      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          // Fondo del contenedor nativo de cada pantalla. Sin él, durante el
          // fundido se ve un destello blanco del sistema, porque el fondo de
          // la marca solo lo pinta el contenido (CANVAS_BG).
          contentStyle: {
            backgroundColor:
              colorScheme === "dark" ? AppColors.background : AppColors.white,
          },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}
