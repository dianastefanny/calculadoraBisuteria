// Expresiones de validación compartidas por los formularios de cuenta
// (registro y edición de perfil). Deben mantenerse alineadas con las reglas
// del backend (AuthController) para que la app rechace lo mismo que la API.

// Nombre y apellido: letras (con tildes y ñ) y espacios.
export const NAME_REGEX = /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ\s]+$/;

// Teléfono: dígitos, espacios, +, - y paréntesis, entre 7 y 15 caracteres.
export const PHONE_REGEX = /^[0-9+\-\s()]{7,15}$/;

// Correo: validación de forma básica (usuario@dominio.ext); la verificación
// definitiva la hace el backend.
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Contraseña: mínimo 8 caracteres con al menos una mayúscula, una
// minúscula, un número y un carácter especial (lookaheads independientes).
export const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
