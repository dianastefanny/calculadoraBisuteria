import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Dimensions, Image, Modal, Pressable, Text, View } from "react-native";

import { logoutUser, updateConfiguration } from "@/api/client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AppColors, CANVAS_BG, INK_TEXT } from "@/constants/app-theme";
import {
  CURRENCY_OPTIONS,
  setCurrency,
  useCurrency,
} from "@/constants/currency-store";

export type AppHeaderProps = {
  className?: string;
};

/**
 * Encabezado de las pantallas con pestañas: logo de la marca, selector de
 * moneda y cierre de sesión con confirmación.
 */
export function AppHeader({ className = "" }: AppHeaderProps) {
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const currentCurrency = useCurrency();
  const [currencyMenuOpen, setCurrencyMenuOpen] = useState(false);
  // Posición del menú de moneda en coordenadas de la ventana, calculada a
  // partir del botón que lo abre (ver openCurrencyMenu).
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 0 });
  const currencyTriggerRef = useRef<View>(null);

  // Mide la posición real del botón en pantalla para anclar el menú justo
  // debajo, alineado a su borde derecho.
  const openCurrencyMenu = () => {
    currencyTriggerRef.current?.measureInWindow((x, y, width, height) => {
      setMenuPosition({
        top: y + height + 8,
        right: Dimensions.get("window").width - (x + width),
      });
      setCurrencyMenuOpen(true);
    });
  };

  // Actualización optimista: la moneda cambia de inmediato en la app y se
  // persiste en la cuenta en segundo plano, para restaurarla en el próximo
  // inicio de sesión. Un fallo al guardar no revierte el cambio local.
  const selectCurrency = (code: (typeof CURRENCY_OPTIONS)[number]["code"]) => {
    setCurrency(code);
    setCurrencyMenuOpen(false);
    updateConfiguration({ currency: code }).catch(() => {});
  };

  // Revoca el token en el backend y lo elimina del dispositivo. logoutUser no
  // lanza error si el servidor no responde, así que el cierre de sesión local
  // siempre se completa.
  const confirmLogout = async () => {
    setConfirmingLogout(false);
    await logoutUser();
    router.replace("/login");
  };

  return (
    <View
      className={`flex-row items-center justify-between rounded-b-3xl bg-brand-input px-7 pb-5 pt-5 shadow-md shadow-black/10 ${className}`}
    >
      <View className="items-center">
        <Image
          source={require("@/assets/images/logo-cc.png")}
          style={{ width: 90, height: 90 }}
          resizeMode="contain"
        />
        <Text className="text-[12px] font-extrabold tracking-wide text-brand-turquoise">
          CUENTA CUENTAS
        </Text>
      </View>

      <View className="flex-row items-center gap-2">
        <Pressable
          ref={currencyTriggerRef}
          onPress={openCurrencyMenu}
          className="flex-row items-center gap-1 rounded-2xl bg-white px-4 py-3"
        >
          <Text className="text-xs font-extrabold text-brand-background">
            {currentCurrency.trigger}
          </Text>
          <Ionicons
            name="chevron-down"
            size={14}
            color={AppColors.background}
          />
        </Pressable>

        <Pressable
          onPress={() => setConfirmingLogout(true)}
          className="flex-row items-center gap-1 rounded-2xl bg-white px-4 py-3"
        >
          <Ionicons
            name="log-out-outline"
            size={16}
            color={AppColors.background}
          />
          <Text className="text-xs font-extrabold text-brand-background">
            Salir
          </Text>
        </Pressable>
      </View>

      {/* El menú se renderiza en un Modal para quedar por encima de todo el
          contenido sin depender del z-index de los contenedores. */}
      <Modal
        visible={currencyMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCurrencyMenuOpen(false)}
      >
        <Pressable
          className="flex-1"
          onPress={() => setCurrencyMenuOpen(false)}
        >
          <View
            style={{
              position: "absolute",
              top: menuPosition.top,
              right: menuPosition.right,
            }}
            className={`w-40 overflow-hidden rounded-2xl py-1 shadow-md shadow-black/20 ${CANVAS_BG}`}
          >
            {CURRENCY_OPTIONS.map((option) => (
              <Pressable
                key={option.code}
                onPress={() => selectCurrency(option.code)}
                className={`px-4 py-3 ${
                  option.code === currentCurrency.code ? "bg-brand-input" : ""
                }`}
              >
                <Text className={`text-xs font-bold ${INK_TEXT}`}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={confirmingLogout}
        title="Cerrar sesión"
        message="¿Seguro que deseas cerrar sesión?"
        confirmLabel="Cerrar sesión"
        destructive
        onConfirm={confirmLogout}
        onCancel={() => setConfirmingLogout(false)}
      />
    </View>
  );
}
