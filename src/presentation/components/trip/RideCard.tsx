import React, { useState } from 'react';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Trip,
  TripStopPoint,
  getPassengerAvatarUrl,
  getPaymentMethodInfo,
} from '../../../core/trip/interface/trip.interface';
import { openPhoneDialer } from '../../../core/utils/phoneCall';
import { THEME_COLORS } from '../../../core/constants/theme';
import { ProfileAvatarImage } from '../profile/ProfileAvatarImage';
import { Button } from '../ui/Button';
import { MetallicAvatarRing } from '../ui/MetallicAvatarRing';
import { MetallicDivider } from '../ui/MetallicDivider';
import { MineralSurface } from '../ui/MineralSurface';
import { VisualGradient } from '../ui/VisualGradient';
import { SlideToComplete } from './ui/SlideToComplete';
import { TripPreferencesRow } from './ui/TripPreferencesRow';
import { getTripOfferTheme } from './theme/tripOfferTheme';

export type RideCardStatus =
  | 'SEARCHING'
  | 'DRIVER_ASSIGNED'
  | 'ARRIVING'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export interface RideCardProps {
  status: RideCardStatus;
  trip?: Partial<Trip> | null;
  etaText?: string;
  distanceText?: string;
  speedKmh?: number;
  serviceTierBadge?: string | null;
  isStandardShortestRoute?: boolean;
  estimatedDistanceLabel?: string | null;
  onOpenExternalGps?: () => void;
  passengerName?: string;
  passengerAvatarUrl?: string | null;
  passengerRating?: string | number;
  passengerPhone?: string;
  passengerPreferences?: string[];
  pickupAddress?: string;
  dropoffAddress?: string;
  stops?: TripStopPoint[];
  fareAmount?: number;
  earningsAmount?: number;
  paymentMethod?: 'cash' | 'transfer' | 'card' | string;
  requirePin?: boolean;
  pinDigits?: string[];
  isPinError?: boolean;
  onPinChange?: (digits: string[]) => void;
  progressPercent?: number;
  waitingTimeText?: string;
  isCourtesyExpired?: boolean;
  isLoading?: boolean;
  onArrived?: () => void;
  onStartTrip?: () => void;
  onCompleteTrip?: () => void;
  onCancel?: () => void;
  onCall?: () => void;
  onChat?: () => void;
  onOpenPinModal?: () => void;
  onShareTrip?: () => void;
  onConfirmCompleted?: () => void;
  ratingScore?: number;
  onRatingScoreChange?: (score: number) => void;
  bottomInset?: number;
}

// ============================================================================
// SUB-COMPONENTES MINIMALISTAS (SIN TARJETAS ANIDADAS)
// ============================================================================

interface StatusBadgeProps {
  label: string;
  variant?: 'gold' | 'emerald' | 'rose' | 'white';
  pulse?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  variant = 'gold',
  pulse = true,
}) => {
  const dotClasses = {
    white: 'bg-white',
    gold: 'bg-gold',
    emerald: 'bg-emerald-400',
    rose: 'bg-rose-400',
  }[variant];

  const textClasses = {
    white: 'text-white/90',
    gold: 'text-gold',
    emerald: 'text-emerald-400',
    rose: 'text-rose-400',
  }[variant];

  return (
    <View className="flex-row items-center" accessibilityRole="text">
      {pulse && <View className={`w-2 h-2 rounded-full mr-2 ${dotClasses}`} />}
      <Text className={`font-montserrat-semibold text-[11px] tracking-widest uppercase ${textClasses}`}>
        {label}
      </Text>
    </View>
  );
};

interface PassengerProfileRowProps {
  name: string;
  avatarUrl?: string | null;
  rating?: string | number;
  phone?: string;
  preferences?: string[];
  onCall?: () => void;
  onChat?: () => void;
}

