import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME_COLORS } from '../../core/constants/theme';
import { ParsedArgentineDni } from '../../core/onboarding/utils/parseArgentineDniPdf417';
import { profileSchema, ProfileFormData } from '../../presentation/onboarding/schemas/onboarding.schema';
import { useOnboardingStore } from '../../presentation/onboarding/store/useOnboardingStore';
import { useOnboardingMutations } from '../../presentation/onboarding/hooks/useOnboardingMutations';
import { DniBarcodeScannerModal } from '../../presentation/onboarding/components/DniBarcodeScannerModal';
import { showBannerNotification } from '../../presentation/notifications/store/useBannerNotificationStore';
import { AmbientGlow } from '../../presentation/components/ui/AmbientGlow';
import { Input } from '../../presentation/components/ui/Input';
import { Button } from '../../presentation/components/ui/Button';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { MineralSurface } from '../../presentation/components/ui/MineralSurface';
import { Select } from '../../presentation/components/ui/Select';
import { DatePickerInput } from '../../presentation/components/ui/DatePickerInput';
import { PhoneInput } from '../../presentation/components/ui/PhoneInput';

import { useAuthStore } from '../../presentation/auth/store/useAuthStore';

const GENDER_OPTIONS = [
  { label: 'Masculino', value: 'MASCULINO' },
  { label: 'Femenino', value: 'FEMENINO' },
  { label: 'Otro / Prefiero no decir', value: 'OTRO' },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { profileData, isHydrated, setProfileData, setCurrentStep, setDocumentState } =
    useOnboardingStore();
  const { updateProfile } = useOnboardingMutations();

  const handleExitToLogin = () => {
    Alert.alert(
      'Volver al inicio de sesión',
      '¿Querés salir del registro para iniciar sesión con otra cuenta? Tu progreso queda guardado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Salir',
          style: 'destructive',
          onPress: () => {
            void logout().finally(() => {
              router.replace('/auth/login' as any);
            });
          },
        },
      ]
    );
  };

  // Chaining input refs
  const lastNameRef = React.useRef<any>(null);
  const phoneRef = React.useRef<any>(null);
  const addressRef = React.useRef<any>(null);

  const [isDniScannerOpen, setIsDniScannerOpen] = useState(false);
  const [isLocatingAddress, setIsLocatingAddress] = useState(false);

  const { control, handleSubmit, reset, setValue, formState: { errors, isDirty } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    defaultValues: profileData || {
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      phone_number: user?.phone_number || '',
      birth_date: user?.birth_date || '',
      gender: (user?.gender as any) || 'MASCULINO',
      document_type: (user?.document_type as any) || 'DNI',
      document_number: user?.document_number || '',
      address_text: user?.address_text || '',
    },
  });

  const handleDniScanned = useCallback(
    (dni: ParsedArgentineDni) => {
      setValue('first_name', dni.firstName, { shouldValidate: true, shouldDirty: true });
      setValue('last_name', dni.lastName, { shouldValidate: true, shouldDirty: true });
      setValue('document_type', 'DNI', { shouldValidate: true, shouldDirty: true });
      setValue('document_number', dni.documentNumber, { shouldValidate: true, shouldDirty: true });
      setValue('birth_date', dni.birthDate, { shouldValidate: true, shouldDirty: true });
      setValue('gender', dni.gender, { shouldValidate: true, shouldDirty: true });

      // Pre-completar también el número y la fecha de emisión en los documentos del Paso 3
      const currentDocs = useOnboardingStore.getState().documents;
      if (!currentDocs.dni?.metadata?.documentNumber || (!currentDocs.dni?.metadata?.issuedAt && dni.issuedAt)) {
        setDocumentState('dni', {
          metadata: {
            documentNumber: currentDocs.dni?.metadata?.documentNumber || dni.documentNumber,
            issuedAt: currentDocs.dni?.metadata?.issuedAt || dni.issuedAt || null,
            expiresAt: currentDocs.dni?.metadata?.expiresAt || null,
          },
        });
      }
      if (!currentDocs.license_d1?.metadata?.documentNumber) {
        setDocumentState('license_d1', {
          metadata: {
            documentNumber: dni.documentNumber,
            issuedAt: currentDocs.license_d1?.metadata?.issuedAt || null,
            expiresAt: currentDocs.license_d1?.metadata?.expiresAt || null,
          },
        });
      }

      showBannerNotification({
        type: 'success',
        title: 'DNI escaneado correctamente',
        message: 'Autocompletamos tus datos. Revisalos y completá tu teléfono y domicilio.',
        durationMs: 4500,
      });
    },
    [setValue, setDocumentState]
  );

  const handleUseCurrentLocation = useCallback(async () => {
    if (isLocatingAddress) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      setIsLocatingAddress(true);
      const { status: existingStatus, canAskAgain } =
        await Location.getForegroundPermissionsAsync();

      let granted = existingStatus === 'granted';
      if (!granted) {
        if (!canAskAgain) {
          Alert.alert(
            'Permiso de ubicación requerido',
            'Para completar tu domicilio automáticamente, habilitá el acceso a ubicación en los Ajustes del sistema.',
            [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Abrir Ajustes', onPress: () => void Linking.openSettings() },
            ]
          );
          return;
        }
        const permission = await Location.requestForegroundPermissionsAsync();
        granted = permission.granted;
      }

      if (!granted) {
        showBannerNotification({
          type: 'warning',
          title: 'Ubicación no autorizada',
          message: 'Podés escribir tu domicilio manualmente o habilitar el permiso en Ajustes.',
        });
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const placemarks = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      const place = placemarks[0];
      if (!place) {
        showBannerNotification({
          type: 'warning',
          title: 'No pudimos detectar la calle',
          message: 'Ingresá tu domicilio manualmente para continuar.',
        });
        return;
      }

      const streetLine = [place.street, place.streetNumber].filter(Boolean).join(' ').trim();
      const city = place.city || place.subregion || place.region || '';
      const formattedAddress = [streetLine || place.name, city].filter(Boolean).join(', ').trim();

      if (!formattedAddress) {
        showBannerNotification({
          type: 'warning',
          title: 'Dirección incompleta',
          message: 'Ingresá tu calle, número y ciudad manualmente.',
        });
        return;
      }

      setValue('address_text', formattedAddress, {
        shouldValidate: true,
        shouldDirty: true,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showBannerNotification({
        type: 'success',
        title: 'Domicilio detectado',
        message: 'Verificá que la calle y altura sean correctas (podés editarlo).',
      });
    } catch {
      showBannerNotification({
        type: 'error',
        title: 'No se pudo obtener tu ubicación',
        message: 'Revisá que el GPS esté activado o escribí tu domicilio manualmente.',
      });
    } finally {
      setIsLocatingAddress(false);
    }
  }, [isLocatingAddress, setValue]);

  React.useEffect(() => {
    if (isHydrated && profileData && !isDirty) {
      reset(profileData);
    }
  }, [isHydrated, profileData, isDirty, reset]);

  const onSubmit = (data: ProfileFormData) => {
    if (updateProfile.isPending) return;
    const cleanDocNumber = data.document_number?.replace(/\D/g, '') || '';
    const cleanData: ProfileFormData = {
      ...data,
      phone_number: data.phone_number.trim(),
      ...(cleanDocNumber.length >= 7 && cleanDocNumber.length <= 11
        ? { document_type: data.document_type || 'DNI', document_number: cleanDocNumber }
        : { document_type: undefined, document_number: undefined }),
    };

    updateProfile.mutate(cleanData, {
      onSuccess: () => {
        setProfileData(cleanData);
        setCurrentStep(2);
        router.push('/onboarding/vehicle' as any);
      },
      onError: (err: any) => {
        const apiError = err?.response?.data?.error;
        let errorMessage = 'Hubo un error al guardar tus datos. Intentá nuevamente.';
        if (apiError?.details && Array.isArray(apiError.details)) {
          errorMessage = apiError.details.map((d: any) => d.message).join('\n');
        } else if (apiError?.message) {
          errorMessage = apiError.message;
        }
        Alert.alert('Datos no válidos', errorMessage);
        console.error('Error al actualizar perfil:', apiError || err);
      },
    });
  };

  const currentYear = new Date().getFullYear();

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-obsidian relative overflow-hidden">
      <AmbientGlow position="top" height={320} opacity={0.1} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{
            paddingTop: 12,
            paddingBottom: 28,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Row: Back + Step indicator */}
          <View className="flex-row items-center justify-between mb-5">
            <CircleIconButton
              onPress={handleExitToLogin}
              accessibilityLabel="Volver al inicio de sesión"
            />
            <Text className="text-ash font-montserrat-semibold text-xs tracking-widest uppercase">
              PASO 1 DE 3
            </Text>
          </View>

          {/* Progress Stepper */}
          <View className="mb-7">
            <View className="flex-row gap-2 h-1 w-full mb-2.5">
              <View className="flex-1 bg-gold rounded-full" />
              <View className="flex-1 bg-charcoal rounded-full" />
              <View className="flex-1 bg-charcoal rounded-full" />
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-gold font-montserrat-semibold text-xs">
                Datos personales
              </Text>
              <Text className="text-ash font-montserrat text-xs">
                Vehículo · Unidad
              </Text>
            </View>
          </View>

          {/* Header Title */}
          <View className="mb-5">
            <Text className="text-3xl font-display text-platinum mb-2.5">
              Perfil del conductor
            </Text>
            <Text className="text-ash font-montserrat text-base leading-6">
              Completá tus datos personales para avanzar con la certificación exclusiva de Transfer Black.
            </Text>
          </View>

          {/* Fast autofill via Argentine DNI PDF417 barcode */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setIsDniScannerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Escanear DNI para autocompletar datos personales"
            className="mb-6"
          >
            <MineralSurface
              tone="surface"
              accent="gold"
              className="flex-row items-center rounded-2xl px-4 py-3.5"
            >
              <View className="w-11 h-11 rounded-xl bg-field border border-gold/40 items-center justify-center mr-3.5">
                <Ionicons name="barcode-outline" size={24} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-platinum font-montserrat-bold text-sm">
                  Escanear DNI para autocompletar
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
                  Completa nombre, apellido, DNI y fecha de nacimiento en 1 segundo.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={THEME_COLORS.gold} />
            </MineralSurface>
          </TouchableOpacity>

          {/* Form Fields */}
          <Controller
            control={control}
            name="first_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Nombre"
                placeholder="Ej: Juan Pablo"
                autoCapitalize="words"
                autoComplete="given-name"
                textContentType="givenName"
                returnKeyType="next"
                onSubmitEditing={() => lastNameRef.current?.focus()}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                error={errors.first_name?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="last_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                ref={lastNameRef}
                label="Apellido"
                placeholder="Ej: Pérez"
                autoCapitalize="words"
                autoComplete="family-name"
                textContentType="familyName"
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                error={errors.last_name?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="phone_number"
            render={({ field: { onChange, onBlur, value } }) => (
              <PhoneInput
                ref={phoneRef}
                label="Número de teléfono"
                value={value}
                onChangePhone={onChange}
                onBlur={onBlur}
                returnKeyType="next"
                error={errors.phone_number?.message}
              />
            )}
          />

          {/* Date Picker Input for Birth Date */}
          <Controller
            control={control}
            name="birth_date"
            render={({ field: { onChange, value } }) => (
              <DatePickerInput
                label="Fecha de nacimiento"
                placeholder="Seleccionar fecha"
                value={value}
                onChangeDate={onChange}
                maxYear={currentYear - 18}
                minYear={1950}
                error={errors.birth_date?.message}
              />
            )}
          />

          {/* Select for Gender */}
          <Controller
            control={control}
            name="gender"
            render={({ field: { onChange, value } }) => (
              <Select
                label="Género"
                placeholder="Seleccionar género"
                options={GENDER_OPTIONS}
                value={value}
                onSelect={onChange}
                error={errors.gender?.message}
              />
            )}
          />
          <View className="flex-row items-start bg-field/70 border border-charcoal rounded-2xl px-3.5 py-2.5 -mt-2 mb-4">
            <Ionicons
              name="shield-checkmark-outline"
              size={15}
              color={THEME_COLORS.gold}
              style={{ marginTop: 1, marginRight: 8 }}
            />
            <Text className="text-ash font-montserrat text-xs leading-4 flex-1">
              Un administrador validará tu género con tu documentación. Este dato se usa para
              asignar los viajes de pasajeras que solicitan chofer mujer.
            </Text>
          </View>

          <Controller
            control={control}
            name="address_text"
            render={({ field: { onChange, onBlur, value } }) => (
              <View>
                <Input
                  ref={addressRef}
                  label="Domicilio actual"
                  placeholder="Calle, número, ciudad"
                  autoCapitalize="words"
                  autoComplete="street-address"
                  textContentType="fullStreetAddress"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleSubmit(onSubmit)();
                  }}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.address_text?.message}
                />
                <TouchableOpacity
                  onPress={() => void handleUseCurrentLocation()}
                  disabled={isLocatingAddress}
                  activeOpacity={0.75}
                  className="flex-row items-center self-start -mt-2 mb-4 py-1.5 px-1"
                  accessibilityRole="button"
                  accessibilityLabel="Usar mi ubicación actual para completar el domicilio"
                >
                  {isLocatingAddress ? (
                    <ActivityIndicator size="small" color={THEME_COLORS.gold} />
                  ) : (
                    <Ionicons name="locate-outline" size={16} color={THEME_COLORS.gold} />
                  )}
                  <Text className="text-gold font-montserrat-semibold text-xs ml-1.5">
                    {isLocatingAddress
                      ? 'Detectando tu dirección...'
                      : 'Usar mi ubicación actual'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          />
        </ScrollView>

        {/* Sticky Action Footer */}
        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <Button
            label="Continuar"
            variant="primary"
            isLoading={updateProfile.isPending}
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
          />
        </View>

        <DniBarcodeScannerModal
          visible={isDniScannerOpen}
          onClose={() => setIsDniScannerOpen(false)}
          onScanned={handleDniScanned}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}


