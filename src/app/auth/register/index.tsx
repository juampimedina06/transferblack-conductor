import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as z from 'zod';
import { authActions } from '../../../core/auth/action/auth.actions';
import { AmbientGlow } from '../../../presentation/components/ui/AmbientGlow';
import { Button } from '../../../presentation/components/ui/Button';
import { Input } from '../../../presentation/components/ui/Input';
import { PhoneInput } from '../../../presentation/components/ui/PhoneInput';
import { useAuthStore } from '../../../presentation/auth/store/useAuthStore';
import { authStorage } from '../../../presentation/auth/store/authStorage';
import { useRateLimit } from '../../../presentation/auth/hooks/useRateLimit';
import { RateLimitBanner } from '../../../presentation/components/ui/RateLimitBanner';
import {
  DRIVER_PRIVACY_URL,
  DRIVER_TERMS_URL,
  openLegalUrl,
} from '../../../core/legal/constants/legalUrls.constants';

const registerSchema = z.object({
  first_name: z.string().trim().min(2, 'El nombre es muy corto'),
  last_name: z.string().trim().min(2, 'El apellido es muy corto'),
  phone_e164: z.string().regex(/^\+[1-9]\d{7,14}$/, 'Debe ser un formato internacional (ej: +5493511234567)'),
  email: z.string().trim().toLowerCase().email('El email no tiene un formato válido').max(320, 'El email es demasiado largo'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128, 'La contraseña no puede superar los 128 caracteres').regex(/[a-z]/, 'La contraseña debe incluir una minúscula').regex(/[A-Z]/, 'La contraseña debe incluir una mayúscula').regex(/[0-9]/, 'La contraseña debe incluir un número'),
});

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterScreen(): React.JSX.Element {
  const [isLoading, setIsLoading] = useState(false);
  const setSession = useAuthStore((state) => state.setSession);
  const updateUser = useAuthStore((state) => state.updateUser);
  const logout = useAuthStore((state) => state.logout);
  const {
    isRateLimited,
    secondsLeft,
    rateLimitMessage,
    handleRateLimitError,
  } = useRateLimit();

  const handleBackToLogin = async (): Promise<void> => {
    if (useAuthStore.getState().isAuthenticated) {
      await logout();
    }
    router.replace('/auth/login' as any);
  };

  const { control, handleSubmit, formState: { errors } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      phone_e164: '',
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: RegisterFormData): Promise<void> => {
    try {
      setIsLoading(true);

      const { isAuthenticated, user } = useAuthStore.getState();
      const existingToken = await authStorage.getAccessToken();
      const alreadyRegisteredSameEmail =
        isAuthenticated &&
        !!existingToken &&
        user?.email?.toLowerCase() === data.email.trim().toLowerCase();

      if (!alreadyRegisteredSameEmail) {
        // 1. Register with email and password
        const session = await authActions.register(data.email, data.password);

        // 2. Save session (sets the token in secure storage, required for the next call)
        await setSession(session);
      }

      // 3. Update profile with the additional data
      const updatedProfile = await authActions.updateProfile({
        first_name: data.first_name,
        last_name: data.last_name,
        phone_number: data.phone_e164,
      });
      updateUser(updatedProfile);

      router.replace('/auth/verify-email' as any);
    } catch (error: unknown) {
      if (handleRateLimitError(error)) {
        return;
      }
      const message = error instanceof Error ? error.message : 'Ocurrió un error al registrarse';
      Alert.alert('Error', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-obsidian">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-obsidian relative overflow-hidden">
        {/* Champagne Ambient Glow Flare */}
        <AmbientGlow position="top" height={380} opacity={0.25} />

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 140 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Back Button */}
          <View className="flex-row items-center mb-4">
            <TouchableOpacity
              onPress={() => {
                void handleBackToLogin();
              }}
              accessibilityRole="button"
              accessibilityLabel="Volver al inicio de sesión"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              className="w-11 h-11 items-center justify-center rounded-2xl bg-white/5 border border-white/10 active:scale-95"
            >
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View className="items-center mb-6">
          <Image
            source={require('../../../../assets/images/transferblack/logo_transferblack_sinfodo.png')}
            style={{ width: 180, height: 50 }}
            contentFit="contain"
          />
        </View>

        <View className="mb-8">
          <Text className="text-3xl font-montserrat-bold text-platinum mb-2">Unite a Transfer Black</Text>
          <Text className="text-ash font-montserrat text-base">Completá tus datos para empezar a formar parte de nuestra flota premium.</Text>
        </View>

        <Controller
          control={control}
          name="first_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Nombre"
              placeholder="Juan"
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
              label="Apellido"
              placeholder="Medina"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              error={errors.last_name?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="phone_e164"
          render={({ field: { onChange, onBlur, value } }) => (
            <PhoneInput
              label="Teléfono"
              value={value}
              onChangePhone={onChange}
              onBlur={onBlur}
              error={errors.phone_e164?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Correo Electrónico"
              placeholder="conductor@transferblack.com"
              keyboardType="email-address"
              autoCapitalize="none"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Contraseña"
              placeholder="••••••••"
              secureTextEntry
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              error={errors.password?.message}
            />
          )}
        />

        <View className="mt-8">
          {isRateLimited ? (
            <RateLimitBanner message={rateLimitMessage} secondsLeft={secondsLeft} />
          ) : null}
          <Button
            label={isRateLimited ? `Esperá ${secondsLeft}s` : 'Crear mi cuenta'}
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
            isLoading={isLoading}
            disabled={isLoading || isRateLimited}
          />
          <Text className="text-ash font-montserrat text-xs text-center leading-5 mt-4 px-2">
            Al crear tu cuenta aceptás nuestros{' '}
            <Text
              accessibilityRole="link"
              onPress={() => {
                void openLegalUrl(DRIVER_TERMS_URL);
              }}
              className="text-gold font-montserrat-semibold underline"
            >
              Términos y Condiciones
            </Text>{' '}
            y nuestra{' '}
            <Text
              accessibilityRole="link"
              onPress={() => {
                void openLegalUrl(DRIVER_PRIVACY_URL);
              }}
              className="text-gold font-montserrat-semibold underline"
            >
              Política de Privacidad
            </Text>
            .
          </Text>
        </View>

        <View className="mt-8 flex-row justify-center items-center">
          <Text className="text-ash font-montserrat text-base">¿Ya sos parte del equipo? </Text>
          <TouchableOpacity
            onPress={() => {
              void handleBackToLogin();
            }}
            accessibilityRole="button"
            accessibilityLabel="Ir a iniciar sesión"
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          >
            <Text className="text-gold font-montserrat-bold text-base ml-1">Iniciá sesión</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