export const PassengerProfileRow: React.FC<PassengerProfileRowProps> = ({
  name,
  avatarUrl,
  rating = '5.0',
  phone,
  preferences = [],
  onCall,
  onChat,
}) => {
  const avatarLetter = (name || 'P').charAt(0).toUpperCase();

  const handleCall = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onCall) {
      onCall();
    } else {
      void openPhoneDialer(phone, 'el pasajero');
    }
  };

  const handleChat = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChat?.();
  };

  return (
    <View>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 mr-3">
          <View className="mr-3">
            <MetallicAvatarRing size={48} active={true}>
              <ProfileAvatarImage
                avatarUrl={avatarUrl}
                initials={avatarLetter}
                initialsClassName="font-montserrat-bold text-base text-platinum"
              />
            </MetallicAvatarRing>
          </View>

          <View className="flex-1">
            <Text numberOfLines={1} className="font-montserrat-bold text-[17px] text-platinum">
              {name}
            </Text>
            <View className="flex-row items-center mt-0.5">
              <Ionicons name="star" size={12} color={THEME_COLORS.gold} />
              <Text
                className="font-montserrat-semibold text-xs text-gold ml-1"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {rating}
              </Text>
              <Text numberOfLines={1} className="font-montserrat text-xs text-ash ml-1.5 flex-1">
                · Pasajero VIP
              </Text>
            </View>
          </View>
        </View>

        <View className="flex-row items-center gap-2.5">
          {onChat && (
            <TouchableOpacity
              onPress={handleChat}
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Chatear con el pasajero"
              className="w-11 h-11 rounded-full bg-field border border-charcoal items-center justify-center active:opacity-80"
            >
              <Ionicons name="chatbubble-outline" size={18} color={THEME_COLORS.platinum} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={handleCall}
            activeOpacity={0.8}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Llamar al pasajero"
            className="w-11 h-11 rounded-full bg-gold items-center justify-center overflow-hidden active:opacity-85"
          >
            <VisualGradient tone="electrum" />
            <Ionicons name="call-outline" size={18} color={THEME_COLORS.obsidian} />
          </TouchableOpacity>
        </View>
      </View>

      <TripPreferencesRow preferences={preferences} variant="detail" className="mt-2.5" />
    </View>
  );
};

interface RouteAddressRowProps {
  type: 'pickup' | 'dropoff';
  address: string;
  subtitle?: string;
  isSingleLine?: boolean;
}

export const RouteAddressRow: React.FC<RouteAddressRowProps> = ({
  type,
  address,
  subtitle,
  isSingleLine = false,
}) => {
  const isPickup = type === 'pickup';

  return (
    <View className="flex-row items-start">
      <View className="w-5 items-center pt-1 mr-2.5">
        {isPickup ? (
          <View className="w-2.5 h-2.5 rounded-full bg-success" />
        ) : (
          <View className="w-2.5 h-2.5 rounded-full bg-gold" />
        )}
      </View>

      <View className="flex-1">
        <Text className="font-montserrat-semibold text-[10px] text-ash uppercase tracking-[1.3px] mb-0.5">
          {isPickup ? 'PUNTO DE RETIRO' : 'DESTINO'}
        </Text>
        <Text
          numberOfLines={isSingleLine ? 1 : 2}
          className="font-montserrat-medium text-sm text-platinum leading-5"
        >
          {address || (isPickup ? 'Punto de encuentro' : 'Destino fijado')}
        </Text>
        {subtitle && (
          <Text numberOfLines={1} className="font-montserrat text-xs text-ash mt-0.5">
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
};

interface FareReceiptWidgetProps {
  amount: number;
  earningsAmount?: number;
  paymentMethod?: string;
  ratingScore?: number;
  onRatingScoreChange?: (score: number) => void;
}

export const FareReceiptWidget: React.FC<FareReceiptWidgetProps> = ({
  amount,
  earningsAmount,
  paymentMethod = 'cash',
  ratingScore = 5,
  onRatingScoreChange,
}) => {
  const methodInfo = getPaymentMethodInfo(paymentMethod);
  const netEarnings = earningsAmount ?? Math.round(amount * 0.8);

  return (
    <View className="w-full">
      <View className="flex-row items-start justify-between">
        <View className="flex-1 mr-3">
          <Text className="font-montserrat-medium text-xs text-white/50 mb-1">
            {methodInfo.isCash ? 'Total a cobrar' : 'Valor del servicio'}
          </Text>
          <Text
            className="font-montserrat-bold text-4xl text-white tracking-tight"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            ${amount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
          </Text>
          <Text
            className="font-montserrat-medium text-xs text-gold mt-1"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            Ganancia neta: ${netEarnings.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5 pt-1">
          <Ionicons
            name={methodInfo.icon}
            size={15}
            color={methodInfo.isCash ? '#34D399' : THEME_COLORS.gold}
          />
          <Text
            className={`font-montserrat-semibold text-xs ${
              methodInfo.isCash ? 'text-emerald-400' : 'text-gold'
            }`}
          >
            {methodInfo.label}
          </Text>
        </View>
      </View>

      <MetallicDivider tone="mineral" className="my-4" />

      <View className="items-center">
        <Text className="font-montserrat-medium text-xs text-white/60 mb-2">
          Calificá al pasajero
        </Text>
        <View className="flex-row gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity
              key={star}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onRatingScoreChange?.(star);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`Calificar con ${star} estrellas`}
              className="w-11 h-11 items-center justify-center"
            >
              <Ionicons
                name={star <= (ratingScore || 5) ? 'star' : 'star-outline'}
                size={26}
                color={THEME_COLORS.gold}
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

// ============================================================================
// COMPONENTE PRINCIPAL: RideCard
// ============================================================================

export const RideCard: React.FC<RideCardProps> = ({
  status,
  trip,
  etaText,
  distanceText,
  speedKmh,
  serviceTierBadge,
  isStandardShortestRoute = false,
  estimatedDistanceLabel,
  onOpenExternalGps,
  passengerName,
  passengerAvatarUrl,
  passengerRating = '5.0',
  passengerPhone,
  passengerPreferences = [],
  pickupAddress,
  dropoffAddress,
  stops,
  fareAmount = 0,
  earningsAmount,
  paymentMethod = 'cash',
  requirePin = false,
  pinDigits = ['', '', '', ''],
  waitingTimeText = '00:00',
  isCourtesyExpired = false,
  isLoading = false,
  onArrived,
  onStartTrip,
  onCompleteTrip,
  onCancel,
  onCall,
  onChat,
  onOpenPinModal,
  onConfirmCompleted,
  ratingScore = 5,
  onRatingScoreChange,
  bottomInset,
}) => {
  const insets = useSafeAreaInsets();
  const effectiveBottomInset = bottomInset ?? insets.bottom;
  const theme = getTripOfferTheme(true);

  const displayName = passengerName || trip?.passenger?.fullName || 'Pasajero Ejecutivo';
  const displayAvatarUrl = passengerAvatarUrl ?? getPassengerAvatarUrl(trip?.passenger);
  const displayRating = passengerRating || trip?.passenger?.rating || '5.0';
  const displayPhone = passengerPhone || trip?.passenger?.phone || '';
  const displayPickup = pickupAddress || trip?.pickup?.address || 'Punto de encuentro';
  const displayDropoff = dropoffAddress || trip?.dropoff?.address || 'Destino fijado';
  const displayStops = stops ?? trip?.stops ?? [];
  const displayEta = etaText || (trip?.pickup?.etaMinutes ? `~${trip.pickup.etaMinutes} min` : null);
  const displayDistance = distanceText || null;
  const displayFare = fareAmount || Number(trip?.final_fare || trip?.estimated_fare || 0);
  const isPinRequired = requirePin ?? trip?.require_pin ?? false;

  const [isFinishActionExpanded, setIsFinishActionExpanded] = useState(false);

  const isPinComplete = pinDigits.every((d) => d.length > 0);
  const canStart = !isPinRequired || isPinComplete;

  const telemetryText = [displayEta, displayDistance].filter(Boolean).join(' · ');

  const isCompactInProgress = status === 'IN_PROGRESS';

  return (
    <MineralSurface
      tone="sheet"
      accent="gold"
      className="w-full rounded-t-[28px] border-b-0 px-5 pt-3"
      style={{ paddingBottom: Math.max(effectiveBottomInset, 14) }}
      accessible={true}
      accessibilityRole="summary"
    >
      {/* Handle sutil */}
      <View className="w-11 h-1 rounded-full bg-charcoal self-center mb-3" />

      {/* Header compacto (omitido en IN_PROGRESS para mantener la barra mínima) */}
      {!isCompactInProgress && (
        <>
          <View className="flex-row items-center justify-between">
            <View className="flex-1 items-start mr-2">
              {status === 'SEARCHING' && (
                <StatusBadge label="Buscando viaje" variant="gold" pulse={false} />
              )}
              {status === 'DRIVER_ASSIGNED' && (
                <StatusBadge label="En camino al retiro" variant="gold" pulse={false} />
              )}
              {status === 'ARRIVING' && (
                <StatusBadge
                  label={isCourtesyExpired ? 'Tiempo tarifado' : 'En punto de retiro'}
                  variant={isCourtesyExpired ? 'rose' : 'emerald'}
                  pulse={false}
                />
              )}
              {status === 'COMPLETED' && (
                <StatusBadge label="Servicio finalizado" variant="gold" pulse={false} />
              )}
            </View>

            {telemetryText.length > 0 && status !== 'COMPLETED' && (
              <Text
                className="font-montserrat-medium text-[13px] text-ash"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {telemetryText}
              </Text>
            )}
          </View>

          {serviceTierBadge && status !== 'COMPLETED' && (
            <View className="flex-row items-center justify-between mt-2">
              <View
                className={`flex-row items-center px-2.5 py-1 rounded-full border ${
                  isStandardShortestRoute
                    ? 'bg-emerald-500/12 border-emerald-400/35'
                    : 'bg-gold/12 border-gold/35'
                }`}
              >
                <Ionicons
                  name={isStandardShortestRoute ? 'trail-sign-outline' : 'flash-outline'}
                  size={12}
                  color={isStandardShortestRoute ? '#34D399' : THEME_COLORS.gold}
                />
                <Text
                  className={`font-montserrat-semibold text-[11px] ml-1.5 ${
                    isStandardShortestRoute ? 'text-emerald-300' : 'text-gold'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {serviceTierBadge}
                  {estimatedDistanceLabel ? ` · ${estimatedDistanceLabel}` : ''}
                </Text>
              </View>

              {onOpenExternalGps && status === 'DRIVER_ASSIGNED' && (
                <TouchableOpacity
                  onPress={onOpenExternalGps}
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir navegación externa en Google Maps o Waze"
                  className="flex-row items-center px-3 py-1 rounded-full bg-field border border-charcoal"
                >
                  <Ionicons name="navigate-outline" size={13} color={THEME_COLORS.gold} />
                  <Text className="font-montserrat-semibold text-[11px] text-platinum ml-1">
                    GPS
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Divisor dorado con degradé */}
          <MetallicDivider tone="gold" className="my-3.5" />
        </>
      )}

      {/* ESTADO 1: SEARCHING */}
      {status === 'SEARCHING' && (
        <View className="w-full">
          <View className="flex-row items-center mb-3">
            <ActivityIndicator size="small" color={THEME_COLORS.gold} />
            <Text className="font-montserrat-medium text-xs text-white/70 ml-3 flex-1">
              Buscando solicitudes en tu zona...
            </Text>
          </View>

          <RouteAddressRow
            type="pickup"
            address={displayPickup}
            subtitle="Zona de cobertura activa"
            isSingleLine
          />

          <TouchableOpacity
            onPress={onCancel}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Pausar conexión"
            className="w-full h-[48px] rounded-2xl bg-white/[0.08] items-center justify-center mt-3.5 active:bg-white/15"
          >
            <Text className="font-montserrat-semibold text-sm text-white">
              Pausar conexión
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ESTADO 2: DRIVER_ASSIGNED (En camino al retiro) */}
      {status === 'DRIVER_ASSIGNED' && (
        <View className="w-full">
          <PassengerProfileRow
            name={displayName}
            avatarUrl={displayAvatarUrl}
            rating={displayRating}
            phone={displayPhone}
            preferences={passengerPreferences}
            onCall={onCall}
            onChat={onChat}
          />

          <MetallicDivider tone="mineral" className="my-2.5" />

          <RouteAddressRow type="pickup" address={displayPickup} isSingleLine />

          {displayStops.length > 0 && (
            <View className="mt-2 pl-7 gap-1">
              {displayStops.map((stop, idx) => (
                <View key={`${stop.latitude}-${stop.longitude}-${idx}`} className="flex-row items-center">
                  <View className="w-4 h-4 rounded-full bg-amber-500/20 items-center justify-center mr-2">
                    <Text className="font-montserrat-bold text-[9px] text-amber-300">
                      {idx + 1}
                    </Text>
                  </View>
                  <Text numberOfLines={1} className="font-montserrat text-xs text-white/65 flex-1">
                    {stop.address || `Parada ${idx + 1}`}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View className="w-full mt-4">
            <Button
              label={isLoading ? 'Notificando llegada...' : 'Llegué al punto de retiro'}
              variant="primary"
              isLoading={isLoading}
              accessibilityLabel="Notificar llegada al punto de retiro"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onArrived?.();
              }}
            />

            {onCancel && (
              <TouchableOpacity
                onPress={onCancel}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Cancelar viaje asignado"
                className="min-h-[44px] items-center justify-center mt-1"
              >
                <Text className="font-montserrat-semibold text-sm text-danger">
                  Cancelar viaje
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* ESTADO 3: ARRIVING (En punto de retiro) */}
      {status === 'ARRIVING' && (
        <View className="w-full">
          <PassengerProfileRow
            name={displayName}
            avatarUrl={displayAvatarUrl}
            rating={displayRating}
            phone={displayPhone}
            preferences={passengerPreferences}
            onCall={onCall}
            onChat={onChat}
          />

          <MetallicDivider tone="mineral" className="my-2.5" />

          {/* Cronómetro de cortesía inline */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Ionicons
                name="time-outline"
                size={16}
                color={isCourtesyExpired ? '#F43F5E' : THEME_COLORS.gold}
              />
              <Text
                className={`font-montserrat-medium text-xs ml-2 ${
                  isCourtesyExpired ? 'text-rose-400' : 'text-white/70'
                }`}
              >
                {isCourtesyExpired ? 'Tiempo tarifado por espera' : 'Espera de cortesía'}
              </Text>
            </View>
            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className={`font-montserrat-semibold text-sm ${
                isCourtesyExpired ? 'text-rose-400' : 'text-white'
              }`}
            >
              {waitingTimeText}
            </Text>
          </View>

          {/* PIN de seguridad */}
          {isPinRequired && (
            <>
              <MetallicDivider tone="mineral" className="my-2.5" />
              <TouchableOpacity
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onOpenPinModal?.();
                }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Ingresar PIN de seguridad del viaje"
                className="flex-row items-center justify-between min-h-[44px]"
              >
                <View className="flex-row items-center flex-1 mr-2">
                  <Ionicons
                    name={isPinComplete ? 'shield-checkmark-outline' : 'keypad-outline'}
                    size={17}
                    color={isPinComplete ? '#34D399' : THEME_COLORS.gold}
                    style={{ marginRight: 10 }}
                  />
                  <Text
                    className="font-montserrat-medium text-sm text-white"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {isPinComplete
                      ? `PIN verificado (${pinDigits.join(' ')})`
                      : 'PIN de seguridad requerido'}
                  </Text>
                </View>

                <Text className="font-montserrat-semibold text-xs text-gold">
                  {isPinComplete ? 'Cambiar' : 'Ingresar'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <View className="w-full mt-3">
            <Button
              label={canStart ? 'Iniciar viaje' : 'Ingresar PIN para iniciar'}
              variant={canStart ? 'primary' : 'outline'}
              isLoading={isLoading}
              accessibilityLabel={
                canStart
                  ? 'Iniciar viaje con pasajero a bordo'
                  : 'Ingresar PIN para iniciar viaje'
              }
              onPress={() => {
                if (!canStart) {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  onOpenPinModal?.();
                  return;
                }
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onStartTrip?.();
              }}
            />

            {isPinRequired && !isPinComplete && (
              <Text className="font-montserrat text-[11px] text-ash text-center mt-2">
                El destino se habilitará al validar el PIN del pasajero.
              </Text>
            )}

            {onCancel && (
              <TouchableOpacity
                onPress={onCancel}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Cancelar viaje o reportar pasajero ausente"
                className="min-h-[44px] items-center justify-center mt-1"
              >
                <Text className="font-montserrat-semibold text-xs text-danger">
                  Cancelar / Pasajero ausente
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* ESTADO 4: IN_PROGRESS — compacto para priorizar el mapa, datos grandes centrados y tap para finalizar */}
      {status === 'IN_PROGRESS' && (
        <View className="w-full">
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsFinishActionExpanded((prev) => !prev);
            }}
            accessibilityRole="button"
            accessibilityLabel={
              isFinishActionExpanded
                ? 'Ocultar control para finalizar viaje'
                : 'Tocar para mostrar control y finalizar viaje'
            }
            className="w-full"
          >
            {/* Fila superior ultra compacta: estado + tarifa + velocidad integrada */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-2 h-2 rounded-full bg-emerald-400 mr-1.5" />
                <Text
                  numberOfLines={1}
                  className={`font-montserrat-semibold text-[10px] uppercase tracking-[1.1px] ${
                    serviceTierBadge
                      ? isStandardShortestRoute
                        ? 'text-emerald-300'
                        : 'text-gold'
                      : 'text-emerald-400'
                  }`}
                >
                  {serviceTierBadge || 'En curso'}
                </Text>
              </View>

              <View className="flex-row items-center gap-1.5">
                {onOpenExternalGps && (
                  <TouchableOpacity
                    onPress={onOpenExternalGps}
                    activeOpacity={0.75}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Abrir navegación externa en Google Maps o Waze"
                    className="flex-row items-center px-2.5 py-0.5 rounded-full bg-field border border-charcoal"
                  >
                    <Ionicons name="navigate-outline" size={12} color={THEME_COLORS.gold} />
                    <Text className="font-montserrat-semibold text-[10px] text-platinum ml-1">
                      GPS
                    </Text>
                  </TouchableOpacity>
                )}

                {typeof speedKmh === 'number' && (
                  <View className="flex-row items-baseline px-2 py-0.5 rounded-full bg-field border border-charcoal">
                    <Text
                      className="font-montserrat-bold text-[11px] text-platinum"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {speedKmh}
                    </Text>
                    <Text className="font-montserrat-medium text-[9px] text-ash ml-0.5">
                      km/h
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Bloque central GRANDE: tiempo + distancia + destino */}
            <View className="items-center pt-1 pb-1.5">
              <View className="flex-row items-baseline justify-center">
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="font-display text-[30px] leading-[34px] tracking-tight text-white"
                  numberOfLines={1}
                >
                  {displayEta ? displayEta : 'En curso'}
                </Text>
                {displayDistance ? (
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="font-montserrat-bold text-lg text-platinum/80 ml-2"
                    numberOfLines={1}
                  >
                    · {displayDistance}
                  </Text>
                ) : null}
              </View>

              <Text
                numberOfLines={1}
                className="font-montserrat-medium text-xs text-ash mt-0.5 text-center px-3"
              >
                {displayStops.length > 0
                  ? `${displayStops.length} ${displayStops.length === 1 ? 'parada' : 'paradas'} · ${displayDropoff}`
                  : displayDropoff}
              </Text>
            </View>

            {/* Indicador sutil de que al tocar se despliega finalizar */}
            <View className="flex-row items-center justify-center pt-0.5">
              <Ionicons
                name={isFinishActionExpanded ? 'chevron-down' : 'chevron-up'}
                size={13}
                color={THEME_COLORS.gold}
              />
              <Text className="font-montserrat-semibold text-[11px] text-gold/90 ml-1">
                {isFinishActionExpanded ? 'Ocultar' : 'Tocá para finalizar viaje'}
              </Text>
            </View>
          </TouchableOpacity>

          {isFinishActionExpanded && (
            <View className="w-full mt-2.5 pt-2.5 border-t border-white/[0.07]">
              {displayStops.length > 0 && (
                <View className="mb-2.5 gap-1">
                  {displayStops.map((stop, idx) => (
                    <View
                      key={`${stop.latitude}-${stop.longitude}-${idx}`}
                      className="flex-row items-center"
                    >
                      <View className="w-4 h-4 rounded-full bg-amber-500/20 items-center justify-center mr-2">
                        <Text className="font-montserrat-bold text-[9px] text-amber-300">
                          {idx + 1}
                        </Text>
                      </View>
                      <Text numberOfLines={1} className="font-montserrat text-xs text-white/75 flex-1">
                        {stop.address || `Parada ${idx + 1}`}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <SlideToComplete
                theme={theme}
                onComplete={() => {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  onCompleteTrip?.();
                }}
                isLoading={isLoading}
                label="DESLIZAR PARA FINALIZAR"
                loadingLabel="FINALIZANDO VIAJE..."
              />

              {onCancel && (
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onCancel();
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar viaje en curso"
                  className="min-h-[44px] items-center justify-center mt-1.5"
                >
                  <Text className="font-montserrat-semibold text-sm text-danger">
                    Cancelar viaje
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}

      {/* ESTADO 5: COMPLETED */}
      {status === 'COMPLETED' && (
        <View className="w-full">
          <FareReceiptWidget
            amount={displayFare}
            earningsAmount={earningsAmount ?? trip?.driver_earnings}
            paymentMethod={paymentMethod}
            ratingScore={ratingScore}
            onRatingScoreChange={onRatingScoreChange}
          />

          <MetallicDivider tone="mineral" className="my-4" />

          <RouteAddressRow
            type="dropoff"
            address={displayDropoff}
            subtitle="Viaje completado"
            isSingleLine
          />

          <View className="w-full mt-5">
            <Button
              label="Confirmar y finalizar"
              variant="primary"
              accessibilityLabel="Confirmar y volver al mapa"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onConfirmCompleted?.();
              }}
            />
          </View>
        </View>
      )}
    </MineralSurface>
  );
};
