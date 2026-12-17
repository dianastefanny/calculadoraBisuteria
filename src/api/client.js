// -----------------------------------------------------------------------
// Cliente HTTP de la API de Cuenta Cuentas.
//
// Centraliza la comunicación con el backend: autenticación por token,
// conversión entre el formato de la API (snake_case, números como texto) y
// el que usan las pantallas (camelCase, valores listos para formularios), y
// orden de los catálogos.
//
// La dirección del backend se configura con la variable de entorno
// EXPO_PUBLIC_API_URL (ver .env.example), sin modificar el código:
// - Desarrollo: en .env.local, con la IP de la PC en la red local y no
//   localhost, porque en un dispositivo físico "localhost" es el propio
//   teléfono. El backend debe iniciarse con
//   "php artisan serve --host=0.0.0.0" para aceptar conexiones externas.
// - APK: en el bloque "env" del perfil de eas.json, con la URL pública del
//   servidor. Expo incorpora el valor al compilar la app.
// -----------------------------------------------------------------------

import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// toApiNumber interpreta los números escritos por el usuario ("8.000",
// "2,50") antes de enviarlos; toInputValue adapta los que devuelve la API
// ("8000.00") para mostrarlos en los formularios.
import { toApiNumber, toInputValue } from "@/constants/number-input";

const TOKEN_KEY = "auth_token";

// Orden alfabético según las reglas del español, sin distinguir mayúsculas
// ni tildes. Se aplica a todos los catálogos devueltos al resto de la app.
function sortByName(items) {
  return [...items].sort((a, b) =>
    a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
  );
}

// Almacenamiento del token: SecureStore (Keychain/Keystore cifrado) en el
// celular. En la web, que no dispone de ese almacenamiento, se usa
// localStorage; solo se emplea para pruebas de desarrollo.
const isWeb = Platform.OS === "web";

async function getStoredToken() {
  if (isWeb) return localStorage.getItem(TOKEN_KEY);
  return SecureStore.getItemAsync(TOKEN_KEY);
}

