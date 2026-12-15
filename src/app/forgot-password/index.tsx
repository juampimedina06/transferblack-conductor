import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRootNavigationState, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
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
  forgotPasswordEmailSchema,
  ForgotPasswordEmailFormData,
} from '../../presentation/auth/schemas/forgot-password.schema';
import { useForgotPasswordStore } from '../../presentation/auth/store/useForgotPasswordStore';
import { useRateLimit } from '../../presentation/auth/hooks/useRateLimit';
import { Button } from '../../presentation/components/ui/Button';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { Input } from '../../presentation/components/ui/Input';
import { AmbientGlow } from '../../presentation/components/ui/AmbientGlow';
import { RateLimitBanner } from '../../presentation/components/ui/RateLimitBanner';

export default function ForgotPasswordRequestScreen(): React.JSX.Element {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavReady = Boolean(rootNavigationState?.key);
  const [isLoading, setIsLoading] = useState(false);
  const setEmail = useForgotPasswordStore((state) => state.setEmail);
  const {
    isRateLimited,
    secondsLeft,
    rateLimitMessage,
    handleRateLimitError,
  } = useRateLimit();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordEmailFormData>({
    resolver: zodResolver(forgotPasswordEmailSchema),
    defaultValues: {
      email: '',
    },
  });

  const safePush = (href: string): void => {
    if (!isNavReady) return;
    router.push(href as any);
  };

  const safeReplace = (href: string): void => {
    if (!isNavReady) return;
    router.replace(href as any);
  };

  const handleBack = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    safeReplace('/auth/login');
  };

  const onSubmit = async (data: ForgotPasswordEmailFormData): Promise<void> => {
    try {
      setIsLoading(true);
      setEmail(data.email);
      await authActions.forgotPassword(data.email);
      Alert.alert(
        'Código enviado',
        'Si el correo está registrado en TransferBlack, recibirás un código de 6 dígitos para restablecer tu contraseña.',
        [
          {
            text: 'Continuar',
            onPress: () => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              safePush('/forgot-password/verify');
            },
          },
        ]
      );
    } catch (error: unknown) {
      if (handleRateLimitError(error)) {
        return;
      }

      const status =
        error instanceof AuthError
          ? error.status
          : (error as { response?: { status?: number } })?.response?.status;

      if (status === undefined || status >= 500) {
        Alert.alert(
          'No pudimos enviar el código',
          'Verificá tu conexión a internet o intentá nuevamente en unos instantes.'
        );
        return;
      }

      // Por seguridad y anti-enumeración ante errores 4xx del servidor, avanzamos al paso 2
      Alert.alert(
        'Código enviado',
        'Si el correo está registrado en TransferBlack, recibirás un código de 6 dígitos para restablecer tu contraseña.',
        [
          {
            text: 'Continuar',
            onPress: () => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              safePush('/forgot-password/verify');
            },
          },
        ]
      );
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
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top navigation */}
          <View className="pt-2 pb-6">
            <CircleIconButton
              onPress={handleBack}
              accessibilityLabel="Volver al inicio de sesión"
            />
          </View>

          {/* Header */}
          {/* Image slot: cabecera / ilustración de recuperar contraseña (reemplazar con asset) */}
          <View className="items-center mt-2 mb-8">
            <View className="w-20 h-20 rounded-full bg-field border-2 border-gold items-center justify-center mb-8 shadow-lg shadow-black/40">
              <Ionicons name="lock-closed" size={36} color={THEME_COLORS.gold} />
            </View>
            <Text className="text-3xl font-display text-platinum text-center mb-3">
              ¿Olvidaste tu contraseña?
            </Text>
            <Text className="text-ash font-montserrat text-base text-center px-2 leading-6">
              Ingresá el correo asociado a tu cuenta de conductor y te enviaremos un código para restablecerla.
            </Text>
          </View>

          {/* Form */}
          <View className="mt-2">
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Correo electrónico"
                  placeholder="conductor@transferblack.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.email?.message}
                />
              )}
            />

            <View className="mt-4">
              {isRateLimited ? (
                <RateLimitBanner message={rateLimitMessage} secondsLeft={secondsLeft} />
              ) : null}
              <Button
                label={isRateLimited ? `Esperá ${secondsLeft}s` : 'Enviar código'}
                onPress={() => {
                  void handleSubmit(onSubmit)();
                }}
                isLoading={isLoading}
                disabled={isLoading || isRateLimited}
              />
            </View>
          </View>

          {/* Footer security info */}
          <View className="mt-auto pt-12 pb-4 flex-row items-center justify-center">
            <Text className="text-ash font-montserrat-medium text-xs tracking-widest uppercase">
              TRANSFER BLACK · SEGURIDAD Y PRIVACIDAD
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
