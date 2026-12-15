import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRootNavigationState, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authActions } from '../../core/auth/action/auth.actions';
import { AuthError } from '../../core/auth/interface/auth.interface';
import { THEME_COLORS } from '../../core/constants/theme';
import {
  resetPasswordFormSchema,
  ResetPasswordFormData,
} from '../../presentation/auth/schemas/forgot-password.schema';
import { useForgotPasswordStore } from '../../presentation/auth/store/useForgotPasswordStore';
import { Button } from '../../presentation/components/ui/Button';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { Input } from '../../presentation/components/ui/Input';
import { AmbientGlow } from '../../presentation/components/ui/AmbientGlow';

interface RequirementItemProps {
  label: string;
  isMet: boolean;
}

const RequirementItem = ({ label, isMet }: RequirementItemProps): React.JSX.Element => (
  <View className="flex-row items-center mb-2">
    <Ionicons
      name={isMet ? 'checkmark-circle' : 'ellipse-outline'}
      size={16}
      color={isMet ? THEME_COLORS.success : THEME_COLORS.ash}
      style={{ marginRight: 8 }}
    />
    <Text
      className={`font-montserrat text-xs ${
        isMet ? 'text-platinum font-montserrat-medium' : 'text-ash'
      }`}
    >
      {label}
    </Text>
  </View>
);

export default function ForgotPasswordResetScreen(): React.JSX.Element {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavReady = Boolean(rootNavigationState?.key);
  const [isLoading, setIsLoading] = useState(false);
  const isCompletedRef = useRef(false);

  const resetToken = useForgotPasswordStore((state) => state.resetToken);
  const clearStore = useForgotPasswordStore((state) => state.clear);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordFormSchema),
    mode: 'onChange',
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = useWatch({ control, name: 'password' }) || '';
  const confirmPasswordValue = useWatch({ control, name: 'confirmPassword' }) || '';

  // Real-time requirement calculations
  const hasMinLength = passwordValue.length >= 8;
  const hasUpperCase = /[A-Z]/.test(passwordValue);
  const hasLowerCase = /[a-z]/.test(passwordValue);
  const hasNumber = /[0-9]/.test(passwordValue);
  const passwordsMatch =
    confirmPasswordValue.length > 0 && passwordValue === confirmPasswordValue;

  const isFormValid =
    hasMinLength &&
    hasUpperCase &&
    hasLowerCase &&
    hasNumber &&
    passwordsMatch;

  // Guard: si no hay resetToken en memoria, volver al inicio del flujo
  useEffect(() => {
    if (!isNavReady || isCompletedRef.current) return;
    if (!resetToken) {
      router.replace('/forgot-password' as any);
    }
  }, [isNavReady, resetToken, router]);

  const handleBack = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!isNavReady) return;
    router.replace('/forgot-password' as any);
  };

  const onSubmit = async (data: ResetPasswordFormData): Promise<void> => {
    if (!resetToken) {
      Alert.alert(
        'Sesión inválida',
        'No se encontró una sesión activa de restablecimiento. Por favor, volvé a solicitar el código.',
        [{ text: 'Aceptar', onPress: () => isNavReady && router.replace('/forgot-password' as any) }]
      );
      return;
    }

    try {
      setIsLoading(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await authActions.resetPassword(resetToken, data.password);

      isCompletedRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      Alert.alert(
        'Contraseña restablecida',
        'Tu contraseña se actualizó correctamente. Ya podés iniciar sesión con tus nuevas credenciales.',
        [
          {
            text: 'Iniciar sesión',
            onPress: () => {
              clearStore();
              if (isNavReady) {
                router.replace('/auth/login' as any);
              }
            },
          },
        ],
        { cancelable: false }
      );
    } catch (error: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (error instanceof AuthError) {
        if (error.code === 'RESET_TOKEN_INVALID' || error.status === 400) {
          Alert.alert(
            'Sesión expirada',
            'El tiempo para restablecer la contraseña expiró o el enlace es inválido. Por favor, solicitá un nuevo código.',
            [
              {
                text: 'Solicitar nuevo código',
                onPress: () => {
                  clearStore();
                  if (isNavReady) {
                    router.replace('/forgot-password' as any);
                  }
                },
              },
            ]
          );
        } else {
          Alert.alert('Error', error.message || 'No se pudo restablecer la contraseña');
        }
      } else if (error instanceof Error) {
        Alert.alert('Error', error.message);
      } else {
        Alert.alert('Error', 'Ocurrió un error inesperado al restablecer la contraseña');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-obsidian relative overflow-hidden">
      {/* Ambient background glow */}
      <AmbientGlow position="top-left" height={360} opacity={0.12} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top navigation */}
          <View className="pt-2 pb-6">
            <CircleIconButton
              onPress={handleBack}
              accessibilityLabel="Volver al inicio"
            />
          </View>

          {/* Header */}
          {/* Image slot: ilustración de nueva contraseña (reemplazar con asset) */}
          <View className="items-center mt-2 mb-8">
            <View className="w-20 h-20 rounded-full bg-field border-2 border-gold items-center justify-center mb-6 shadow-lg shadow-black/40">
              <Ionicons name="lock-open" size={36} color={THEME_COLORS.gold} />
            </View>
            <Text className="text-3xl font-display text-platinum text-center mb-3">
              Nueva contraseña
            </Text>
            <Text className="text-ash font-montserrat text-base text-center px-2 leading-6">
              Ingresá una contraseña segura que cumpla con los requisitos mínimos de seguridad.
            </Text>
          </View>

          {/* Inputs */}
          <View className="mt-1">
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Nueva contraseña"
                  placeholder="••••••••"
                  isPassword
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.password?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Confirmar nueva contraseña"
                  placeholder="••••••••"
                  isPassword
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.confirmPassword?.message}
                />
              )}
            />

            {/* Real-time requirements checklist */}
            <View className="bg-surface p-5 rounded-3xl border border-charcoal mb-6">
              <Text className="text-ash font-montserrat-semibold text-xs mb-3 uppercase tracking-widest">
                REQUISITOS DE LA CONTRASEÑA
              </Text>
              <RequirementItem label="Mínimo 8 caracteres" isMet={hasMinLength} />
              <RequirementItem label="Al menos una letra mayúscula" isMet={hasUpperCase} />
              <RequirementItem label="Al menos una letra minúscula" isMet={hasLowerCase} />
              <RequirementItem label="Al menos un número" isMet={hasNumber} />
              <RequirementItem label="Las contraseñas coinciden" isMet={passwordsMatch} />
            </View>

            {/* Submit button */}
            <View className="mt-2">
              <Button
                label="Restablecer contraseña"
                onPress={() => {
                  void handleSubmit(onSubmit)();
                }}
                isLoading={isLoading}
                disabled={!isFormValid || isLoading}
              />
            </View>
          </View>

          {/* Bottom Security Badge */}
          <View className="mt-auto pt-10 pb-4 flex-row items-center justify-center">
            <Text className="text-ash font-montserrat-medium text-xs tracking-widest uppercase">
              PROTECCIÓN AVANZADA DE CUENTA
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
