import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Haptics from 'expo-haptics';
import { Link, router, usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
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
import * as z from 'zod';
import { authActions } from '../../../core/auth/action/auth.actions';
import { THEME_COLORS } from '../../../core/constants/theme';
import { useRateLimit } from '../../../presentation/auth/hooks/useRateLimit';
import { authStorage } from '../../../presentation/auth/store/authStorage';
import { useAuthStore } from '../../../presentation/auth/store/useAuthStore';
import { AmbientGlow } from '../../../presentation/components/ui/AmbientGlow';
import { Button } from '../../../presentation/components/ui/Button';
import { Input } from '../../../presentation/components/ui/Input';
import { RateLimitBanner } from '../../../presentation/components/ui/RateLimitBanner';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('El email no tiene un formato válido')
    .max(320, 'El email es demasiado largo'),
  password: z
    .string()
    .min(1, 'Ingresá tu contraseña')
    .max(128, 'La contraseña no puede superar los 128 caracteres'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginScreen(): React.JSX.Element {
  const [isLoading, setIsLoading] = useState(false);
  const [rememberAccount, setRememberAccount] = useState(true);
  const setSession = useAuthStore((state) => state.setSession);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userId = useAuthStore((state) => state.user?.id);
  const emailVerifiedAt = useAuthStore((state) => state.user?.email_verified_at);
  const pathname = usePathname();
  const hasRedirectedRef = useRef(false);
  const {
    isRateLimited,
    secondsLeft,
    rateLimitMessage,
    handleRateLimitError,
  } = useRateLimit();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!isAuthenticated || !userId || isLoading || hasRedirectedRef.current) return;
      if (!pathname.startsWith('/auth/login')) return;
      const token = await authStorage.getAccessToken();
      if (cancelled || !token || hasRedirectedRef.current) return;
      hasRedirectedRef.current = true;
      if (!emailVerifiedAt) {
        router.replace('/auth/verify-email' as any);
      } else {
        router.replace('/(home)' as any);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userId, emailVerifiedAt, isLoading, pathname]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // Pre-carga el correo guardado en expo-secure-store si "Recordar mi cuenta" estaba activo
  useEffect(() => {
    let cancelled = false;
    void authStorage.getRememberedCredentials().then((saved) => {
      if (cancelled) return;
      setRememberAccount(saved.remember);
      if (saved.remember && saved.email) {
        reset({
          email: saved.email,
          password: '',
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reset]);

  const handleToggleRemember = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRememberAccount((prev) => {
      const next = !prev;
      if (!next) {
        void authStorage.clearRememberedCredentials();
      }
      return next;
    });
  };

  const onSubmit = async (data: LoginFormData): Promise<void> => {
    try {
      setIsLoading(true);
      const session = await authActions.login(data.email, data.password);

      if (rememberAccount) {
        await authStorage.saveRememberedCredentials(data.email);
      } else {
        await authStorage.clearRememberedCredentials();
      }

      await setSession(session);

      const profile = session.data.profile;

      if (!profile.email_verified_at) {
        router.replace('/auth/verify-email' as any);
        return;
      }

      router.replace('/(home)' as any);
    } catch (error: unknown) {
      if (handleRateLimitError(error)) {
        return;
      }
      const message = error instanceof Error ? error.message : 'Ocurrió un error al iniciar sesión';
      Alert.alert('Error', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-obsidian relative overflow-hidden"
    >
      <AmbientGlow position="top" height={380} opacity={0.12} />

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingTop: 64,
          paddingBottom: 32,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Image slot: brand logo / hero image (drop an asset here) */}
        <View className="items-center">
          <Text className="text-gold font-montserrat-semibold tracking-widest text-sm uppercase">
            Conducí con estilo
          </Text>
        </View>

        <View className="mt-14 mb-8">
          <Text className="text-4xl font-display text-platinum mb-3">Bienvenido</Text>
          <Text className="text-ash font-montserrat text-lg leading-7">
            Iniciá sesión para seguir recibiendo viajes exclusivos.
          </Text>
        </View>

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
              textContentType="emailAddress"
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
              placeholder="Tu contraseña"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              error={errors.password?.message}
            />
          )}
        />

        <View className="flex-row items-center justify-between -mt-1 mb-8">
          <TouchableOpacity
            onPress={handleToggleRemember}
            activeOpacity={0.75}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: rememberAccount }}
            accessibilityLabel="Recordar mi cuenta en este dispositivo"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            className="flex-row items-center min-h-[44px]"
          >
            <View
              className={`h-5 w-5 items-center justify-center rounded-[5px] ${
                rememberAccount ? 'bg-gold' : 'border border-charcoal bg-field'
              }`}
            >
              {rememberAccount ? (
                <Ionicons name="checkmark" size={16} color={THEME_COLORS.obsidian} />
              ) : null}
            </View>
            <Text className="text-platinum font-montserrat-medium text-base ml-3">
              Recordar mi cuenta
            </Text>
          </TouchableOpacity>

          <Link href={'/forgot-password' as any} asChild>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="¿Olvidaste tu contraseña?"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="min-h-[44px] justify-center"
            >
              <Text className="text-gold font-montserrat-medium text-base underline">
                ¿Olvidaste tu contraseña?
              </Text>
            </TouchableOpacity>
          </Link>
        </View>

        {isRateLimited ? (
          <RateLimitBanner message={rateLimitMessage} secondsLeft={secondsLeft} />
        ) : null}

        <Button
          label={isRateLimited ? `Esperá ${secondsLeft}s` : 'Entrar a mi cuenta'}
          onPress={() => {
            void handleSubmit(onSubmit)();
          }}
          isLoading={isLoading}
          disabled={isLoading || isRateLimited}
        />

        <View className="flex-1 justify-end pt-10">
          <View className="flex-row justify-center items-center">
            <Text className="text-ash font-montserrat text-base">¿Todavía no sos conductor? </Text>
            <Link href="/auth/register" asChild>
              <Text className="text-gold font-montserrat-bold text-base underline">Sumate acá</Text>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}