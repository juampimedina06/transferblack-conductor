import React, { useId } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ActivityNotificationItem } from '../../../core/notifications/interface/activity.interface';
import { THEME_COLORS } from '../../../core/constants/theme';

interface ActivityCardProps {
  item: ActivityNotificationItem;
  onPress: (item: ActivityNotificationItem) => void;
  onActionPress?: (item: ActivityNotificationItem) => void;
}

const formatRelativeTime = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMin < 1) return 'AHORA';
  if (diffMin < 60) return `${diffMin} MIN`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `HOY · ${hh}:${mm}`;
  }
  const diffDays = Math.floor(diffHours / 24);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  if (diffDays === 1) return `ayer, ${hh}:${mm}`;
  return `${date.getDate()}/${date.getMonth() + 1} · ${hh}:${mm}`;
};

const getInitials = (name?: string | null): string => {
  if (!name?.trim()) return 'TB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
};

const RoutePreviewIcon: React.FC = () => (
  <View className="w-12 h-12 rounded-2xl bg-[#141318] border border-white/10 items-center justify-center">
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      <Path
        d="M6 21C10 15 16 14 22 7"
        stroke="#DFBE73"
        strokeWidth={2}
        strokeDasharray="2.5 3"
        strokeLinecap="round"
      />
      <Circle cx={6} cy={21} r={3} fill="#DFBE73" />
      <Circle cx={22} cy={7} r={3} fill="#F1F2F6" />
    </Svg>
  </View>
);

const EarningsMiniBars: React.FC = () => {
  const gradId = `bars-${useId().replace(/[^\w-]/g, '-')}`;
  const heights = [12, 20, 15, 28, 34];

  return (
    <Svg width={52} height={38} viewBox="0 0 52 38" fill="none">
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="38" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#E6C87D" stopOpacity="0.95" />
          <Stop offset="100%" stopColor="#9E8242" stopOpacity="0.45" />
        </LinearGradient>
      </Defs>
      {heights.map((h, idx) => (
        <Rect
          key={idx}
          x={idx * 10 + 2}
          y={38 - h}
          width={6}
          height={h}
          rx={3}
          fill={`url(#${gradId})`}
        />
      ))}
    </Svg>
  );
};

const DaysCountdownRing: React.FC<{ days?: number | null }> = ({ days }) => {
  const numericDays = typeof days === 'number' && Number.isFinite(days) ? Math.max(0, days) : 0;
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0.18, Math.min(1, (15 - Math.min(numericDays, 15)) / 15));
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <View className="w-12 h-12 items-center justify-center">
      <Svg width={48} height={48} viewBox="0 0 48 48">
        <Circle
          cx={24}
          cy={24}
          r={radius}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={3.5}
          fill="#151013"
        />
        <Circle
          cx={24}
          cy={24}
          r={radius}
          stroke="#F06464"
          strokeWidth={3.5}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform="rotate(-90 24 24)"
        />
      </Svg>
      <Text
        className="absolute text-platinum font-montserrat-bold text-xs"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {numericDays === 0 ? '!' : `${numericDays}d`}
      </Text>
    </View>
  );
};

