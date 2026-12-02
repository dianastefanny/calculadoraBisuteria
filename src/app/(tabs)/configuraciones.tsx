import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useColorScheme } from "nativewind";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";

import {
  deleteAccount,
  deleteBenefit,
  deleteIndirectCost as deleteIndirectCostApi,
  fetchBenefits,
  fetchConfiguration,
  fetchIndirectCosts,
  fetchMe,
  getErrorMessage,
  updateConfiguration,
  updatePassword,
  updateProfile,
} from "@/api/client";
import { BenefitFormModal, type ApiBenefit } from "@/components/benefit-form-modal";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  EditFieldModal,
  type EditFieldModalField,
} from "@/components/edit-field-modal";
import { FormError } from "@/components/form-error";
import {
  IndirectCostFormModal,
  type ApiIndirectCost,
} from "@/components/indirect-cost-form-modal";
import { TabScreen } from "@/components/tab-screen";
import {
  AppColors,
  INK_TEXT,
  MUTED_TEXT,
  useThemeColors,
} from "@/constants/app-theme";
import { formatAmount, useCurrency } from "@/constants/currency-store";
import { parseNumberInput } from "@/constants/number-input";
import {
  EMAIL_REGEX,
  NAME_REGEX,
  PASSWORD_REGEX,
  PHONE_REGEX,
} from "@/constants/validation";

type EditableRowKey =
  | "nameLastName"
  | "phone"
  | "email"
  | "monthlySalary"
  | "monthlyProductiveHours"
  | "monthlyProduction"
  | "defaultMargin";

const PROFILE_ROW_KEYS: EditableRowKey[] = ["nameLastName", "phone", "email"];
const SETTINGS_ROW_KEYS: EditableRowKey[] = [
  "monthlySalary",
  "monthlyProductiveHours",
  "monthlyProduction",
  "defaultMargin",
];

/**
 * Configuración de la cuenta, organizada en secciones independientes:
 * - Datos de la cuenta y seguridad (GET/PUT /me, PUT /password).
 * - Apariencia: tema claro u oscuro.
 * - Preferencias de cálculo (GET/PUT /configuration).
 * - Costos indirectos y prestaciones legales (CRUD propio de cada uno).
 *
 * Cada sección se carga por separado, de modo que un error en una no
 * impide usar las demás.
 */
