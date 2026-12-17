import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';

import { THEME_COLORS } from '../../../core/constants/theme';
import { resolveTripRedZoneAlert } from '../../../core/safety/redZones/redZones.geometry';
import {
  TripOfferPayload,
  calculatePickupApproach,
  calculateTripDistanceKm,
  getPassengerAvatarUrl,
  getPaymentMethodInfo,
} from '../../../core/trip/interface/trip.interface';
import { resolveTripServiceTier } from '../../../core/trip/utils/tripServiceTier';
import { useLocationStore } from '../../maps/store/useLocationStore';
import { useRedZonesFeed } from '../../safety/hooks/useRedZonesFeed';
import { useOfferTimer } from '../../trip/hooks/useOfferTimer';
import { ProfileAvatarImage } from '../profile/ProfileAvatarImage';
import { RedZoneAlertBanner } from '../safety/RedZoneAlertBanner';
import { MetallicAvatarRing } from '../ui/MetallicAvatarRing';
import { MetallicDivider } from '../ui/MetallicDivider';
import { MineralSurface } from '../ui/MineralSurface';
import { StatusPill } from '../ui/StatusPill';
import { VisualGradient } from '../ui/VisualGradient';
import { AppleIntelligenceOfferAura } from './ui/AppleIntelligenceOfferAura';
import { TripPreferencesRow } from './ui/TripPreferencesRow';

export interface TripOfferCardProps {
  offer: TripOfferPayload;
  queueCount?: number;
  onAccept: () => void;
  onReject: () => void;
  isAccepting?: boolean;
  onHeightChange?: (height: number) => void;
  bottomInset?: number;
  isLoading?: boolean;
}

/**
 * Hoja inferior de solicitud de viaje (TransferBlack VIP):
 * Contenedor único sin efecto caja, foco en ganancia neta, línea de tiempo integrada
 * y botón de aceptación con barra de progreso de cuenta regresiva.
 */