async function setStoredToken(token) {
  if (isWeb) {
    localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function clearStoredToken() {
  if (isWeb) {
    localStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

// Debe leerse como process.env.EXPO_PUBLIC_API_URL literal: Expo reemplaza
// esa expresión exacta por su valor al compilar.
const API_URL = process.env.EXPO_PUBLIC_API_URL;

if (!API_URL) {
  console.warn(
    "EXPO_PUBLIC_API_URL no está configurada."
  );
}

const api = axios.create({
  baseURL: API_URL,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  // Render (plan gratis) duerme el servidor tras 15 minutos sin uso y la
  // primera respuesta al despertarlo puede tardar cerca de un minuto.
  timeout: 60000,
});

// Adjunta el token de sesión, si existe, a todas las peticiones salientes.
api.interceptors.request.use(async (config) => {
  const token = await getStoredToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;

/**
 * Convierte un error de axios en un mensaje para el usuario, en orden de
 * prioridad: el primer error de validación de Laravel (422), el `message`
 * general de la respuesta y, si no hubo respuesta, un aviso de conexión.
 */
export function getErrorMessage(error) {
  const data = error?.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors)[0]?.[0];
  return (
    firstFieldError ??
    data?.message ??
    "No se pudo conectar con el servidor. Intenta de nuevo."
  );
}

// -----------------------------------------------------------------------
// Autenticación y cuenta
// -----------------------------------------------------------------------

/**
 * Registra una cuenta nueva. El token que devuelve la API no se guarda: el
 * flujo de registro redirige al inicio de sesión.
 */
export async function registerUser({
  name,
  lastName,
  phone,
  email,
  password,
  confirmPassword,
}) {
  const { data } = await api.post("/register", {
    name,
    last_name: lastName,
    email,
    password,
    password_confirmation: confirmPassword,
    phone: phone || undefined,
  });
  return data; // { user, token }
}

/**
 * Autentica al usuario y persiste el token para que el interceptor lo
 * adjunte en las peticiones siguientes.
 */
export async function loginUser({ email, password }) {
  const { data } = await api.post("/login", { email, password });
  await setStoredToken(data.token);
  return data; // { user, token }
}

/**
 * Revoca el token en el backend y lo elimina del dispositivo. El borrado
 * local se realiza aunque la revocación falle (sin conexión, token vencido),
 * para que el cierre de sesión siempre se complete.
 */
export async function logoutUser() {
  try {
    await api.post("/logout");
  } catch {
    // Se ignora: el token local se elimina igualmente.
  }
  await clearStoredToken();
}

/**
 * Recuperación de contraseña, paso 1: solicita el envío del código. La
 * respuesta es la misma exista o no la cuenta.
 */
export async function forgotPassword({ email }) {
  const { data } = await api.post("/password/forgot", { email });
  return data; // { message }
}

/**
 * Recuperación de contraseña, paso 2: valida el código recibido por correo.
 */
export async function verifyResetCode({ email, code }) {
  const { data } = await api.post("/password/verify-code", { email, code });
  return data; // { message }
}

/**
 * Recuperación de contraseña, paso 3: fija la contraseña nueva con el código
 * ya verificado.
 */
export async function resetPassword({
  email,
  code,
  password,
  confirmPassword,
}) {
  const { data } = await api.post("/password/reset", {
    email,
    code,
    password,
    password_confirmation: confirmPassword,
  });
  return data; // { message }
}

/**
 * Perfil del usuario autenticado.
 */
export async function fetchMe() {
  const { data } = await api.get("/me");
  return {
    name: data.name,
    lastName: data.last_name,
    phone: data.phone ?? "",
    email: data.email,
  };
}

/**
 * Actualiza el perfil (nombre, apellido, teléfono, correo).
 */
export async function updateProfile({ name, lastName, phone, email }) {
  const { data } = await api.put("/me", {
    name,
    last_name: lastName,
    phone,
    email,
  });
  return {
    name: data.name,
    lastName: data.last_name,
    phone: data.phone ?? "",
    email: data.email,
  };
}

/**
 * Cambia la contraseña; el backend verifica antes la contraseña actual.
 */
export async function updatePassword({
  currentPassword,
  newPassword,
  confirmNewPassword,
}) {
  const { data } = await api.put("/password", {
    current_password: currentPassword,
    password: newPassword,
    password_confirmation: confirmNewPassword,
  });
  return data; // { message }
}

/**
 * Elimina la cuenta y todos sus datos de forma definitiva; el backend exige
 * la contraseña actual. Al confirmarse, el token ya no existe en el servidor
 * y se borra también del dispositivo.
 */
export async function deleteAccount({ password }) {
  const { data } = await api.delete("/me", { data: { password } });
  await clearStoredToken();
  return data; // { message }
}

// -----------------------------------------------------------------------
// Categorías de materiales
// -----------------------------------------------------------------------

export async function fetchCategories() {
  const { data } = await api.get("/material-categories");
  return sortByName(
    data.map((category) => ({
      id: String(category.id),
      name: category.name,
    })),
  );
}

// -----------------------------------------------------------------------
// Materiales
// -----------------------------------------------------------------------

// Unidades admitidas por el backend (App\Enums\MaterialUnit) con su
// etiqueta para la interfaz. Deben mantenerse sincronizadas con el enum.
export const MATERIAL_UNIT_OPTIONS = [
  { value: "unit", label: "Unidad" },
  { value: "gram", label: "Gramo" },
  { value: "kilogram", label: "Kilogramo" },
  { value: "meter", label: "Metro" },
  { value: "centimeter", label: "Centímetro" },
  { value: "package", label: "Paquete" },
  { value: "pair", label: "Par" },
];

// Etiqueta en español de una unidad; si no es conocida, devuelve el valor tal cual.
export function getUnitLabel(value) {
  return (
    MATERIAL_UNIT_OPTIONS.find((option) => option.value === value)?.label ??
    value
  );
}

function mapMaterialFromApi(material) {
  return {
    id: String(material.id),
    categoryId: String(material.material_category_id),
    categoryName: material.category?.name ?? "",
    name: material.name,
    unit: material.unit,
    unitCost: toInputValue(material.unit_cost),
    stock: material.stock != null ? toInputValue(material.stock) : "0",
  };
}

export async function fetchMaterials() {
  const { data } = await api.get("/materials");
  return sortByName(data.map(mapMaterialFromApi));
}

export async function createMaterial({
  categoryId,
  name,
  unit,
  unitCost,
  stock,
}) {
  const { data } = await api.post("/materials", {
    material_category_id: Number(categoryId),
    name,
    unit,
    unit_cost: toApiNumber(unitCost),
    stock: toApiNumber(stock),
  });
  return mapMaterialFromApi(data);
}

export async function updateMaterial(
  id,
  { categoryId, name, unit, unitCost, stock },
) {
  const { data } = await api.put(`/materials/${id}`, {
    material_category_id: Number(categoryId),
    name,
    unit,
    unit_cost: toApiNumber(unitCost),
    stock: toApiNumber(stock),
  });
  return mapMaterialFromApi(data);
}

export async function deleteMaterial(id) {
  await api.delete(`/materials/${id}`);
}

// -----------------------------------------------------------------------
// Empaques
// -----------------------------------------------------------------------

function mapPackagingFromApi(packaging) {
  return {
    id: String(packaging.id),
    name: packaging.name,
    unitCost: toInputValue(packaging.unit_cost),
    stock: packaging.stock != null ? toInputValue(packaging.stock) : "0",
  };
}

export async function fetchPackagings() {
  const { data } = await api.get("/packagings");
  return sortByName(data.map(mapPackagingFromApi));
}

export async function createPackaging({ name, unitCost, stock }) {
  const { data } = await api.post("/packagings", {
    name,
    unit_cost: toApiNumber(unitCost),
    stock: toApiNumber(stock),
  });
  return mapPackagingFromApi(data);
}

export async function updatePackaging(id, { name, unitCost, stock }) {
  const { data } = await api.put(`/packagings/${id}`, {
    name,
    unit_cost: toApiNumber(unitCost),
    stock: toApiNumber(stock),
  });
  return mapPackagingFromApi(data);
}

export async function deletePackaging(id) {
  await api.delete(`/packagings/${id}`);
}

// -----------------------------------------------------------------------
// Diseños
// -----------------------------------------------------------------------

function mapDesignFromApi(design) {
  return {
    id: String(design.id),
    name: design.name,
    description: design.description ?? "",
    reference: design.reference ?? "",
    imageUrl: design.image_url ?? null,
    materials: (design.details ?? []).map((detail) => ({
      materialId: String(detail.material_id),
      quantity: toInputValue(detail.quantity),
      materialName: detail.material?.name ?? "",
      materialUnit: detail.material?.unit ?? "",
    })),
  };
}

export async function fetchDesigns() {
  const { data } = await api.get("/designs");
  return sortByName(data.map(mapDesignFromApi));
}

export async function createDesign({
  name,
  description,
  reference,
  materials,
}) {
  const { data } = await api.post("/designs", {
    name,
    description: description || undefined,
    reference: reference || undefined,
    materials: materials.map((item) => ({
      material_id: Number(item.materialId),
      quantity: toApiNumber(item.quantity),
    })),
  });
  return mapDesignFromApi(data);
}

export async function updateDesign(
  id,
  { name, description, reference, materials },
) {
  const { data } = await api.put(`/designs/${id}`, {
    name,
    description: description || undefined,
    reference: reference || undefined,
    materials: materials.map((item) => ({
      material_id: Number(item.materialId),
      quantity: toApiNumber(item.quantity),
    })),
  });
  return mapDesignFromApi(data);
}

export async function deleteDesign(id) {
  await api.delete(`/designs/${id}`);
}

/**
 * Sube o reemplaza la foto de un diseño. `imageUri` es la ruta local de la
 * foto ya procesada; se envía como multipart/form-data, el único formato en
 * que Laravel recibe archivos.
 */
export async function uploadDesignImage(id, imageUri) {
  const formData = new FormData();
  formData.append("image", {
    uri: imageUri,
    name: `diseno-${id}.jpg`,
    type: "image/jpeg",
  });

  const { data } = await api.post(`/designs/${id}/image`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return mapDesignFromApi(data);
}

export async function deleteDesignImage(id) {
  const { data } = await api.delete(`/designs/${id}/image`);
  return mapDesignFromApi(data);
}

// -----------------------------------------------------------------------
// Configuración de costos y preferencias
// -----------------------------------------------------------------------

function mapConfigurationFromApi(configuration) {
  return {
    monthlySalary: toInputValue(configuration.monthly_salary),
    monthlyWorkingHours: toInputValue(configuration.monthly_working_hours),
    // null en la API significa "sin configurar"; se representa como cadena
    // vacía para que el campo del formulario aparezca vacío.
    monthlyProduction:
      configuration.monthly_production != null
        ? toInputValue(configuration.monthly_production)
        : "",
    defaultMargin: toInputValue(configuration.default_margin),
    currency: configuration.currency,
    theme: configuration.theme,
  };
}

export async function fetchConfiguration() {
  const { data } = await api.get("/configuration");
  return mapConfigurationFromApi(data);
}

/**
 * Actualización parcial de la configuración: los campos no informados
 * (undefined) se omiten del cuerpo de la petición y no se modifican.
 * @param {{ monthlySalary?: string, monthlyWorkingHours?: string, monthlyProduction?: string, defaultMargin?: string, theme?: string, currency?: string }} params
 */
export async function updateConfiguration({
  monthlySalary,
  monthlyWorkingHours,
  monthlyProduction,
  defaultMargin,
  theme,
  currency,
} = {}) {
  const { data } = await api.put("/configuration", {
    monthly_salary: toApiNumber(monthlySalary),
    monthly_working_hours: toApiNumber(monthlyWorkingHours),
    // Tres casos: undefined (no se modifica, se omite), "" o null (borra el
    // valor; se envía null porque "" no supera la validación numérica) y un
    // número.
    monthly_production:
      monthlyProduction === undefined
        ? undefined
        : monthlyProduction === "" || monthlyProduction === null
          ? null
          : toApiNumber(monthlyProduction),
    default_margin: toApiNumber(defaultMargin),
    theme,
    currency,
  });
  return mapConfigurationFromApi(data);
}

// -----------------------------------------------------------------------
// Tipos de costo indirecto
// -----------------------------------------------------------------------

export async function fetchCostTypes() {
  const { data } = await api.get("/cost-types");
  return sortByName(
    data.map((costType) => ({
      id: String(costType.id),
      name: costType.name,
    })),
  );
}

export async function createCostType({ name }) {
  const { data } = await api.post("/cost-types", { name });
  return { id: String(data.id), name: data.name };
}

// -----------------------------------------------------------------------
// Costos indirectos
// -----------------------------------------------------------------------

function mapIndirectCostFromApi(indirectCost) {
  return {
    id: String(indirectCost.id),
    costTypeId: String(indirectCost.cost_type_id),
    costTypeName: indirectCost.cost_type?.name ?? "",
    name: indirectCost.name,
    monthlyAmount: toInputValue(indirectCost.monthly_amount),
  };
}

export async function fetchIndirectCosts() {
  const { data } = await api.get("/indirect-costs");
  return sortByName(data.map(mapIndirectCostFromApi));
}

export async function createIndirectCost({ costTypeId, name, monthlyAmount }) {
  const { data } = await api.post("/indirect-costs", {
    cost_type_id: Number(costTypeId),
    name,
    monthly_amount: toApiNumber(monthlyAmount),
  });
  return mapIndirectCostFromApi(data);
}

export async function updateIndirectCost(
  id,
  { costTypeId, name, monthlyAmount },
) {
  const { data } = await api.put(`/indirect-costs/${id}`, {
    cost_type_id: Number(costTypeId),
    name,
    monthly_amount: toApiNumber(monthlyAmount),
  });
  return mapIndirectCostFromApi(data);
}

export async function deleteIndirectCost(id) {
  await api.delete(`/indirect-costs/${id}`);
}

// -----------------------------------------------------------------------
// Tipos de prestación
// -----------------------------------------------------------------------

export async function fetchBenefitTypes() {
  const { data } = await api.get("/benefit-types");
  return sortByName(
    data.map((benefitType) => ({
      id: String(benefitType.id),
      name: benefitType.name,
    })),
  );
}

export async function createBenefitType({ name }) {
  const { data } = await api.post("/benefit-types", { name });
  return { id: String(data.id), name: data.name };
}

// -----------------------------------------------------------------------
// Prestaciones legales (la cuenta se crea con cinco por defecto)
// -----------------------------------------------------------------------

function mapBenefitFromApi(benefit) {
  return {
    id: String(benefit.id),
    benefitTypeId: String(benefit.benefit_type_id),
    benefitTypeName: benefit.benefit_type?.name ?? "",
    name: benefit.name,
    percentage: toInputValue(benefit.percentage),
  };
}

export async function fetchBenefits() {
  const { data } = await api.get("/benefits");
  return sortByName(data.map(mapBenefitFromApi));
}

export async function createBenefit({ benefitTypeId, name, percentage }) {
  const { data } = await api.post("/benefits", {
    benefit_type_id: Number(benefitTypeId),
    name,
    percentage: toApiNumber(percentage),
  });
  return mapBenefitFromApi(data);
}

export async function updateBenefit(id, { benefitTypeId, name, percentage }) {
  const { data } = await api.put(`/benefits/${id}`, {
    benefit_type_id: benefitTypeId ? Number(benefitTypeId) : undefined,
    name,
    percentage: toApiNumber(percentage),
  });
  return mapBenefitFromApi(data);
}

export async function deleteBenefit(id) {
  await api.delete(`/benefits/${id}`);
}

// -----------------------------------------------------------------------
// Cálculos e historial. El historial no tiene un endpoint propio: son los
// cálculos guardados (GET/DELETE /calculations).
// -----------------------------------------------------------------------

// Adapta un cálculo de la API a una entrada del historial. Si el diseño se
// eliminó, se muestra un nombre de reemplazo.
function mapCalculationToHistoryEntry(calculation) {
  const materialNames = (calculation.design?.details ?? [])
    .map((detail) => detail.material?.name)
    .filter(Boolean);

  return {
    id: String(calculation.id),
    pieceName: calculation.design?.name ?? "Diseño eliminado",
    pieceReference: calculation.design?.reference ?? "",
    pieceImageUrl: calculation.design?.image_url ?? null,
    materialNames,
    materialsCost: Number(calculation.materials_cost),
    packagingCost: Number(calculation.packaging_cost),
    laborCost: Number(calculation.labor_cost),
    indirectCostsTotal: Number(calculation.indirect_cost),
    legalBenefitsCost: Number(calculation.benefits_cost),
    totalCost: Number(calculation.total_cost),
    profitMargin: Number(calculation.margin),
    salePrice: Number(calculation.sale_price),
    quantity: Number(calculation.quantity),
    discountPercentage:
      calculation.discount_percentage != null
        ? Number(calculation.discount_percentage)
        : null,
    finalPrice: Number(calculation.final_price),
    isSold: Boolean(calculation.is_sold),
    validUntil: calculation.valid_until,
    createdAt: calculation.created_at,
  };
}

export async function fetchHistory() {
  const { data } = await api.get("/calculations");
  return data.map(mapCalculationToHistoryEntry);
}

export async function deleteHistoryEntry(id) {
  await api.delete(`/calculations/${id}`);
}

/**
 * Registra la venta de una cotización: el backend descuenta del inventario
 * los materiales (por la cantidad de piezas) y el empaque. Responde con
 * error si falta stock o si la cotización ya estaba vendida.
 */
export async function markCalculationSold(id) {
  const { data } = await api.post(`/calculations/${id}/mark-sold`);
  return mapCalculationToHistoryEntry(data);
}

/**
 * Solicita el cálculo de costo y precio de una pieza (POST /calculations) y
 * devuelve el desglose normalizado. Los campos opcionales vacíos se omiten
 * para que el backend aplique sus valores por defecto; la cantidad de
 * empaque solo se envía si hay un empaque seleccionado.
 */
export async function calculatePieceCost({
  designId,
  packagingId,
  productionTimeMinutes,
  packagingQuantity,
  quantity,
  discountPercentage,
  includeIndirectCosts,
  includeBenefits,
}) {
  const { data } = await api.post("/calculations", {
    design_id: Number(designId),
    production_time_minutes: productionTimeMinutes,
    packaging_id: packagingId ? Number(packagingId) : undefined,
    packaging_quantity: packagingId
      ? packagingQuantity || undefined
      : undefined,
    quantity: quantity || undefined,
    discount_percentage: discountPercentage || undefined,
    include_indirect_costs: includeIndirectCosts,
    include_benefits: includeBenefits,
  });
  return {
    materialsCost: Number(data.materials_cost),
    packagingCost: Number(data.packaging_cost),
    laborCost: Number(data.labor_cost),
    indirectCostsTotal: Number(data.indirect_cost),
    legalBenefitsCost: Number(data.benefits_cost),
    totalCost: Number(data.total_cost),
    profitMargin: Number(data.margin),
    salePrice: Number(data.sale_price),
    quantity: Number(data.quantity),
    discountPercentage:
      data.discount_percentage != null
        ? Number(data.discount_percentage)
        : null,
    finalPrice: Number(data.final_price),
    validUntil: data.valid_until,
    createdAt: data.created_at,
  };
}

// -----------------------------------------------------------------------
// Estadísticas del resumen de Inicio
// -----------------------------------------------------------------------

export async function fetchStatistics() {
  const { data } = await api.get("/statistics/summary");
  return {
    totalMaterials: data.total_materials,
    totalMaterialCategories: data.total_material_categories,
    totalDesigns: data.total_designs,
    totalPackagings: data.total_packagings,
    totalIndirectCosts: data.total_indirect_costs,
    totalBenefits: data.total_benefits,
    totalCalculations: data.total_calculations,
    lastCalculationAt: data.last_calculation_at,
  };
}
