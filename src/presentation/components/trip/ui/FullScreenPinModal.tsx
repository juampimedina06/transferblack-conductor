import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '../../../../core/constants/theme';
import { CircleIconButton } from '../../ui/CircleIconButton';
import { VisualGradient } from '../../ui/VisualGradient';

export interface FullScreenPinModalProps {
  visible: boolean;
  onClose: () => void;
  pinDigits: string[];
  onChangePin: (digits: string[]) => void;
  onConfirmStart: () => void;
  isLoading?: boolean;
  isError?: boolean;
  passengerName?: string;
  passengerPhone?: string;
  onChat?: () => void;
}

export const FullScreenPinModal: React.FC<FullScreenPinModalProps> = ({
  visible,
  onClose,
  pinDigits,
  onChangePin,
  onConfirmStart,
  isLoading = false,
  isError = false,
  passengerName = 'Pasajero',
  passengerPhone,
  onChat,
}) => {
  const insets = useSafeAreaInsets();
  const inputRefs = useRef<React.ComponentRef<typeof TextInput>[]>([]);

  const isComplete = pinDigits.every((d) => d.length > 0);

  // Auto-focus en el primer input vacío cuando se abre el modal
  useEffect(() => {
    if (visible) {
      const firstEmptyIndex = pinDigits.findIndex((d) => !d);
      const targetIndex = firstEmptyIndex >= 0 ? firstEmptyIndex : 0;
      const timer = setTimeout(() => {
        inputRefs.current[targetIndex]?.focus();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [visible, pinDigits]);

  const handleChange = (text: string, index: number) => {
    const val = text.slice(-1);
    const next = [...pinDigits];
    next[index] = val;
    onChangePin(next);

    if (val && index < 3) {
      inputRefs.current[index + 1]?.focus();
    } else if (val && index === 3) {
      // Ocultar teclado automáticamente al ingresar el 4to dígito para liberar pantalla
      Keyboard.dismiss();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace') {
      if (!pinDigits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        const next = [...pinDigits];
        next[index - 1] = '';
        onChangePin(next);
      }
    }
  };

  const handleCall = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (passengerPhone) {
      void Linking.openURL(`tel:${passengerPhone}`);
    }
  };

  const handleStart = () => {
    if (!isComplete || isLoading) return;
    Keyboard.dismiss();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onConfirmStart();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 overflow-hidden"
      >
        {/* Fondo oscuro obsidiana */}
        {Platform.OS === 'ios' && (
          <BlurView
            intensity={75}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
        )}
        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          className="bg-obsidian/95"
        />
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'space-between',
            paddingTop:
              Platform.OS === 'ios'
                ? Math.max(insets.top, 54) + 8
                : Math.max(insets.top, 24),
            paddingBottom: Math.max(insets.bottom, 20),
            paddingHorizontal: 20,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Top Bar */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center bg-gold/10 px-3.5 py-1.5 rounded-full border border-gold/45">
              <Ionicons name="shield-outline" size={14} color={THEME_COLORS.gold} />
              <Text className="font-montserrat-bold text-[11px] tracking-[1.2px] text-gold uppercase ml-1.5">
                Validación de seguridad
              </Text>
            </View>

            <CircleIconButton
              icon="close"
              accessibilityLabel="Minimizar pantalla de PIN"
              onPress={onClose}
            />
          </View>

          {/* Contenido Central: Títulos + PIN Boxes */}
          <View className="items-center my-auto py-6">
            {/* Ícono de PIN */}
            <View className="w-20 h-20 rounded-3xl bg-surface border border-gold/35 items-center justify-center mb-6">
              <Ionicons name="keypad" size={34} color={THEME_COLORS.gold} />
            </View>

            <Text className="font-display text-2xl text-platinum text-center tracking-tight mb-2.5">
              Ingresá el PIN del viaje
            </Text>

            <Text className="font-montserrat text-sm text-ash text-center leading-5 px-4 mb-8">
              Pedile a{' '}
              <Text className="font-montserrat-bold text-platinum">{passengerName}</Text> los 4
              dígitos para verificar su identidad y comenzar el viaje.
            </Text>

            {/* 4 Casillas de PIN */}
            <View className="flex-row gap-3 mb-4">
              {pinDigits.map((digit, idx) => {
                const isFirstEmpty = !digit && pinDigits.findIndex((d) => !d) === idx;
                return (
                  <TextInput
                    key={idx}
                    ref={(ref) => {
                      if (ref) inputRefs.current[idx] = ref;
                    }}
                    value={digit}
                    onChangeText={(val) => handleChange(val, idx)}
                    onKeyPress={(e) => handleKeyPress(e, idx)}
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                    className={`w-[68px] h-[82px] rounded-2xl border font-display text-3xl text-platinum text-center ${
                      isError
                        ? 'border-danger bg-danger/10'
                        : digit || isFirstEmpty
                          ? 'border-gold bg-surface'
                          : 'border-charcoal bg-surface'
                    }`}
                  />
                );
              })}
            </View>

            {isError && (
              <Text className="font-montserrat-semibold text-xs text-danger mt-1 mb-2">
                PIN incorrecto. Verificalo con el pasajero.
              </Text>
            )}
          </View>

          {/* Tarjeta inferior: Llamar / Mensaje + Iniciar viaje + Badge */}
          <View className="w-full rounded-[28px] bg-surface border border-charcoal p-5 overflow-hidden">
            <VisualGradient tone="sheet" />

            {/* Acceso Rápido al Pasajero (Llamar / Mensaje) */}
            <View className="flex-row items-center gap-3 mb-4">
              <TouchableOpacity
                onPress={handleCall}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Llamar al pasajero para pedir PIN"
                className="flex-1 h-12 rounded-full bg-field border border-charcoal items-center justify-center"
              >
                <Text className="font-montserrat-bold text-sm text-platinum">
                  Llamar
                </Text>
              </TouchableOpacity>

              {onChat && (
                <TouchableOpacity
                  onPress={onChat}
                  activeOpacity={0.8}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Enviar mensaje de chat al pasajero"
                  className="flex-1 h-12 rounded-full bg-field border border-charcoal items-center justify-center"
                >
                  <Text className="font-montserrat-bold text-sm text-gold">
                    Mensaje
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Botón Iniciar Viaje */}
            <TouchableOpacity
              onPress={handleStart}
              disabled={!isComplete || isLoading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Confirmar PIN e iniciar viaje"
              className={`w-full h-14 rounded-full items-center justify-center overflow-hidden ${
                isComplete
                  ? 'bg-gold active:opacity-90'
                  : 'bg-field border border-charcoal'
              }`}
            >
              {isComplete && <VisualGradient tone="electrum" />}
              {isLoading ? (
                <ActivityIndicator size="small" color={THEME_COLORS.obsidian} />
              ) : (
                <Text
                  className={`font-montserrat-bold text-base ${
                    isComplete ? 'text-obsidian' : 'text-ash'
                  }`}
                >
                  Iniciar viaje
                </Text>
              )}
            </TouchableOpacity>

            {/* Badge inferior */}
            {!isComplete && (
              <View className="items-center mt-3.5">
                <View className="px-4 py-1.5 rounded-full bg-gold/10 border border-gold/45">
                  <Text className="font-montserrat-bold text-[10px] tracking-[1.3px] text-gold uppercase">
                    PIN requerido para iniciar
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.7}
              className="items-center justify-center pt-3"
            >
              <Text className="font-montserrat-medium text-xs text-ash">
                Volver al mapa
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
    </KeyboardAvoidingView>
  </Modal>
);
};
