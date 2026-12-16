import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '../../../core/constants/theme';
import type { DriverWalletSummary } from '../../../core/wallet/interface/wallet.interface';
import {
  getDriverDebtAmount,
  getDriverDebtLimit,
  getDriverDebtUsagePercent,
  isDriverDebtBlocked,
  isDriverDebtWarningActive,
} from '../../../core/wallet/utils/wallet.utils';
import { MineralSurface } from '../ui/MineralSurface';

interface DebtWarningBannerProps {
  summary: DriverWalletSummary | null | undefined;
  onPressRegularize: () => void;
  className?: string;
}

const formatArsCompact = (value: number): string => {
  return `$${Math.round(Math.abs(value)).toLocaleString('es-AR')}`;
};

/**
 * Banner preventivo (al alcanzar el 80% del límite de deuda) o de bloqueo activo por deuda.
 * Visible en Home y Billetera con acceso directo a "Regularizar Deuda".
 */
export const DebtWarningBanner: React.FC<DebtWarningBannerProps> = ({
  summary,
  onPressRegularize,
  className = '',
}) => {
  const isBlocked = isDriverDebtBlocked(summary);
  const isWarning = isDriverDebtWarningActive(summary);

  if (!isBlocked && !isWarning) {
    return null;
  }

  const debtAmount = getDriverDebtAmount(summary);
  const debtLimit = getDriverDebtLimit(summary);
  const usagePercent = getDriverDebtUsagePercent(summary);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPressRegularize();
      }}
      accessibilityRole="button"
      accessibilityLabel={
        isBlocked
          ? 'Cuenta pausada por deuda. Tocar para regularizar deuda.'
          : 'Tu saldo deudor está cerca del límite. Tocar para regularizar deuda.'
      }
      className={className}
    >
      <MineralSurface
        tone={isBlocked ? 'garnet' : 'surface'}
        accent={isBlocked ? 'rhodium' : 'gold'}
        className={`rounded-2xl p-3.5 ${
          isBlocked ? 'border-danger/45' : 'border-gold/40'
        }`}
      >
        <View className="flex-row items-center">
          <View
            className={`w-9 h-9 rounded-xl items-center justify-center mr-3 ${
              isBlocked ? 'bg-danger/15' : 'bg-gold/15'
            }`}
          >
            <Ionicons
              name={isBlocked ? 'lock-closed-outline' : 'warning-outline'}
              size={19}
              color={isBlocked ? THEME_COLORS.danger : THEME_COLORS.gold}
            />
          </View>

          <View className="flex-1 mr-2">
            <Text
              className={`font-montserrat-bold text-xs ${
                isBlocked ? 'text-danger' : 'text-gold'
              }`}
            >
              {isBlocked ? 'Cuenta pausada por deuda' : 'Saldo deudor cerca del límite'}
            </Text>
            <Text
              className="text-platinum/90 font-montserrat text-[11px] leading-4 mt-0.5"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {isBlocked
                ? `Debés ${formatArsCompact(debtAmount)} (límite ${formatArsCompact(debtLimit)}). Regularizá para conectarte.`
                : `Tu saldo deudor (${formatArsCompact(debtAmount)} de ${formatArsCompact(debtLimit)}) está cerca del límite. Regularizalo para seguir recibiendo viajes.`}
            </Text>
          </View>

          <View
            className={`px-3 py-1.5 rounded-full border ${
              isBlocked
                ? 'bg-danger/20 border-danger/45'
                : 'bg-gold/15 border-gold/45'
            }`}
          >
            <Text
              className={`font-montserrat-bold text-[11px] ${
                isBlocked ? 'text-danger' : 'text-gold'
              }`}
            >
              Regularizar
            </Text>
          </View>
        </View>

        {debtLimit > 0 && (
          <View className="w-full h-1 rounded-full bg-charcoal overflow-hidden mt-2.5">
            <View
              className={`h-full rounded-full ${isBlocked ? 'bg-danger' : 'bg-gold'}`}
              style={{ width: `${usagePercent}%` }}
            />
          </View>
        )}
      </MineralSurface>
    </TouchableOpacity>
  );
};
