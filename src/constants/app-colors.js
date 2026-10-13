// Fuente única de los colores de la marca Cuenta Cuentas.
//
// La paleta oficial tiene 8 colores; algunas claves comparten valor porque
// cumplen roles distintos en la guía de marca. Los valores derivados (input,
// inputBorder, backgroundMuted) son variantes con opacidad de esos colores.
//
// Se escribe en JavaScript (CommonJS) porque lo consumen dos sitios:
// tailwind.config.js, que genera las clases bg-brand-*, text-brand-*, etc.,
// y app-theme.ts, que lo expone al código como AppColors.
module.exports = {
  background: '#0D3B66', // Azul oscuro: fondo principal de toda la app; también texto/ícono oscuro sobre chips claros (moneda, "Salir", pestaña activa).
  turquoise: '#2CAFAB', // Turquesa: nombre "CUENTA CUENTAS", enlaces, acentos, 2do color del degradado del botón; también base del tinte de los campos de autenticación (ver "input"/"inputBorder").
  green: '#34B368', // Verde: texto descriptivo bajo títulos, íconos, badges, checkboxes, círculos numerados, 1er color del degradado del botón.
  lightGreen: '#D0FDD7', // Verde claro: únicamente el chip del selector de moneda y el chip "Salir".
  white: '#FFFFFF',
  softText: '#D9D9D9', // Gris oficial: subtítulos secundarios, textos de ayuda e íconos secundarios sobre fondo oscuro.
  input: 'rgba(44, 175, 171, 0.20)', // Fondo translúcido de los campos de texto, derivado del turquesa oficial.
  inputBorder: 'rgba(44, 175, 171, 0.40)', // Borde de los campos de texto, derivado del turquesa oficial.
  error: '#A91619', // Rojo oficial: bordes/texto de error de campo, pastilla "Agotado" y acciones destructivas.
  placeholder: '#D9D9D9', // Gris oficial: texto de ejemplo dentro de los campos vacíos (sobre fondo oscuro).
  warning: '#FDFD96', // Amarillo oficial: únicamente símbolos/íconos de alerta o advertencia.
  backgroundMuted: 'rgba(13, 59, 102, 0.55)', // Azul oscuro oficial al 55% de opacidad, para colores de ícono/placeholder en JS sobre superficies blancas.
};
