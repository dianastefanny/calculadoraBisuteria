# Cuenta Cuentas — App móvil

Aplicación móvil (Expo / React Native) para que personas dedicadas a la bisutería calculen el costo real y el precio de venta de sus piezas: materiales, empaque, mano de obra, costos indirectos y prestaciones legales, con un margen de ganancia configurable.

Es el frontend de [`calculadora-bisuteria-api`](https://github.com/dianastefanny/calculadora-bisuteria-api), un backend en Laravel. La app necesita ese backend en ejecución para funcionar.

## Funcionalidades

- **Cuenta**: registro, inicio de sesión y recuperación de contraseña con código enviado por correo.
- **Inicio**: resumen de materiales, empaques, diseños, cálculos, costos indirectos y prestaciones.
- **Materiales**: inventario con categoría, unidad de medida, costo unitario, stock y estado *Disponible/Agotado*.
- **Empaques**: catálogo de empaques con costo y cantidad disponible.
- **Diseños**: receta de cada pieza (materiales y cantidades), referencia y foto tomada con la cámara o elegida de la galería.
- **Cálculos**: cotizador con cronómetro o registro manual del tiempo, cantidad de piezas, descuento e inclusión opcional de costos indirectos y prestaciones. El cálculo lo realiza el backend.
- **Compartir cotización**: genera una imagen con la foto del diseño, los materiales y el precio, sin exponer costos internos.
- **Historial**: cotizaciones con vigencia de 5 días, desglose de costos y registro de la venta, que descuenta del inventario los materiales y el empaque usados.
- **Configuraciones**: datos de la cuenta, contraseña, modo claro/oscuro, preferencias de cálculo, costos indirectos y prestaciones legales.
- **Moneda**: pesos, dólares o euros. Los valores se registran y se muestran en la moneda elegida (no se convierten).
- Búsqueda en todos los listados y actualización deslizando la pantalla hacia abajo.

## Tecnologías

- Expo SDK 57 + Expo Router (navegación basada en archivos)
- React Native + TypeScript
- NativeWind (Tailwind CSS para React Native)
- axios (cliente HTTP) y expo-secure-store (token de sesión)
- expo-image-picker y expo-image-manipulator (fotos de los diseños)
- react-native-view-shot y expo-sharing (cotización como imagen)

## Requisitos

- Node.js 20 o superior
- La app **Expo Go** en el celular (para desarrollo) o el APK instalado
- El backend `calculadora-bisuteria-api` en ejecución y accesible desde el celular

## Instalación y ejecución en desarrollo

1. Instalar dependencias:

   ```bash
   npm install
   ```

2. Configurar la dirección del backend. Copiar `.env.example` como `.env.local` y escribir la IP de la PC donde corre el backend (en Windows se consulta con `ipconfig`):

   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.5:8000/api
   ```

   Debe ser la IP de la red local y no `localhost`, porque en el celular "localhost" es el propio teléfono. El archivo `.env.local` no se sube al repositorio.

3. Iniciar el backend aceptando conexiones de la red (en la carpeta del backend):

   ```bash
   php artisan serve --host=0.0.0.0 --port=8000
   ```

4. Iniciar la app y escanear el código QR con Expo Go (el celular debe estar en la misma red Wi-Fi que la PC):

   ```bash
   npx expo start
   ```

## Generar el APK

El APK se compila en los servidores de Expo (EAS Build) y requiere una cuenta gratuita en [expo.dev](https://expo.dev).

1. En `eas.json`, perfil `preview`, reemplazar el valor de `EXPO_PUBLIC_API_URL` por la URL pública del backend publicado en un servidor. Un APK que apunte a una IP local solo funciona dentro de esa misma red.
2. Ejecutar:

   ```bash
   npx eas-cli login
   npx eas-cli build --platform android --profile preview
   ```

3. Al terminar, EAS entrega un enlace para descargar el archivo `.apk`.

## Estructura del proyecto

```
src/
├── app/                 Pantallas (cada archivo es una ruta de Expo Router)
│   ├── (tabs)/          Pantallas con barra de navegación inferior
│   ├── login.tsx, register.tsx, forgot-password.tsx
├── components/          Componentes reutilizables (formularios, botones, tarjetas…)
├── api/client.js        Cliente de la API: todas las peticiones al backend
└── constants/           Tema visual, moneda, validaciones e interpretación de números
assets/images/           Ícono, logo y pantalla de carga
```
