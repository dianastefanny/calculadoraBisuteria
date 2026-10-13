import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";

import { getErrorMessage, registerUser } from "@/api/client";
import { Button } from "@/components/button";
import { FormError } from "@/components/form-error";
import { LinkText } from "@/components/link-text";
import { SafeScreen } from "@/components/safe-screen";
import { TextField } from "@/components/text-field";
import { INK_TEXT, MUTED_TEXT } from "@/constants/app-theme";
import {
  EMAIL_REGEX,
  NAME_REGEX,
  PASSWORD_REGEX,
  PHONE_REGEX,
} from "@/constants/validation";

/**
 * Registro de cuenta. Valida el formulario en el cliente con las mismas
 * reglas que aplica la API y, al crear la cuenta, redirige al inicio de
 * sesión con un mensaje de confirmación.
 */
export default function Register() {
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  // Opcional: no forma parte de la validación de campos obligatorios.
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Valida en orden y se detiene en el primer error, para mostrar un único
  // mensaje a la vez; luego registra la cuenta en la API.
  const submit = async () => {
    // Campos obligatorios (todos excepto el teléfono).
    if (!name.trim() || !lastName.trim() || !email.trim() || !password || !confirm) {
      setError("Por favor, completa todos los campos.");
      return;
    }

    // Nombre y apellido: solo letras y espacios.
    if (!NAME_REGEX.test(name.trim()) || !NAME_REGEX.test(lastName.trim())) {
      setError("El nombre y el apellido solo pueden contener letras y espacios.");
      return;
    }

    // Teléfono: se valida solo si se ingresó.
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      setError("Ingresa un número de teléfono válido.");
      return;
    }

    // Formato de correo.
    if (!EMAIL_REGEX.test(email.trim())) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }

    // Requisitos de seguridad de la contraseña (descritos bajo el campo).
    if (!PASSWORD_REGEX.test(password)) {
      setError("La contraseña no cumple los requisitos indicados abajo.");
      return;
    }

    // Confirmación de contraseña.
    if (password !== confirm) {
      setError("Las contraseñas ingresadas no coinciden.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await registerUser({
        name: name.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
        confirmPassword: confirm,
      });
      router.replace({
        pathname: "/login",
        params: { notice: "Cuenta creada correctamente. Ingresa para continuar." },
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeScreen scroll>
      <Text className={`text-[30px] font-extrabold ${INK_TEXT}`}>Registro</Text>
      <Text className="mb-6 mt-2 text-brand-green">
        Regístrate para comenzar a utilizar Cuenta Cuentas
      </Text>

      <FormError message={error} />

      <TextField
        label="Nombre completo"
        value={name}
        onChangeText={setName}
        placeholder="Tu nombre"
        icon="person-outline"
      />

      <TextField
        label="Apellido"
        value={lastName}
        onChangeText={setLastName}
        placeholder="Tu apellido"
        icon="person-outline"
      />

      <TextField
        label="Teléfono (opcional)"
        value={phone}
        onChangeText={setPhone}
        placeholder="Ej. 3001234567"
        keyboardType="phone-pad"
        icon="call-outline"
      />

      <TextField
        label="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        placeholder="ejemplo@correo.com"
        autoCapitalize="none"
        keyboardType="email-address"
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
      <Text className={`-mt-3 mb-4 text-sm ${MUTED_TEXT}`}>
        La contraseña debe tener mínimo 8 caracteres, con al menos una
        mayúscula, una minúscula, un número y un carácter especial.
      </Text>

      <TextField
        label="Confirmar contraseña"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="Repite tu contraseña"
        secureTextEntry
        icon="lock-closed-outline"
      />

      <Button
        label="Crear cuenta"
        onPress={submit}
        loading={submitting}
        className="mt-1"
      />

      <LinkText
        label="¿Ya tienes cuenta?"
        actionLabel="Inicia sesión"
        onPress={() => router.back()}
        className="mt-5"
      />
    </SafeScreen>
  );
}
