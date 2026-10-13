import { router, useLocalSearchParams } from "expo-router";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import { Text } from "react-native";

import { fetchConfiguration, getErrorMessage, loginUser } from "@/api/client";
import { BrandHeader } from "@/components/brand-header";
import { Button } from "@/components/button";
import { FormError } from "@/components/form-error";
import { LinkText } from "@/components/link-text";
import { SafeScreen } from "@/components/safe-screen";
import { TextField } from "@/components/text-field";
import { INK_TEXT } from "@/constants/app-theme";
import { setCurrency } from "@/constants/currency-store";

/**
 * Inicio de sesión. Tras autenticar, restaura las preferencias guardadas en
 * la cuenta (tema y moneda) y navega a Inicio.
 */
export default function Login() {
  // Mensaje de confirmación enviado por otra pantalla como parámetro de ruta
  // (registro completado, contraseña restablecida).
  const { notice } = useLocalSearchParams<{ notice?: string }>();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { setColorScheme } = useColorScheme();

  // Valida que no haya campos vacíos, autentica contra la API y guarda el
  // token (loginUser). Los errores de credenciales se muestran en el formulario.
  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Por favor, ingresa tu correo electrónico y contraseña.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await loginUser({ email: email.trim(), password });

      // Restaura el tema y la moneda guardados en la cuenta. Es un paso no
      // crítico: si falla, el inicio de sesión continúa con los valores
      // activos.
      try {
        const configuration = await fetchConfiguration();
        if (configuration.theme === "dark" || configuration.theme === "light") {
          setColorScheme(configuration.theme);
        }
        if (
          configuration.currency === "COP" ||
          configuration.currency === "USD" ||
          configuration.currency === "EUR"
        ) {
          setCurrency(configuration.currency);
        }
      } catch {
        // Se ignora deliberadamente (ver comentario anterior).
      }

      router.replace("/inicio");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeScreen scroll contentContainerClassName="flex-grow justify-center">
      <BrandHeader />
      <Text className={`text-2xl font-extrabold ${INK_TEXT}`}>
        Inicio de sesión
      </Text>
      <Text className="mb-6 mt-2 text-brand-green">
        Ingresa tus credenciales para continuar
      </Text>

      <FormError message={error} />
      {/* El aviso de éxito se oculta mientras haya un error que mostrar. */}
      {!error && <FormError variant="success" message={notice} />}

      <TextField
        label="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        placeholder="ejemplo@correo.com"
        autoCapitalize="none"
        icon="mail-outline"
      />
      <TextField
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        placeholder="Introduce tu contraseña"
        secureTextEntry
        icon="lock-closed-outline"
      />

      <Text
        onPress={() => router.push("/forgot-password")}
        className="mb-5 text-right font-bold text-brand-turquoise underline"
      >
        ¿Olvidaste tu contraseña?
      </Text>

      <Button
        label="Iniciar sesión →"
        onPress={submit}
        loading={submitting}
      />

      <LinkText
        label="¿No tienes cuenta?"
        actionLabel="Regístrate"
        onPress={() => router.push("/register")}
        className="mt-4"
      />
    </SafeScreen>
  );
}