export default function Configuraciones() {
  const theme = useThemeColors();
  const currency = useCurrency();
  // Tema activo según NativeWind (controla las variantes dark: de toda la
  // app). La elección se persiste en configuration.theme y se restaura al
  // iniciar sesión.
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDarkMode = colorScheme === "dark";

  // Datos de la cuenta; cada fila se edita en su propio EditFieldModal.
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Los estados *Loading inician en true y no vuelven a activarse: solo la
  // carga inicial muestra el indicador; las recargas son silenciosas.
  const loadProfile = useCallback(async () => {
    try {
      const profile = await fetchMe();
      setName(profile.name);
      setLastName(profile.lastName);
      setPhone(profile.phone);
      setEmail(profile.email);
      setProfileError(null);
    } catch (err) {
      setProfileError(getErrorMessage(err));
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Envía el cambio de perfil y sincroniza todos los campos con la respuesta
  // de la API, que se toma como fuente de verdad.
  const saveProfile = async (
    overrides: Partial<{
      name: string;
      lastName: string;
      phone: string;
      email: string;
    }>,
  ) => {
    try {
      const updated = await updateProfile({
        name: overrides.name ?? name,
        lastName: overrides.lastName ?? lastName,
        phone: overrides.phone ?? phone,
        email: overrides.email ?? email,
      });
      setName(updated.name);
      setLastName(updated.lastName);
      setPhone(updated.phone);
      setEmail(updated.email);
      setProfileError(null);
    } catch (err) {
      setProfileError(getErrorMessage(err));
    }
  };

  // Preferencias de cálculo: base del costo de mano de obra, prestaciones
  // y costos indirectos en CalculationController.
  const [monthlySalary, setMonthlySalary] = useState("0");
  const [monthlyProductiveHours, setMonthlyProductiveHours] = useState("0");
  // Opcional ("" = sin configurar). Con valor, los costos indirectos se
  // reparten por pieza; sin él, por minuto de mano de obra.
  const [monthlyProduction, setMonthlyProduction] = useState("");
  const [defaultMargin, setDefaultMargin] = useState("0");
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      const configuration = await fetchConfiguration();
      setMonthlySalary(configuration.monthlySalary);
      setMonthlyProductiveHours(configuration.monthlyWorkingHours);
      setMonthlyProduction(configuration.monthlyProduction);
      setDefaultMargin(configuration.defaultMargin);
      setConfigError(null);
    } catch (err) {
      setConfigError(getErrorMessage(err));
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Envía la configuración completa (los valores actuales más el campo
  // modificado) y sincroniza el estado con la respuesta de la API.
  const saveConfig = async (
    overrides: Partial<{
      monthlySalary: string;
      monthlyProductiveHours: string;
      monthlyProduction: string;
      defaultMargin: string;
      theme: string;
    }>,
  ) => {
    try {
      const updated = await updateConfiguration({
        monthlySalary: overrides.monthlySalary ?? monthlySalary,
        monthlyWorkingHours:
          overrides.monthlyProductiveHours ?? monthlyProductiveHours,
        monthlyProduction: overrides.monthlyProduction ?? monthlyProduction,
        defaultMargin: overrides.defaultMargin ?? defaultMargin,
        theme: overrides.theme ?? colorScheme,
      });
      setMonthlySalary(updated.monthlySalary);
      setMonthlyProductiveHours(updated.monthlyWorkingHours);
      setMonthlyProduction(updated.monthlyProduction);
      setDefaultMargin(updated.defaultMargin);
      setConfigError(null);
    } catch (err) {
      setConfigError(getErrorMessage(err));
    }
  };

  // Costos indirectos, gestionados directamente en esta pantalla.
  const [indirectCosts, setIndirectCosts] = useState<ApiIndirectCost[]>([]);
  const [indirectCostsLoading, setIndirectCostsLoading] = useState(true);
  const [indirectCostsError, setIndirectCostsError] = useState<string | null>(
    null,
  );
  const [indirectCostFormVisible, setIndirectCostFormVisible] =
    useState(false);
  const [editingIndirectCost, setEditingIndirectCost] =
    useState<ApiIndirectCost | null>(null);
  const [deletingIndirectCost, setDeletingIndirectCost] =
    useState<ApiIndirectCost | null>(null);

  const loadIndirectCosts = useCallback(async () => {
    try {
      setIndirectCosts(await fetchIndirectCosts());
      setIndirectCostsError(null);
    } catch (err) {
      setIndirectCostsError(getErrorMessage(err));
    } finally {
      setIndirectCostsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIndirectCosts();
  }, [loadIndirectCosts]);

  const openCreateIndirectCost = () => {
    setEditingIndirectCost(null);
    setIndirectCostFormVisible(true);
  };

  const openEditIndirectCost = (item: ApiIndirectCost) => {
    setEditingIndirectCost(item);
    setIndirectCostFormVisible(true);
  };

  const confirmDeleteIndirectCost = async () => {
    if (deletingIndirectCost) {
      try {
        await deleteIndirectCostApi(deletingIndirectCost.id);
        await loadIndirectCosts();
      } catch (err) {
        setIndirectCostsError(getErrorMessage(err));
      }
    }
    setDeletingIndirectCost(null);
  };

  // Prestaciones legales. La cuenta se crea con cinco por defecto (ARL,
  // vacaciones, cesantías, salud y pensión) que pueden editarse, eliminarse
  // o complementarse. En Cálculos se incluyen o excluyen como grupo.
  const [benefits, setBenefits] = useState<ApiBenefit[]>([]);
  const [benefitsLoading, setBenefitsLoading] = useState(true);
  const [benefitsError, setBenefitsError] = useState<string | null>(null);
  const [benefitFormVisible, setBenefitFormVisible] = useState(false);
  const [editingBenefit, setEditingBenefit] = useState<ApiBenefit | null>(
    null,
  );
  const [deletingBenefit, setDeletingBenefit] = useState<ApiBenefit | null>(
    null,
  );

  const loadBenefits = useCallback(async () => {
    try {
      setBenefits(await fetchBenefits());
      setBenefitsError(null);
    } catch (err) {
      setBenefitsError(getErrorMessage(err));
    } finally {
      setBenefitsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBenefits();
  }, [loadBenefits]);

  const openCreateBenefit = () => {
    setEditingBenefit(null);
    setBenefitFormVisible(true);
  };

  const openEditBenefit = (item: ApiBenefit) => {
    setEditingBenefit(item);
    setBenefitFormVisible(true);
  };

  const confirmDeleteBenefit = async () => {
    if (deletingBenefit) {
      try {
        await deleteBenefit(deletingBenefit.id);
        await loadBenefits();
      } catch (err) {
        setBenefitsError(getErrorMessage(err));
      }
    }
    setDeletingBenefit(null);
  };

  const [editingRow, setEditingRow] = useState<EditableRowKey | null>(null);

  // Definición declarativa de las filas editables (datos de la cuenta y
  // preferencias de cálculo): etiqueta, valor mostrado, campos del
  // formulario, validación y acción de guardado. Una sola instancia de
  // EditFieldModal se configura según la fila seleccionada.
  const editableRows: Record<
    EditableRowKey,
    {
      rowLabel: string;
      displayValue: string;
      fields: EditFieldModalField[];
      validate: (values: Record<string, string>) => string | null;
      onSave: (values: Record<string, string>) => void;
    }
  > = {
    nameLastName: {
      rowLabel: "Nombre y apellido",
      displayValue: `${name} ${lastName}`.trim(),
      fields: [
        {
          key: "name",
          label: "Nombre",
          value: name,
          placeholder: "Tu nombre",
          icon: "person-outline",
        },
        {
          key: "lastName",
          label: "Apellido",
          value: lastName,
          placeholder: "Tu apellido",
          icon: "person-outline",
        },
      ],
      validate: (v) =>
        !v.name.trim() || !v.lastName.trim()
          ? "El nombre y el apellido son obligatorios."
          : !NAME_REGEX.test(v.name.trim()) ||
              !NAME_REGEX.test(v.lastName.trim())
            ? "El nombre y el apellido solo pueden contener letras y espacios."
            : null,
      onSave: (v) => saveProfile({ name: v.name.trim(), lastName: v.lastName.trim() }),
    },
    phone: {
      rowLabel: "Teléfono",
      displayValue: phone,
      fields: [
        {
          key: "phone",
          label: "Teléfono",
          value: phone,
          placeholder: "Ej. 3001234567",
          icon: "call-outline",
          keyboardType: "phone-pad",
        },
      ],
      // Opcional: el formato solo se valida si se ingresó un valor.
      validate: (v) =>
        v.phone.trim() && !PHONE_REGEX.test(v.phone.trim())
          ? "Ingresa un número de teléfono válido."
          : null,
      onSave: (v) => saveProfile({ phone: v.phone.trim() }),
    },
    email: {
      rowLabel: "Correo electrónico",
      displayValue: email,
      fields: [
        {
          key: "email",
          label: "Correo electrónico",
          value: email,
          placeholder: "ejemplo@correo.com",
          icon: "mail-outline",
          keyboardType: "email-address",
          autoCapitalize: "none",
        },
      ],
      validate: (v) =>
        !v.email.trim()
          ? "El correo es obligatorio."
          : !EMAIL_REGEX.test(v.email.trim())
            ? "Ingresa un correo electrónico válido."
            : null,
      onSave: (v) => saveProfile({ email: v.email.trim() }),
    },
    monthlySalary: {
      rowLabel: "Salario mensual",
      displayValue: monthlySalary,
      fields: [
        {
          key: "monthlySalary",
          label: "Salario mensual",
          value: monthlySalary,
          placeholder: "0",
          keyboardType: "numeric",
        },
      ],
      validate: (v) =>
        parseNumberInput(v.monthlySalary) === null
          ? "Ingresa un valor numérico válido."
          : null,
      onSave: (v) => saveConfig({ monthlySalary: v.monthlySalary }),
    },
    monthlyProductiveHours: {
      rowLabel: "Horas productivas de trabajo mensual",
      displayValue: monthlyProductiveHours,
      fields: [
        {
          key: "monthlyProductiveHours",
          label: "Horas productivas de trabajo mensual",
          value: monthlyProductiveHours,
          placeholder: "0",
          keyboardType: "numeric",
        },
      ],
      validate: (v) =>
        parseNumberInput(v.monthlyProductiveHours) === null
          ? "Ingresa un valor numérico válido."
          : null,
      onSave: (v) =>
        saveConfig({ monthlyProductiveHours: v.monthlyProductiveHours }),
    },
    monthlyProduction: {
      rowLabel: "Piezas productivas mensuales (opcional)",
      displayValue: monthlyProduction,
      fields: [
        {
          key: "monthlyProduction",
          value: monthlyProduction,
          keyboardType: "numeric",
          helperText:
            "Si lo llenas, los costos indirectos se reparten por pieza en vez de por minuto de mano de obra. Déjalo vacío para seguir calculando por minutos.",
        },
      ],
      validate: (v) => {
        const trimmed = v.monthlyProduction.trim();
        if (!trimmed) return null;
        return parseNumberInput(trimmed) === null
          ? "Ingresa un número válido, o déjalo vacío."
          : null;
      },
      onSave: (v) =>
        saveConfig({ monthlyProduction: v.monthlyProduction.trim() }),
    },
    defaultMargin: {
      rowLabel: "Margen de ganancia por defecto (%)",
      displayValue: defaultMargin,
      fields: [
        {
          key: "defaultMargin",
          label: "Margen de ganancia por defecto (%)",
          value: defaultMargin,
          placeholder: "0",
          keyboardType: "numeric",
        },
      ],
      validate: (v) => {
        const value = parseNumberInput(v.defaultMargin);
        return value === null || value > 99.99
          ? "Ingresa un porcentaje válido entre 0 y 99,99."
          : null;
      },
      onSave: (v) => saveConfig({ defaultMargin: v.defaultMargin }),
    },
  };
  const activeRow = editingRow ? editableRows[editingRow] : null;

  // Cambio de contraseña, en su propio formulario modal.
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const passwordFields: EditFieldModalField[] = [
    {
      key: "currentPassword",
      label: "Contraseña actual",
      value: "",
      placeholder: "Introduce tu contraseña actual",
      secureTextEntry: true,
      icon: "lock-closed-outline",
    },
    {
      key: "newPassword",
      label: "Nueva contraseña",
      value: "",
      placeholder: "Introduce la contraseña aquí",
      secureTextEntry: true,
      icon: "lock-closed-outline",
      helperText:
        "La contraseña debe tener mínimo 8 caracteres, con al menos una mayúscula, una minúscula, un número y un carácter especial.",
    },
    {
      key: "confirmNewPassword",
      label: "Confirmar nueva contraseña",
      value: "",
      placeholder: "Introduce la contraseña aquí",
      secureTextEntry: true,
      icon: "lock-closed-outline",
    },
  ];

  const validatePassword = (v: Record<string, string>) => {
    if (!v.currentPassword || !v.newPassword || !v.confirmNewPassword) {
      return "Completa los tres campos de contraseña.";
    }
    if (!PASSWORD_REGEX.test(v.newPassword)) {
      return "La nueva contraseña no cumple los requisitos indicados arriba.";
    }
    if (v.newPassword !== v.confirmNewPassword) {
      return "Las contraseñas ingresadas no coinciden.";
    }
    // La contraseña actual solo puede verificarla el backend.
    return null;
  };

  const savePassword = async (v: Record<string, string>) => {
    try {
      await updatePassword({
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
        confirmNewPassword: v.confirmNewPassword,
      });
      setPasswordError(null);
      setPasswordSuccess("Contraseña actualizada correctamente.");
    } catch (err) {
      setPasswordSuccess(null);
      setPasswordError(getErrorMessage(err));
    }
  };

  // Eliminación de cuenta en dos pasos: un aviso de que la acción es
  // irreversible y luego la contraseña, que verifica el backend. El error se
  // muestra con un diálogo y no en la tarjeta porque el formulario ya se
  // cerró al enviarse.
  const [deleteWarningVisible, setDeleteWarningVisible] = useState(false);
  const [deletePasswordVisible, setDeletePasswordVisible] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const deleteAccountFields: EditFieldModalField[] = [
    {
      key: "password",
      label: "Contraseña",
      value: "",
      placeholder: "Introduce tu contraseña",
      secureTextEntry: true,
      icon: "lock-closed-outline",
      helperText:
        "Se borrarán de forma definitiva tus datos, materiales, empaques, diseños, fotos y cotizaciones.",
    },
  ];

  const confirmDeleteAccount = async (v: Record<string, string>) => {
    try {
      await deleteAccount({ password: v.password });
      router.replace("/login");
    } catch (err) {
      setDeleteError(getErrorMessage(err));
    }
  };

  // Iniciales del avatar de la sección de cuenta ("Ana Pérez" → "AP").
  const initials =
    `${name.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase();

  const renderEditableRow = (key: EditableRowKey, isFirst: boolean) => {
    const row = editableRows[key];
    return (
      <Pressable
        key={key}
        onPress={() => setEditingRow(key)}
        className={`flex-row items-center justify-between py-3 ${
          isFirst ? "" : "border-t border-brand-input-border"
        }`}
      >
        <View className="flex-1">
          <Text className={`text-sm ${MUTED_TEXT}`}>{row.rowLabel}</Text>
          <Text className={`mt-0.5 font-bold ${INK_TEXT}`}>
            {row.displayValue || "—"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.mutedInk} />
      </Pressable>
    );
  };

  // Deslizar para actualizar: recarga las cuatro secciones en paralelo.
  const refreshAll = async () => {
    await Promise.all([
      loadProfile(),
      loadConfig(),
      loadIndirectCosts(),
      loadBenefits(),
    ]);
  };

  return (
    <TabScreen active="configuraciones" onRefresh={refreshAll}>
      <Text className={`mb-6 text-xl font-extrabold ${INK_TEXT}`}>
        Configuraciones
      </Text>

      <Card className="mb-6">
        <View className="mb-2 flex-row items-center gap-4">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-brand-green">
            <Text
              className="text-lg font-extrabold"
              style={{ color: AppColors.white }}
            >
              {initials}
            </Text>
          </View>
          <Text className={`flex-1 text-[17px] font-extrabold ${INK_TEXT}`}>
            Datos de la cuenta
          </Text>
        </View>

        <FormError message={profileError} />

        {profileLoading ? (
          <Text className={`py-3 text-center ${MUTED_TEXT}`}>
            Cargando datos de la cuenta...
          </Text>
        ) : (
          PROFILE_ROW_KEYS.map((key, index) =>
            renderEditableRow(key, index === 0),
          )
        )}
      </Card>

      <Card className="mb-6">
        <Text className={`mb-2 text-[17px] font-extrabold ${INK_TEXT}`}>
          Seguridad
        </Text>

        <FormError variant="success" message={passwordSuccess} />
        <FormError message={passwordError} />

        <Pressable
          onPress={() => {
            setPasswordSuccess(null);
            setPasswordError(null);
            setChangingPassword(true);
          }}
          className="flex-row items-center justify-between py-3"
        >
          <View className="flex-1">
            <Text className={`text-sm ${MUTED_TEXT}`}>Contraseña</Text>
            <Text className={`mt-0.5 font-bold ${INK_TEXT}`}>••••••••</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.mutedInk} />
        </Pressable>

        <Pressable
          onPress={() => setDeleteWarningVisible(true)}
          className="flex-row items-center justify-between border-t border-brand-input-border py-3"
        >
          <Text className="flex-1 font-bold text-brand-error">
            Eliminar cuenta
          </Text>
          <Ionicons name="trash-outline" size={18} color={theme.mutedInk} />
        </Pressable>
      </Card>

      <Card className="mb-6">
        <Text className={`mb-2 text-[17px] font-extrabold ${INK_TEXT}`}>
          Apariencia
        </Text>

        <View className="flex-row items-center justify-between py-3">
          <View className="flex-1">
            <Text className={`text-sm ${MUTED_TEXT}`}>Modo oscuro</Text>
            <Text className={`mt-0.5 font-bold ${INK_TEXT}`}>
              {isDarkMode ? "Activado" : "Desactivado"}
            </Text>
          </View>
          <Switch
            value={isDarkMode}
            onValueChange={(value) => {
              const nextTheme = value ? "dark" : "light";
              // Actualización optimista: el tema cambia de inmediato y se
              // persiste en la cuenta en segundo plano.
              setColorScheme(nextTheme);
              saveConfig({ theme: nextTheme });
            }}
            trackColor={{ false: AppColors.softText, true: AppColors.green }}
            thumbColor={AppColors.white}
          />
        </View>
      </Card>

      <Card className="mb-6">
        <Text className={`mb-2 text-[17px] font-extrabold ${INK_TEXT}`}>
          Preferencias de cálculo
        </Text>

        <FormError message={configError} />

        {configLoading ? (
          <Text className={`py-3 text-center ${MUTED_TEXT}`}>
            Cargando configuración...
          </Text>
        ) : (
          SETTINGS_ROW_KEYS.map((key, index) =>
            renderEditableRow(key, index === 0),
          )
        )}
      </Card>

      <Card className="mb-6">
        <Text className={`mb-2 text-[17px] font-extrabold ${INK_TEXT}`}>
          Costos indirectos
        </Text>
        <Text className={`mb-3 text-sm ${MUTED_TEXT}`}>
          Arriendo, servicios y otros gastos mensuales que Cálculos reparte
          entre tu producción mensual.
        </Text>

        <FormError message={indirectCostsError} />

        <Button
          label="+ Agregar costo indirecto"
          onPress={openCreateIndirectCost}
          className="mb-2"
        />

        {indirectCostsLoading ? (
          <Text className={`py-3 text-center ${MUTED_TEXT}`}>
            Cargando costos indirectos...
          </Text>
        ) : indirectCosts.length === 0 ? (
          <Text className={`py-2 text-sm ${MUTED_TEXT}`}>
            Aún no has agregado ningún costo indirecto.
          </Text>
        ) : (
          indirectCosts.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() => openEditIndirectCost(item)}
              className={`flex-row items-center justify-between py-3 ${
                index === 0 ? "" : "border-t border-brand-input-border"
              }`}
            >
              <View className="flex-1">
                <Text className={`font-bold ${INK_TEXT}`}>{item.name}</Text>
                <Text className={`text-sm ${MUTED_TEXT}`}>
                  {item.costTypeName} · {currency.symbol}
                  {formatAmount(item.monthlyAmount, currency.code)}/mes
                </Text>
              </View>
              <Pressable
                onPress={() => setDeletingIndirectCost(item)}
                hitSlop={8}
                className="ml-2"
              >
                <Ionicons name="trash" size={16} color={theme.mutedInk} />
              </Pressable>
            </Pressable>
          ))
        )}
      </Card>

      <IndirectCostFormModal
        visible={indirectCostFormVisible}
        indirectCost={editingIndirectCost}
        onClose={() => setIndirectCostFormVisible(false)}
        onSaved={loadIndirectCosts}
      />

      <ConfirmDialog
        visible={Boolean(deletingIndirectCost)}
        title="Eliminar costo indirecto"
        message={`¿Seguro que deseas eliminar "${deletingIndirectCost?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={confirmDeleteIndirectCost}
        onCancel={() => setDeletingIndirectCost(null)}
      />

      <Card className="mb-6">
        <Text className={`mb-2 text-[17px] font-extrabold ${INK_TEXT}`}>
          Prestaciones legales
        </Text>
        <Text className={`mb-3 text-sm ${MUTED_TEXT}`}>
          Porcentajes que Cálculos suma sobre tu salario cuando activas
          "Incluir prestaciones legales".
        </Text>

        <FormError message={benefitsError} />

        <Button
          label="+ Agregar prestación"
          onPress={openCreateBenefit}
          className="mb-2"
        />

        {benefitsLoading ? (
          <Text className={`py-3 text-center ${MUTED_TEXT}`}>
            Cargando prestaciones...
          </Text>
        ) : benefits.length === 0 ? (
          <Text className={`py-2 text-sm ${MUTED_TEXT}`}>
            No tienes prestaciones configuradas.
          </Text>
        ) : (
          benefits.map((benefit, index) => (
            <Pressable
              key={benefit.id}
              onPress={() => openEditBenefit(benefit)}
              className={`flex-row items-center justify-between py-3 ${
                index === 0 ? "" : "border-t border-brand-input-border"
              }`}
            >
              <View className="flex-1">
                <Text className={`font-bold ${INK_TEXT}`}>{benefit.name}</Text>
                <Text className={`text-sm ${MUTED_TEXT}`}>
                  {benefit.benefitTypeName}
                </Text>
              </View>
              <Text className={`mr-2 ${MUTED_TEXT}`}>
                {benefit.percentage}%
              </Text>
              <Pressable
                onPress={() => setDeletingBenefit(benefit)}
                hitSlop={8}
              >
                <Ionicons name="trash" size={16} color={theme.mutedInk} />
              </Pressable>
            </Pressable>
          ))
        )}
      </Card>

      <BenefitFormModal
        visible={benefitFormVisible}
        benefit={editingBenefit}
        onClose={() => setBenefitFormVisible(false)}
        onSaved={loadBenefits}
      />

      <ConfirmDialog
        visible={Boolean(deletingBenefit)}
        title="Eliminar prestación"
        message={`¿Seguro que deseas eliminar "${deletingBenefit?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={confirmDeleteBenefit}
        onCancel={() => setDeletingBenefit(null)}
      />

      <EditFieldModal
        visible={editingRow !== null}
        title={`Editar ${activeRow?.rowLabel.toLowerCase() ?? ""}`}
        fields={activeRow?.fields ?? []}
        validate={activeRow?.validate}
        onSave={(values) => activeRow?.onSave(values)}
        onClose={() => setEditingRow(null)}
      />

      <EditFieldModal
        visible={changingPassword}
        title="Cambiar contraseña"
        fields={passwordFields}
        saveLabel="Actualizar"
        validate={validatePassword}
        onSave={savePassword}
        onClose={() => setChangingPassword(false)}
      />

      <ConfirmDialog
        visible={deleteWarningVisible}
        title="Eliminar cuenta"
        message="Se borrarán tu cuenta y toda tu información: materiales, empaques, diseños con sus fotos, configuración, cotizaciones e historial. Esta acción no se puede deshacer."
        confirmLabel="Continuar"
        destructive
        onConfirm={() => {
          setDeleteWarningVisible(false);
          setDeletePasswordVisible(true);
        }}
        onCancel={() => setDeleteWarningVisible(false)}
      />

      <EditFieldModal
        visible={deletePasswordVisible}
        title="Confirma con tu contraseña"
        fields={deleteAccountFields}
        saveLabel="Eliminar"
        validate={(v) => (v.password ? null : "Ingresa tu contraseña.")}
        onSave={confirmDeleteAccount}
        onClose={() => setDeletePasswordVisible(false)}
      />

      <ConfirmDialog
        visible={Boolean(deleteError)}
        title="No se pudo eliminar la cuenta"
        message={deleteError ?? ""}
        confirmLabel="Entendido"
        cancelLabel={null}
        onConfirm={() => setDeleteError(null)}
      />
    </TabScreen>
  );
}
