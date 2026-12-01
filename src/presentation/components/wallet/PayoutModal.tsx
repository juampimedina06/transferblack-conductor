import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { THEME_COLORS } from '../../../core/constants/theme';
import {
  IMMEDIATE_PAYOUT_FEE,
  MIN_IMMEDIATE_PAYOUT_AMOUNT,
  isArgentinaOutsideOperatingHours,
  parseMoneySafe,
  toCents,
} from '../../../core/wallet/utils/wallet.utils';
import { useWalletStore } from '../../wallet/store/useWalletStore';
import { Button } from '../ui/Button';
import { CircleIconButton } from '../ui/CircleIconButton';
import { MetallicDivider } from '../ui/MetallicDivider';
import { MineralSurface } from '../ui/MineralSurface';
import { StatusPill } from '../ui/StatusPill';

const generateIdempotencyKey = (): string =>
  `payout-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

interface PayoutModalProps {
  visible: boolean;
  onClose: () => void;
  availableBalance: number;
}

export const PayoutModal = ({
  visible,
  onClose,
  availableBalance,
}: PayoutModalProps) => {
  const [amount, setAmount] = useState('');
  const { payoutMethod, submitPayout, isSubmittingPayout } = useWalletStore();
  const isSubmittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (visible) {
      idempotencyKeyRef.current = generateIdempotencyKey();
    } else {
      idempotencyKeyRef.current = null;
      isSubmittingRef.current = false;
    }
  }, [visible]);

  const handleAmountChange = (nextValue: string) => {
    setAmount(nextValue);
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const numAmount = parseMoneySafe(amount);
  const amountCents = toCents(numAmount);
  const availableCents = toCents(availableBalance);
  const minPayoutCents = toCents(MIN_IMMEDIATE_PAYOUT_AMOUNT);
  const feeCents = toCents(IMMEDIATE_PAYOUT_FEE);

  const isAmountEntered = amountCents > 0;
  const isAboveMinimum = isAmountEntered && amountCents > minPayoutCents;
  const isWithinAvailable = isAmountEntered && amountCents <= availableCents;
  const netAmount = isAboveMinimum ? (amountCents - feeCents) / 100 : 0;
  const isOutsideHours = isArgentinaOutsideOperatingHours();

  const canSubmit =
    !isSubmittingPayout &&
    isAboveMinimum &&
    isWithinAvailable &&
    availableCents > minPayoutCents &&
    !!payoutMethod;

  const executePayout = async (amountToSubmit: number) => {
    if (isSubmittingRef.current || isSubmittingPayout) return;
    isSubmittingRef.current = true;
    const key = idempotencyKeyRef.current ?? generateIdempotencyKey();
    idempotencyKeyRef.current = key;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await submitPayout(amountToSubmit, 'immediate', key);
      idempotencyKeyRef.current = null;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Retiro Solicitado con Éxito',
        isOutsideHours
          ? 'Tu solicitud de retiro inmediato fue recibida y quedó agendada para su procesamiento a partir de las 08:00 hs del siguiente día.'
          : 'Tu solicitud de retiro inmediato fue enviada y está en curso de procesamiento.',
        [
          {
            text: 'Entendido',
            onPress: () => {
              setAmount('');
              onClose();
            },
          },
        ]
      );
    } catch (error: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = error instanceof Error ? error.message : 'No se pudo procesar la solicitud.';
      Alert.alert('Error', msg);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleRequestPayout = () => {
    if (isSubmittingRef.current || isSubmittingPayout) return;

    if (!payoutMethod) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        'Medio de cobro requerido',
        'Debes configurar un medio de cobro (CBU/CVU/Alias) antes de solicitar un retiro.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Configurar ahora',
            onPress: () => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onClose();
              router.push('/(home)/wallet/payout-method' as any);
            },
          },
        ]
      );
      return;
    }

    if (!isAmountEntered) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Monto requerido', 'Por favor ingresá un monto válido a retirar.');
      return;
    }

    if (amountCents <= minPayoutCents) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        'Monto inferior al mínimo',
        `Para retiro inmediato, el monto solicitado debe ser superior a $${MIN_IMMEDIATE_PAYOUT_AMOUNT}.00 ARS para cubrir la comisión.`
      );
      return;
    }

    if (amountCents > availableCents) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        'Saldo insuficiente',
        `El saldo disponible para retirar es de $${availableBalance.toFixed(2)} ARS.`
      );
      return;
    }

    // Modal de confirmación con desglose detallado
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Confirmar Retiro Inmediato',
      `Revisá el desglose de tu operación:\n\n• Monto solicitado: $${numAmount.toFixed(2)} ARS\n• Comisión por retiro inmediato: $${IMMEDIATE_PAYOUT_FEE}.00 ARS\n• Neto que recibirás en tu cuenta: $${netAmount.toFixed(2)} ARS\n\n${
        isOutsideHours
          ? 'Horario: Fuera de la ventana operativa (08:00 a 20:00 hs ARG). Quedará agendado para su procesamiento a partir de las 08:00 hs del siguiente día.'
          : 'Horario: Operación dentro del horario de procesamiento inmediato (08:00 a 20:00 hs ARG).'
      }`,
      [
        { text: 'Modificar', style: 'cancel' },
        {
          text: 'Confirmar Retiro',
          onPress: () => void executePayout(numAmount),
        },
      ]
    );
  };

  const handleGoToSetupPayoutMethod = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
    router.push('/(home)/wallet/payout-method' as any);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!isSubmittingPayout && !isSubmittingRef.current) {
          onClose();
        }
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end bg-black/75"
      >
        <MineralSurface
          tone="sheet"
          accent="gold"
          className="rounded-t-[32px] p-6 max-h-[90%]"
        >
          {/* Top handle indicator */}
          <View className="w-12 h-1 rounded-full bg-charcoal self-center mb-5" />

          {/* Header */}
          <View className="flex-row justify-between items-start mb-5">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center">
                <Text className="text-platinum font-display text-xl">
                  Retiro inmediato
                </Text>
                <StatusPill label="Directo" variant="rhodium" className="ml-2 px-2.5 py-0.5" />
              </View>
              <Text className="text-ash font-montserrat text-xs mt-1">
                Transferencia inmediata a tu CBU, CVU o Alias
              </Text>
            </View>
            <CircleIconButton
              icon="close"
              disabled={isSubmittingPayout}
              accessibilityLabel="Cerrar modal"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
            />
          </View>

          <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
            {/* Si no tiene medio de cobro registrado */}
            {!payoutMethod ? (
              <MineralSurface
                tone="amber"
                accent="gold"
                className="border-warning/35 rounded-3xl p-5 mb-4"
              >
                <View className="flex-row items-center mb-2">
                  <Ionicons name="alert-circle" size={22} color={THEME_COLORS.warning} />
                  <Text className="text-warning font-montserrat-bold text-base ml-2">
                    Cuenta no configurada
                  </Text>
                </View>
                <Text className="text-ash font-montserrat text-sm leading-5 mb-4">
                  Para solicitar un retiro es necesario que vincules tu CBU, CVU o Alias donde transferir tus ganancias.
                </Text>
                <Button
                  label="Configurar cuenta de cobro"
                  onPress={handleGoToSetupPayoutMethod}
                />
              </MineralSurface>
            ) : (
              <>
                {/* Banner de Horario Operativo */}
                {isOutsideHours ? (
                  <MineralSurface
                    tone="amber"
                    accent="none"
                    className="border-warning/35 rounded-2xl p-3.5 mb-4"
                  >
                    <View className="flex-row items-center mb-1">
                      <Ionicons name="time-outline" size={17} color={THEME_COLORS.warning} />
                      <Text className="text-warning font-montserrat-bold text-xs ml-1.5">
                        Fuera de horario operativo (08:00 a 20:00 hs ARG)
                      </Text>
                    </View>
                    <Text className="text-platinum/80 font-montserrat text-xs leading-5">
                      El procesamiento inmediato opera de 08:00 a 20:00 hs. Tu pedido quedará agendado para las 08:00 hs del siguiente día.
                    </Text>
                  </MineralSurface>
                ) : (
                  <MineralSurface
                    tone="emerald"
                    accent="none"
                    className="border-success/35 rounded-2xl px-3.5 py-2.5 mb-4 flex-row items-center"
                  >
                    <View className="w-2 h-2 rounded-full bg-success mr-2" />
                    <Text className="text-success font-montserrat-medium text-xs flex-1">
                      Horario operativo activo: procesamiento inmediato de 08:00 a 20:00 hs (ARG).
                    </Text>
                  </MineralSurface>
                )}

                {/* Resumen Destino */}
                <MineralSurface tone="field" accent="none" className="rounded-2xl p-4 mb-4">
                  <View className="flex-row justify-between items-center mb-1">
                    <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1.2px]">
                      Destino ({payoutMethod.account_type})
                    </Text>
                    <TouchableOpacity
                      onPress={handleGoToSetupPayoutMethod}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text className="text-gold text-xs font-montserrat-semibold">Cambiar</Text>
                    </TouchableOpacity>
                  </View>

                  <Text className="text-platinum font-montserrat-bold text-sm mt-0.5">
                    {payoutMethod.account_holder_name}
                  </Text>
                  <Text className="text-ash font-montserrat text-xs mt-0.5">
                    Alias: <Text className="text-platinum font-montserrat-medium">{payoutMethod.alias}</Text>
                  </Text>
                  <Text
                    className="text-ash font-montserrat text-[11px] mt-0.5"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {payoutMethod.account_type}: <Text className="text-platinum font-montserrat-medium">{payoutMethod.cbu_cvu}</Text>
                  </Text>
                </MineralSurface>

                {/* Saldo disponible */}
                <View className="flex-row justify-between items-center mb-2 px-1">
                  <Text className="text-ash font-montserrat text-xs">Saldo disponible:</Text>
                  <Text
                    className="text-gold font-montserrat-bold text-sm"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    ${availableBalance.toFixed(2)} ARS
                  </Text>
                </View>

                {/* Input de Monto */}
                <View className="flex-row items-center border border-charcoal bg-field rounded-2xl px-4 py-3 mb-2">
                  <Text className="text-gold font-display text-2xl mr-2">$</Text>
                  <TextInput
                    value={amount}
                    onChangeText={handleAmountChange}
                    keyboardType="numeric"
                    placeholder="0.00"
                    placeholderTextColor={THEME_COLORS.ashMuted}
                    className="flex-1 text-platinum font-display text-2xl h-12"
                    style={{ fontVariant: ['tabular-nums'] }}
                    editable={!isSubmittingPayout}
                    autoFocus
                  />
                  <TouchableOpacity
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      handleAmountChange(availableBalance.toFixed(2));
                    }}
                    disabled={isSubmittingPayout}
                    className="bg-warning-surface px-3.5 py-2 rounded-full border border-gold/40"
                    activeOpacity={0.75}
                  >
                    <Text className="text-gold font-montserrat-bold text-xs uppercase tracking-wider">
                      Máximo
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Mensajes de validación bajo input */}
                {availableCents <= minPayoutCents ? (
                  <Text
                    className="text-warning font-montserrat text-[11px] mb-3 px-1"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    Tu saldo disponible (${availableBalance.toFixed(2)}) no supera el mínimo requerido ($500.00 ARS). Podés esperar al retiro semanal automático gratuito.
                  </Text>
                ) : isAmountEntered && !isAboveMinimum ? (
                  <Text className="text-danger font-montserrat text-[11px] mb-3 px-1">
                    El monto solicitado debe ser superior a $500.00 ARS para cubrir la comisión de retiro inmediato.
                  </Text>
                ) : isAmountEntered && !isWithinAvailable ? (
                  <Text
                    className="text-danger font-montserrat text-[11px] mb-3 px-1"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    El monto supera tu saldo disponible (${availableBalance.toFixed(2)} ARS).
                  </Text>
                ) : (
                  <Text className="text-ash font-montserrat text-[11px] mb-3 px-1">
                    Monto mínimo para retiro inmediato: superior a $500.00 ARS.
                  </Text>
                )}

                {/* Desglose Claro de Operación */}
                <MineralSurface tone="surface" accent="rhodium" className="rounded-2xl p-4 mb-4">
                  <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-3">
                    Desglose de retiro
                  </Text>

                  <View className="flex-row justify-between items-center mb-2">
                    <Text className="text-ash text-xs font-montserrat">Monto solicitado a retirar:</Text>
                    <Text
                      className="text-platinum font-montserrat-semibold text-xs"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      ${isAmountEntered ? numAmount.toFixed(2) : '0.00'} ARS
                    </Text>
                  </View>

                  <View className="flex-row justify-between items-center mb-2.5">
                    <Text className="text-ash text-xs font-montserrat">Comisión por retiro inmediato:</Text>
                    <Text
                      className="text-danger font-montserrat-semibold text-xs"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      -${IMMEDIATE_PAYOUT_FEE.toFixed(2)} ARS
                    </Text>
                  </View>

                  <MetallicDivider tone="mineral" className="my-1.5" />

                  <View className="flex-row justify-between items-center mt-1.5">
                    <Text className="text-platinum font-montserrat-bold text-sm">
                      Monto neto que recibirás:
                    </Text>
                    <Text
                      className={`font-montserrat-bold text-base ${
                        isAboveMinimum ? 'text-success' : 'text-ash'
                      }`}
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      ${netAmount.toFixed(2)} ARS
                    </Text>
                  </View>
                </MineralSurface>

                {/* Tarjeta Informativa: Retiro Semanal Automático */}
                <MineralSurface tone="field" accent="none" className="rounded-2xl p-3.5 mb-5">
                  <View className="flex-row items-center mb-1">
                    <Ionicons name="calendar-outline" size={16} color={THEME_COLORS.gold} />
                    <Text className="text-platinum font-montserrat-semibold text-xs ml-1.5">
                      Retiro semanal automático
                    </Text>
                    <StatusPill label="Sin costo" variant="emerald" className="ml-2 px-2 py-0.5" />
                  </View>
                  <Text className="text-ash font-montserrat text-xs leading-5">
                    Se ejecuta todos los lunes a las 16:00 hs sin costo adicional. Tiempo de acreditación bancaria: 24 a 48 hs hábiles.
                  </Text>
                </MineralSurface>

                {/* Submit Button */}
                <View className="mb-2">
                  <Button
                    label={
                      isSubmittingPayout
                        ? 'Procesando retiro...'
                        : !isAboveMinimum && isAmountEntered
                        ? 'Monto debe ser mayor a $500'
                        : availableCents <= minPayoutCents
                        ? 'Saldo insuficiente para retiro'
                        : 'Confirmar retiro inmediato'
                    }
                    onPress={handleRequestPayout}
                    disabled={!canSubmit}
                    isLoading={isSubmittingPayout}
                  />
                </View>
              </>
            )}
          </ScrollView>
        </MineralSurface>
      </KeyboardAvoidingView>
    </Modal>
  );
};