export const TripOfferCard: React.FC<TripOfferCardProps> = ({
  offer,
  queueCount = 0,
  onAccept,
  onReject,
  isAccepting = false,
  onHeightChange,
  bottomInset = 16,
  isLoading = false,
}) => {
  const reduceMotion = useReducedMotion();
  const driverLocation = useLocationStore((state) => state.lastKnownLocation);
  const { feed: redZonesFeed } = useRedZonesFeed({ enableRealtimeListeners: false });

  const resolvedRedZoneAlert = useMemo(
    () =>
      resolveTripRedZoneAlert({
        backendAlert: offer?.redZoneAlert,
        origin: offer?.pickup,
        destination: offer?.dropoff,
        feed: redZonesFeed,
      }),
    [offer?.dropoff, offer?.pickup, offer?.redZoneAlert, redZonesFeed]
  );

  const ttlSeconds = offer?.ttlSeconds || 30;
  const [secondsLeft, setSecondsLeft] = useState(ttlSeconds);

  const { progress } = useOfferTimer(
    ttlSeconds,
    onReject,
    Boolean(offer && !isLoading),
    offer?.offerId,
    offer?.expiresAt
  );

  useEffect(() => {
    const targetExpiresAtMs = offer?.expiresAt
      ? new Date(offer.expiresAt).getTime()
      : Date.now() + ttlSeconds * 1000;

    const updateSeconds = () => {
      const remainingMs = targetExpiresAtMs - Date.now();
      const sec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft(sec);
    };

    updateSeconds();
    const interval = setInterval(updateSeconds, 1000);
    return () => clearInterval(interval);
  }, [offer?.expiresAt, offer?.offerId, ttlSeconds]);

  const remainingSeconds = secondsLeft;
  const isUrgent = remainingSeconds <= 5;

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [offer?.offerId]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, progress.value)) * 100}%`,
  }));

  const paymentInfo = useMemo(
    () => getPaymentMethodInfo(offer?.fare?.paymentMethod),
    [offer?.fare?.paymentMethod]
  );
  const totalFareAmount = useMemo(
    () => Number(offer?.fare?.totalFare || offer?.fare?.netEarnings || 0),
    [offer?.fare]
  );
  const netEarningsAmount = useMemo(
    () => Number(offer?.fare?.netEarnings || Math.round(totalFareAmount * 0.8)),
    [offer?.fare, totalFareAmount]
  );
  const isCashOffer = paymentInfo.isCash;

  const serviceTier = useMemo(
    () =>
      resolveTripServiceTier({
        serviceType: offer?.serviceType,
        navigationWaypoints: offer?.navigationWaypoints,
        estimatedDistanceMeters: offer?.estimatedDistanceMeters,
      }),
    [offer?.estimatedDistanceMeters, offer?.navigationWaypoints, offer?.serviceType]
  );

  const durationMin = offer?.dropoff?.durationMinutes || 15;
  const tripDistanceKm = useMemo(() => {
    if (serviceTier?.distanceLabel) {
      return serviceTier.distanceLabel;
    }
    return calculateTripDistanceKm(
      offer?.pickup?.latitude,
      offer?.pickup?.longitude,
      offer?.dropoff?.latitude,
      offer?.dropoff?.longitude,
      durationMin
    );
  }, [serviceTier?.distanceLabel, offer?.pickup, offer?.dropoff, durationMin]);

  const pickupApproach = useMemo(
    () =>
      calculatePickupApproach(
        driverLocation?.latitude,
        driverLocation?.longitude,
        offer?.pickup?.latitude,
        offer?.pickup?.longitude,
        offer?.pickup?.distanceKm,
        offer?.pickup?.etaMinutes
      ),
    [
      driverLocation?.latitude,
      driverLocation?.longitude,
      offer?.pickup?.latitude,
      offer?.pickup?.longitude,
      offer?.pickup?.distanceKm,
      offer?.pickup?.etaMinutes,
    ]
  );
  const pickupEta = pickupApproach.etaMinutes;
  const pickupDistance = pickupApproach.distanceKm;

  const isThirdParty = Boolean(offer?.third_party?.name);
  const isScheduledOffer =
    offer?.bookingType === 'scheduled' || Boolean(offer?.scheduledAt);
  const scheduledTimeLabel = (() => {
    if (!offer?.scheduledAt) return null;
    try {
      const d = new Date(offer.scheduledAt);
      if (Number.isNaN(d.getTime())) return null;
      return d.toLocaleTimeString('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } catch {
      return null;
    }
  })();

  const passengerName = isThirdParty
    ? `Viaja: ${offer.third_party?.name}`
    : offer?.passenger?.fullName || 'Pasajero Ejecutivo';
  const passengerInitial = (
    offer?.third_party?.name ||
    offer?.passenger?.fullName ||
    'P'
  )
    .charAt(0)
    .toUpperCase();
  const passengerAvatarUrl = isThirdParty ? null : getPassengerAvatarUrl(offer?.passenger);
  const ratingAvg = offer?.passengerRating?.average ?? offer?.passenger?.rating ?? 5.0;
  const completedTripsCount = offer?.passenger?.completedTrips;
  const passengerPreferences = offer?.passenger?.preferences ?? [];
  const categoryLabel = offer?.passenger?.category || 'VIP';
  const passengerBadgeLabel =
    typeof completedTripsCount === 'number'
      ? completedTripsCount === 0
        ? 'Nuevo'
        : `${completedTripsCount} ${completedTripsCount === 1 ? 'viaje' : 'viajes'}`
      : 'Verificado';

  if (isLoading) {
    return (
      <MineralSurface
        tone="sheet"
        accent="rhodium"
        onLayout={(e) => onHeightChange?.(e.nativeEvent.layout.height)}
        className="absolute bottom-0 left-0 right-0 w-full z-50 rounded-t-[28px] border-b-0 px-5 pt-3"
        style={{ paddingBottom: Math.max(bottomInset, 20) }}
      >
        <View className="w-10 h-1 bg-charcoal rounded-full self-center mb-4" />
        <View className="w-32 h-4 bg-field rounded-md mb-2" />
        <View className="w-48 h-11 bg-field rounded-lg mb-4" />
        <View className="w-full h-14 bg-field rounded-full" />
      </MineralSurface>
    );
  }

  return (
    <>
      {/* Aura perimetral sutil en bordes de pantalla */}
      <AppleIntelligenceOfferAura isUrgent={isUrgent} />

      <Animated.View
        onLayout={(e) => onHeightChange?.(e.nativeEvent.layout.height)}
        entering={reduceMotion ? FadeIn : FadeInDown.duration(220)}
        exiting={reduceMotion ? undefined : FadeOutDown.duration(180)}
        className="absolute bottom-0 left-0 right-0 w-full z-50"
      >
        <MineralSurface
          tone="sheet"
          accent="gold"
          className="w-full rounded-t-[28px] border-b-0 px-5 pt-3"
          style={{ paddingBottom: Math.max(bottomInset, 18) }}
        >
        {/* Handle sutil */}
        <View className="w-11 h-1 rounded-full bg-charcoal self-center mb-3.5" />

        {/* 1. CABECERA FINANCIERA (GANANCIA NETA) + PÍLDORAS A LA DERECHA */}
        <View className="flex-row items-start justify-between">
          <View className="flex-1 mr-3">
            <View className="flex-row items-center flex-wrap gap-1.5 mb-1">
              <Text className="font-montserrat-semibold text-[11px] tracking-[1.4px] text-ash uppercase">
                Ganancia neta
              </Text>
              {isScheduledOffer && (
                <View className="flex-row items-center bg-field border border-charcoal px-2 py-0.5 rounded-full">
                  <Ionicons name="calendar-outline" size={10} color={THEME_COLORS.gold} />
                  <Text
                    className="font-montserrat-semibold text-[10px] text-gold ml-1"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {scheduledTimeLabel ? `Reserva ${scheduledTimeLabel}` : 'Reserva'}
                  </Text>
                </View>
              )}
              {queueCount > 0 && (
                <View className="bg-field border border-charcoal px-2 py-0.5 rounded-full">
                  <Text
                    className="font-montserrat-semibold text-[10px] text-platinum"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    +{queueCount}
                  </Text>
                </View>
              )}
            </View>

            <Text
              className="font-display text-[38px] leading-[44px] text-platinum tracking-tight"
              style={{ fontVariant: ['tabular-nums'] }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              ${netEarningsAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
            </Text>

            {isCashOffer && totalFareAmount > netEarningsAmount && (
              <Text
                className="font-montserrat-semibold text-xs text-success mt-0.5"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                Cobrás en efectivo: ${totalFareAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
              </Text>
            )}

            {serviceTier && (
              <View
                className={`flex-row items-center self-start mt-2 px-2.5 py-1 rounded-full border ${
                  serviceTier.isStandardShortest
                    ? 'bg-emerald-500/12 border-emerald-400/35'
                    : 'bg-gold/12 border-gold/35'
                }`}
              >
                <Ionicons
                  name={serviceTier.isStandardShortest ? 'trail-sign-outline' : 'flash-outline'}
                  size={12}
                  color={serviceTier.isStandardShortest ? '#34D399' : THEME_COLORS.gold}
                />
                <Text
                  className={`font-montserrat-semibold text-[11px] ml-1.5 ${
                    serviceTier.isStandardShortest ? 'text-emerald-300' : 'text-gold'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                  numberOfLines={1}
                >
                  {serviceTier.badgeLabel} · {tripDistanceKm}
                </Text>
              </View>
            )}
          </View>

          <View className="items-end">
            {/* Píldora de método de pago */}
            <StatusPill
              label={paymentInfo.label}
              variant={isCashOffer ? 'emerald' : 'rhodium'}
              className="mb-2"
            />

            {/* Píldora de categoría VIP */}
            <StatusPill
              label={categoryLabel}
              variant="electrum"
              className="mb-1.5"
            />

            {/* Contador de vigencia */}
            <Text
              className="font-montserrat text-[11px] text-ash"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              Vence en{' '}
              <Text className={`font-display ${isUrgent ? 'text-danger' : 'text-gold'}`}>
                {remainingSeconds} s
              </Text>
            </Text>
          </View>
        </View>

        {/* Divisor dorado con degradé */}
        <MetallicDivider tone="gold" className="my-4" />

        {/* Alerta de Zona Roja (si origen o destino caen en zona oficial o comunitaria) */}
        {resolvedRedZoneAlert ? (
          <RedZoneAlertBanner
            alert={resolvedRedZoneAlert}
            triggerKey={offer?.offerId || offer?.tripId}
          />
        ) : null}

        {/* 2. LÍNEA DE TIEMPO VERTICAL UNIFICADA */}
        <View className="mb-4">
          {/* Punto A: Retiro (Verde) */}
          <View className="flex-row items-stretch">
            <View className="w-6 items-center mr-3">
              <View className="w-3.5 h-3.5 rounded-full bg-success mt-1" />
              <View className="w-[1.5px] flex-1 min-h-[24px] bg-charcoal my-1.5" />
            </View>

            <View className="flex-1 pb-3.5">
              <View className="flex-row items-baseline flex-wrap">
                <Text
                  className="font-montserrat-bold text-[15px] text-platinum"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  ~{pickupEta} min
                </Text>
                {pickupDistance != null && (
                  <Text
                    className="font-montserrat text-[13px] text-ash ml-1.5"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    · {pickupDistance} km
                  </Text>
                )}
              </View>
              <Text
                numberOfLines={2}
                className="font-montserrat text-[13px] text-ash leading-5 mt-0.5"
              >
                {offer?.pickup?.address || 'Punto de encuentro fijado'}
              </Text>
            </View>
          </View>

          {/* Paradas intermedias (si existen) */}
          {(offer?.stops ?? []).map((stop, idx) => (
            <View
              key={`${stop.latitude}-${stop.longitude}-${idx}`}
              className="flex-row items-stretch"
            >
              <View className="w-6 items-center mr-3">
                <View className="w-5 h-5 rounded-full bg-field border border-gold/60 items-center justify-center mt-0.5">
                  <Text className="font-montserrat-bold text-[10px] text-gold">
                    {idx + 1}
                  </Text>
                </View>
                <View className="w-[1.5px] flex-1 min-h-[18px] bg-charcoal my-1" />
              </View>

              <View className="flex-1 pb-3">
                <Text className="font-montserrat-semibold text-xs text-ash">
                  Parada {idx + 1}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-montserrat text-[13px] text-platinum mt-0.5"
                >
                  {stop.address || `Parada intermedia ${idx + 1}`}
                </Text>
              </View>
            </View>
          ))}

          {/* Punto B: Destino (Dorado) */}
          <View className="flex-row items-start">
            <View className="w-6 items-center mr-3">
              <View className="w-3.5 h-3.5 rounded-full bg-gold mt-1" />
            </View>

            <View className="flex-1">
              <View className="flex-row items-baseline flex-wrap">
                <Text
                  className="font-montserrat-bold text-[15px] text-platinum"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  ~{durationMin} min
                </Text>
                <Text
                  className="font-montserrat text-[13px] text-ash ml-1.5"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  · {tripDistanceKm}
                </Text>
              </View>
              <Text
                numberOfLines={2}
                className="font-montserrat text-[13px] text-ash leading-5 mt-0.5"
              >
                {offer?.dropoff?.address || 'Destino fijado por el pasajero'}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. PASAJERO */}
        <View className="mb-5">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="mr-3">
                <MetallicAvatarRing size={44} active={true}>
                  <ProfileAvatarImage
                    avatarUrl={passengerAvatarUrl}
                    initials={passengerInitial}
                    initialsClassName="text-platinum font-montserrat-bold text-sm"
                  />
                </MetallicAvatarRing>
              </View>
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="font-montserrat-bold text-[15px] text-platinum"
                >
                  {passengerName}
                </Text>
                <View className="flex-row items-center mt-0.5">
                  <Ionicons name="star" size={12} color={THEME_COLORS.gold} />
                  <Text
                    className="font-montserrat-semibold text-xs text-gold ml-1"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {Number(ratingAvg).toFixed(1).replace('.', ',')}
                  </Text>
                </View>
              </View>
            </View>

            <StatusPill label={passengerBadgeLabel} variant="rhodium" />
          </View>

          <TripPreferencesRow
            preferences={passengerPreferences}
            variant="compact"
            className="mt-2.5"
          />
        </View>

        {/* 4. BOTONES INFERIORES: OMITIR + ACEPTAR VIAJE VIP */}
        <View className="flex-row items-center gap-3">
          <TouchableOpacity
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onReject();
            }}
            disabled={isAccepting}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Omitir oferta de viaje"
            className="flex-[0.38] h-14 rounded-full bg-field border border-charcoal items-center justify-center"
          >
            <Text className="font-montserrat-bold text-[15px] text-platinum">
              Omitir
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onAccept();
            }}
            disabled={isAccepting}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel={`Aceptar viaje VIP por $${netEarningsAmount.toLocaleString('es-AR')} netos, quedan ${remainingSeconds} segundos`}
            accessibilityState={{ disabled: isAccepting }}
            style={{
              elevation: 4,
              shadowColor: THEME_COLORS.gold,
              shadowOpacity: 0.28,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 3 },
            }}
            className="flex-[0.62] h-14 rounded-full border border-gold-bright/50 bg-[#6B5416] items-center justify-center overflow-hidden relative"
          >
            {/* Barra de progreso con degradé metálico electrum (igual a la píldora VIP) */}
            <Animated.View
              pointerEvents="none"
              style={[
                progressFillStyle,
                {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  overflow: 'hidden',
                  backgroundColor: isUrgent ? '#EAB308' : THEME_COLORS.gold,
                },
              ]}
            >
              <VisualGradient tone="electrum" />
            </Animated.View>

            {/* Brillo especular metálico superior (igual a Button primary) */}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 16,
                right: 16,
                height: 1,
                backgroundColor: 'rgba(255, 255, 255, 0.34)',
              }}
            />

            {isAccepting ? (
              <ActivityIndicator color={THEME_COLORS.obsidian} size="small" />
            ) : (
              <Text className="font-display text-[15px] text-obsidian">
                Aceptar viaje VIP
              </Text>
            )}
          </TouchableOpacity>
        </View>
        </MineralSurface>
      </Animated.View>
    </>
  );
};