export const ActivityCard: React.FC<ActivityCardProps> = ({
  item,
  onPress,
  onActionPress,
}) => {
  const bgId = `act-bg-${useId().replace(/[^\w-]/g, '-')}`;
  const bevelId = `act-bevel-${useId().replace(/[^\w-]/g, '-')}`;
  const avatarGradId = `act-av-${useId().replace(/[^\w-]/g, '-')}`;
  const isUnread = !item.readAt;
  const timeLabel = formatRelativeTime(item.createdAt);

  // 1. Tarjeta de Viaje próximo / Reserva (Dorado)
  if (item.category === 'trips') {
    const routeText =
      item.metadata?.pickupAddress && item.metadata?.dropoffAddress
        ? `${item.metadata.pickupAddress} → ${item.metadata.dropoffAddress}`
        : item.body;
    const badgeLabel = item.metadata?.etaBadge || (isUnread ? 'NUEVO VIAJE' : 'VIAJE');

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onPress(item)}
        style={styles.cardShadow}
        className="relative overflow-hidden rounded-[24px] border border-gold/35 p-4 mb-3.5"
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={bgId} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#262013" />
                <Stop offset="100%" stopColor="#121116" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${bgId})`} />
          </Svg>
        </View>
        <View pointerEvents="none" style={styles.topBevel}>
          <Svg width="100%" height="1.5">
            <Defs>
              <LinearGradient id={bevelId} x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#DFBE73" stopOpacity="0" />
                <Stop offset="50%" stopColor="#DFBE73" stopOpacity="0.65" />
                <Stop offset="100%" stopColor="#DFBE73" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="1.5" fill={`url(#${bevelId})`} />
          </Svg>
        </View>

        <View className="flex-row items-center justify-between mb-3.5">
          <View className="flex-row items-center px-3 py-1 rounded-full bg-[#2C2414] border border-gold/40">
            <View className="w-1.5 h-1.5 rounded-full bg-gold mr-1.5" />
            <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.2px]">
              {badgeLabel}
            </Text>
          </View>
          <Text
            className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-wider"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {timeLabel}
          </Text>
        </View>

        <View className="flex-row items-center mb-4">
          <RoutePreviewIcon />
          <View className="flex-1 ml-3.5">
            <Text className="text-platinum font-montserrat-bold text-[16px] leading-5">
              {item.title}
            </Text>
            <Text
              className="text-ash font-montserrat text-[13px] mt-1 leading-4"
              numberOfLines={2}
            >
              {routeText}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => (onActionPress ? onActionPress(item) : onPress(item))}
          className="w-full h-12 rounded-full bg-[#DFBE73] items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Ver viaje"
        >
          <Text className="text-[#08080A] font-montserrat-bold text-[14px]">Ver viaje</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }

  // 2. Tarjeta de Calificación recibida
  if (item.category === 'ratings') {
    const ratingValue = Math.max(1, Math.min(5, Math.round(item.metadata?.rating ?? 5)));
    const initials = getInitials(item.metadata?.passengerName);

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onPress(item)}
        style={styles.cardShadow}
        className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[#15141C] px-4 py-4 mb-3.5 flex-row items-center"
      >
        <View className="w-12 h-12 rounded-full overflow-hidden items-center justify-center mr-3.5">
          <Svg width={48} height={48} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={avatarGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#F0D896" />
                <Stop offset="100%" stopColor="#B89448" />
              </LinearGradient>
            </Defs>
            <Circle cx={24} cy={24} r={24} fill={`url(#${avatarGradId})`} />
          </Svg>
          <Text className="text-[#0A0A0D] font-display text-[15px]">{initials}</Text>
        </View>

        <View className="flex-1 pr-2">
          <View className="flex-row items-center justify-between">
            <Text
              className="text-platinum font-montserrat-bold text-[15px] flex-1 pr-2"
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text
              className="text-ash font-montserrat-semibold text-[11px] uppercase"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {timeLabel}
            </Text>
          </View>

          <View className="flex-row items-center gap-1 mt-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Ionicons
                key={star}
                name={star <= ratingValue ? 'star' : 'star-outline'}
                size={14}
                color={star <= ratingValue ? '#DFBE73' : '#4E4B5A'}
              />
            ))}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // 3. Tarjeta de Pago Acreditado (Esmeralda)
  if (item.category === 'payments') {
    const amount = item.metadata?.amount;
    const formattedAmount =
      typeof amount === 'number' && Number.isFinite(amount)
        ? `$${Math.round(amount).toLocaleString('es-AR')}`
        : item.title;

    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => onPress(item)}
        style={styles.cardShadow}
        className="relative overflow-hidden rounded-[24px] border border-[#2EE68F]/30 px-5 py-4 mb-3.5"
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={bgId} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#0E2E20" />
                <Stop offset="100%" stopColor="#0A1913" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${bgId})`} />
          </Svg>
        </View>
        <View pointerEvents="none" style={styles.topBevel}>
          <Svg width="100%" height="1.5">
            <Defs>
              <LinearGradient id={bevelId} x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#2EE68F" stopOpacity="0" />
                <Stop offset="50%" stopColor="#2EE68F" stopOpacity="0.6" />
                <Stop offset="100%" stopColor="#2EE68F" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="1.5" fill={`url(#${bevelId})`} />
          </Svg>
        </View>

        <View className="flex-row items-end justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-[#2EE68F] font-montserrat-bold text-[10px] uppercase tracking-[1.4px]">
              PAGO ACREDITADO
            </Text>
            <Text
              className="text-platinum font-display text-[32px] leading-[38px] mt-1 tracking-tight"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formattedAmount}
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-1">
              {item.body || `Ya está en tu saldo · ${timeLabel.toLowerCase()}`}
            </Text>
          </View>

          <EarningsMiniBars />
        </View>
      </TouchableOpacity>
    );
  }

  // 4. Tarjeta de Documento por vencer / vencido (Garnet)
  if (item.category === 'documents') {
    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => onPress(item)}
        style={styles.cardShadow}
        className="relative overflow-hidden rounded-[24px] border border-[#F06464]/35 px-4 py-4 mb-3.5"
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={bgId} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#2A1418" />
                <Stop offset="100%" stopColor="#160D11" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${bgId})`} />
          </Svg>
        </View>
        <View pointerEvents="none" style={styles.topBevel}>
          <Svg width="100%" height="1.5">
            <Defs>
              <LinearGradient id={bevelId} x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#F06464" stopOpacity="0" />
                <Stop offset="50%" stopColor="#F06464" stopOpacity="0.6" />
                <Stop offset="100%" stopColor="#F06464" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="1.5" fill={`url(#${bevelId})`} />
          </Svg>
        </View>

        <View className="flex-row items-center">
          <DaysCountdownRing days={item.metadata?.daysRemaining} />

          <View className="flex-1 mx-3.5">
            <Text className="text-platinum font-montserrat-bold text-[15px] leading-5">
              {item.title}
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-1 leading-4">
              {item.body}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => (onActionPress ? onActionPress(item) : onPress(item))}
            className="px-4 py-2 rounded-full bg-[#361A20] border border-[#F06464]/50"
            accessibilityRole="button"
            accessibilityLabel="Renovar documento"
          >
            <Text className="text-[#F06464] font-montserrat-bold text-xs">Renovar</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  }

  // Fallback limpio para avisos de sistema / seguridad
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPress(item)}
      style={styles.cardShadow}
      className="rounded-[22px] border border-white/10 bg-[#15141C] px-4 py-3.5 mb-3.5 flex-row items-center"
    >
      <View className="w-10 h-10 rounded-full bg-gold/15 border border-gold/30 items-center justify-center mr-3">
        <Ionicons
          name={item.category === 'safety' ? 'shield-checkmark-outline' : 'notifications-outline'}
          size={18}
          color={THEME_COLORS.gold}
        />
      </View>
      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <Text className="text-platinum font-montserrat-bold text-sm flex-1 pr-2" numberOfLines={1}>
            {item.title}
          </Text>
          <Text className="text-ash font-montserrat text-[11px]">{timeLabel}</Text>
        </View>
        <Text className="text-ash font-montserrat text-xs mt-1 leading-4" numberOfLines={2}>
          {item.body}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  topBevel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    zIndex: 2,
  },
  cardShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 7,
  },
});
