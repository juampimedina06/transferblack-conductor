import React, { useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRootNavigationState, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { THEME_COLORS } from '../../../core/constants/theme';
import { useWalletStore } from '../../../presentation/wallet/store/useWalletStore';
import {
  PayoutMethodFormData,
  payoutMethodSchema,
} from '../../../presentation/wallet/schemas/payout-method.schema';
import { Input } from '../../../presentation/components/ui/Input';
import { Button } from '../../../presentation/components/ui/Button';
import { CircleIconButton } from '../../../presentation/components/ui/CircleIconButton';
import { MineralSurface } from '../../../presentation/components/ui/MineralSurface';
import * as Haptics from 'expo-haptics';
import { SkeletonBox } from '../../../presentation/components/ui/SkeletonBox';

export default function PayoutMethodScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavigationReady = Boolean(rootNavigationState?.key);

  const safeBack = useCallback((): void => {
    if (!isNavigationReady) return;
    try {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(home)/wallet' as Href);
      }
    } catch {
      // Evitar crash de Expo Router SDK 58 si el router aún inicializa
    }
  }, [isNavigationReady, router]);

  const {
    payoutMethod,
    isLoadingPayoutMethod,
    isSavingPayoutMethod,
    payoutMethodError,
    fetchPayoutMethod,
    savePayoutMethod,
  } = useWalletStore();

  const cbuRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const aliasRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const holderNameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const holderDocRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PayoutMethodFormData>({
    resolver: zodResolver(payoutMethodSchema),
    mode: 'onTouched',
    defaultValues: {
      account_type: 'CVU',
      cbu_cvu: '',
      alias: '',
      account_holder_name: '',
      account_holder_document: '',
    },
  });

  const loadMethod = useCallback(async () => {
    const data = await fetchPayoutMethod();
    if (data) {
      reset({
        account_type: data.account_type,
        cbu_cvu: data.cbu_cvu ?? '',
        alias: data.alias ?? '',
        account_holder_name: data.account_holder_name,
        account_holder_document: data.account_holder_document,
      });
    }
  }, [fetchPayoutMethod, reset]);

  useEffect(() => {
    void loadMethod();
  }, [loadMethod]);

  const onSubmit = async (formData: PayoutMethodFormData) => {
    if (isSavingPayoutMethod) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const trimmedCbu = formData.cbu_cvu.trim();
      const trimmedAlias = formData.alias.trim();
      await savePayoutMethod({
        account_type: formData.account_type,
        ...(trimmedCbu ? { cbu_cvu: trimmedCbu } : {}),
        ...(trimmedAlias ? { alias: trimmedAlias } : {}),
        account_holder_name: formData.account_holder_name.trim(),
        account_holder_document: formData.account_holder_document.trim(),
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Cuenta guardada',
        'Tu medio de cobro se ha registrado correctamente.',
        [
          {
            text: 'Aceptar',
            onPress: safeBack,
          },
        ]
      );
    } catch (err: unknown) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = err instanceof Error ? err.message : 'No se pudo guardar el medio de cobro';
      Alert.alert('Error', msg);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-obsidian" edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {/* Header */}
      <View className="px-5 py-3 flex-row items-center">
        <CircleIconButton
          icon="arrow-back"
          accessibilityLabel="Volver a la bóveda"
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            safeBack();
          }}
        />
        <Text className="text-platinum font-display text-2xl ml-4">
          Cuenta de cobro
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isLoadingPayoutMethod && !payoutMethod ? (
            <View className="gap-4">
              <SkeletonBox className="h-24 w-full rounded-3xl" />
              <View className="flex-row gap-3">
                <SkeletonBox className="flex-1 h-12 rounded-full" />
                <SkeletonBox className="flex-1 h-12 rounded-full" />
              </View>
              <SkeletonBox className="h-14 w-full rounded-2xl" />
              <SkeletonBox className="h-14 w-full rounded-2xl" />
              <SkeletonBox className="h-14 w-full rounded-2xl" />
              <SkeletonBox className="h-14 w-full rounded-2xl" />
              <SkeletonBox className="h-14 w-full rounded-full mt-2" />
            </View>
          ) : (
            <>
              {/* Error Banner when loading payout method fails */}
              {payoutMethodError && !isLoadingPayoutMethod && (
                <MineralSurface
                  tone="garnet"
                  accent="rhodium"
                  className="rounded-3xl p-4 mb-5 border-danger/35"
                >
                  <View className="flex-row items-center mb-2">
                    <Ionicons name="alert-circle" size={20} color={THEME_COLORS.danger} />
                    <Text className="text-danger font-montserrat-bold text-sm ml-2">
                      No se pudo cargar tu medio de cobro
                    </Text>
                  </View>
                  <Text className="text-platinum/85 font-montserrat text-xs mb-3 leading-5">
                    {payoutMethodError}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar carga de medio de cobro"
                    onPress={() => {
                      void loadMethod();
                    }}
                    className="self-start px-4 py-2 rounded-full bg-danger/15 border border-danger/40"
                  >
                    <Text className="text-danger font-montserrat-semibold text-xs">
                      Reintentar
                    </Text>
                  </TouchableOpacity>
                </MineralSurface>
              )}

              {/* Info Banner */}
              <MineralSurface
                tone="surface"
                accent="rhodium"
                className="rounded-3xl p-4 mb-5 flex-row items-start"
              >
                <View className="w-10 h-10 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3">
                  <Ionicons name="shield-checkmark-outline" size={20} color={THEME_COLORS.gold} />
                </View>
                <View className="flex-1">
                  <Text className="text-platinum font-montserrat-bold text-sm mb-1">
                    Cuenta para recibir transferencias
                  </Text>
                  <Text className="text-ash font-montserrat text-xs leading-5">
                    Cargá tu CBU/CVU o tu Alias (al menos uno es obligatorio) de una cuenta bancaria o virtual activa a tu nombre.
                  </Text>
                </View>
              </MineralSurface>

              {/* Selector CBU / CVU */}
              <View className="mb-5">
                <Text className="mb-2.5 text-[11px] font-montserrat-semibold uppercase tracking-[1.2px] text-ash px-1">
                  Tipo de cuenta
                </Text>
                <Controller
                  control={control}
                  name="account_type"
                  render={({ field: { value, onChange } }) => (
                    <View className="flex-row gap-3">
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          onChange('CVU');
                        }}
                        className={`flex-1 h-12 rounded-full border items-center justify-center ${
                          value === 'CVU'
                            ? 'bg-warning-surface border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                        accessibilityRole="button"
                        accessibilityLabel="Seleccionar CVU billetera virtual"
                      >
                        <Text
                          className={`font-montserrat-bold text-sm ${
                            value === 'CVU' ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          CVU (Virtual)
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          onChange('CBU');
                        }}
                        className={`flex-1 h-12 rounded-full border items-center justify-center ${
                          value === 'CBU'
                            ? 'bg-warning-surface border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                        accessibilityRole="button"
                        accessibilityLabel="Seleccionar CBU cuenta bancaria"
                      >
                        <Text
                          className={`font-montserrat-bold text-sm ${
                            value === 'CBU' ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          CBU (Bancaria)
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                />
                {errors.account_type && (
                  <Text className="mt-1.5 text-xs text-danger font-montserrat">
                    {errors.account_type.message}
                  </Text>
                )}
              </View>

              {/* CBU / CVU Input */}
              <Controller
                control={control}
                name="cbu_cvu"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    ref={cbuRef}
                    label="CBU o CVU (22 dígitos · opcional con Alias)"
                    placeholder="0000003100010000000001"
                    keyboardType="numeric"
                    maxLength={22}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.cbu_cvu?.message}
                    returnKeyType="next"
                    onSubmitEditing={() => aliasRef.current?.focus()}
                  />
                )}
              />

              {/* Alias Input */}
              <Controller
                control={control}
                name="alias"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    ref={aliasRef}
                    label="Alias de la Cuenta (opcional con CBU/CVU)"
                    placeholder="ej. juan.perez.mp"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={50}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.alias?.message}
                    returnKeyType="next"
                    onSubmitEditing={() => holderNameRef.current?.focus()}
                  />
                )}
              />

              {/* Titular Input */}
              <Controller
                control={control}
                name="account_holder_name"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    ref={holderNameRef}
                    label="Nombre y Apellido del Titular"
                    placeholder="ej. Juan Pérez"
                    autoCapitalize="words"
                    maxLength={150}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.account_holder_name?.message}
                    returnKeyType="next"
                    onSubmitEditing={() => holderDocRef.current?.focus()}
                  />
                )}
              />

              {/* CUIT / DNI Input */}
              <Controller
                control={control}
                name="account_holder_document"
                render={({ field: { value, onChange, onBlur } }) => (
                  <Input
                    ref={holderDocRef}
                    label="CUIT o DNI del Titular"
                    placeholder="ej. 20-12345678-9 o 38123456"
                    keyboardType="default"
                    maxLength={30}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.account_holder_document?.message}
                    returnKeyType="done"
                    onSubmitEditing={() => {
                      void handleSubmit(onSubmit)();
                    }}
                  />
                )}
              />

              {/* Botón de Guardar */}
              <View className="mt-4">
                <Button
                  label={payoutMethod ? 'Actualizar Cuenta' : 'Guardar Cuenta'}
                  onPress={() => {
                    void handleSubmit(onSubmit)();
                  }}
                  isLoading={isSavingPayoutMethod}
                  disabled={isSavingPayoutMethod}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
