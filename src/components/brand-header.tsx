import { Image } from "expo-image";
import { Text, View } from "react-native";

export type BrandHeaderProps = {
  title?: string;
  className?: string;
};

/**
 * Encabezado de marca de la pantalla de inicio de sesión: logo animado y
 * nombre de la aplicación.
 */
export function BrandHeader({
  title = "CUENTA CUENTAS",
  className = "",
}: BrandHeaderProps) {
  return (
    <View className={`mb-6 items-center ${className}`}>
      {/* Logo animado (se reproduce una vez y queda en el logo final).
          expo-image y no Image de react-native, porque en Android solo
          expo-image anima los GIF. */}
      <Image
        source={require("@/assets/images/logo-cc-animado.gif")}
        style={{ width: 200, height: 200, marginBottom: 8 }}
        contentFit="contain"
        autoplay
      />
      <Text className="text-center font-extrabold tracking-wide text-brand-turquoise">
        {title}
      </Text>
    </View>
  );
}
