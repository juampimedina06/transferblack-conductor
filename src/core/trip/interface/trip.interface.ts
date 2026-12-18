import type { TripRedZoneAlertSnapshot } from '@/core/safety/redZones/redZones.interface';

export interface TripFareDetails {
  netEarnings: number;
  totalFare: number;
  commission: number;
  currency: string;
  paymentMethod: string;
}

export interface TripPickupDetails {
  address: string;
  subtitle?: string | null;
  latitude?: number;
  longitude?: number;
  etaMinutes: number;
  distanceKm?: number | null;
}

export interface TripDropoffDetails {
  address: string;
  subtitle?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  durationMinutes: number;
}

export interface TripStopPoint {
  address: string;
  subtitle?: string | null;
  latitude: number;
  longitude: number;
}

export interface TripServiceTypeInfo {
  code: string;
  name: string;
}

export interface NavigationWaypoint {
  latitude: number;
  longitude: number;
}

export interface TripPassengerDetails {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  phone_e164?: string | null;
  avatarUrl?: string | null;
  avatar_url?: string | null;
  rating: number;
  completedTrips?: number;
  category: string;
  preferences: string[];
}

export interface TripOfferPayload {
  tripId: string;
  offerId: string;
  ttlSeconds: number;
  expiresAt?: string | null;
  bookingType?: 'immediate' | 'scheduled' | string;
  scheduledAt?: string | null;
  fare: TripFareDetails;
  pickup: TripPickupDetails;
  dropoff: TripDropoffDetails;
  stops?: TripStopPoint[];
  passenger: TripPassengerDetails;
  routeGeometry?: any;
  serviceType?: TripServiceTypeInfo | null;
  estimatedDistanceMeters?: number | null;
  navigationWaypoints?: NavigationWaypoint[];
  require_pin?: boolean;
  boarding_pin?: string | null;
  third_party?: {
    name: string;
    phone_e164: string;
    email?: string | null;
  };
  chat?: {
    coordinator_user_id: string;
    coordinator_name: string;
    coordinator_role: 'passenger' | 'requester';
    passenger_user_id: string | null;
    is_third_party_trip: boolean;
    third_party?: {
      name: string;
      phone_e164: string;
    } | null;
  };
  passengerRating?: {
    average: number;
    count: number;
  };
  redZoneAlert?: TripRedZoneAlertSnapshot | null;
}

export interface DriverScheduledTripPoint {
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export interface DriverScheduledTripPassenger {
  id: string | null;
  firstName: string | null;
  phone: string | null;
}

export interface DriverScheduledTrip {
  id: string;
  code: string;
  status: string;
  bookingType: string;
  scheduledAt: string;
  origin: DriverScheduledTripPoint | null;
  destination: DriverScheduledTripPoint | null;
  passenger: DriverScheduledTripPassenger | null;
  thirdPartyName?: string | null;
  thirdPartyPhone?: string | null;
  fare: number;
  netEarnings: number;
  currency: string;
  isRecurring: boolean;
}

export interface DriverScheduledTripsResponse {
  status: string;
  data: {
    trips: DriverScheduledTrip[];
  };
}

export interface AcceptOfferInput {
  vehicle_id: string;
  latitude: number;
  longitude: number;
}

export interface AcceptOfferResponse {
  tripId: string;
  driverId: string;
}

export interface Trip {
  id: string;
  public_code: string;
  status: 'draft' | 'assigned' | 'driver_arriving' | 'driver_arrived' | 'in_progress' | 'completed' | 'cancelled';
  service_type_id: string;
  payment_method: string;
  driver_id: string;
  vehicle_id: string;
  estimated_fare: string;
  final_fare: string;
  debt_charged_amount?: string | number | null;
  tolls_amount?: number | string | null;
  commission?: number | string | null;
  platform_fee?: number | string | null;
  driver_earnings?: number;
  fare_details?: TripFareDetails;
  currency: string;
  confirmed_at: string;
  assigned_at: string;
  driver_arrived_at: string;
  started_at: string;
  finished_at: string;
  cancelled_at: string;
  cancellation_reason_code?: string;
  actual_distance_m?: number | null;
  actual_duration_s?: number | null;
  ended_early?: boolean;
  cancellation_penalty_amount?: string | null;
  cancelled_by_role?: 'passenger' | 'driver' | 'admin' | 'system' | null;
  third_party?: {
    name: string;
    phone_e164: string;
    email: string;
  };
  chat?: {
    coordinator_user_id: string;
    coordinator_name: string;
    coordinator_role: 'passenger' | 'requester';
    passenger_user_id: string;
    is_third_party_trip: boolean;
    third_party?: {
      name: string;
      phone_e164: string;
    };
  };
  require_pin?: boolean;
  boarding_pin?: string | null;
  pickup?: TripPickupDetails;
  dropoff?: TripDropoffDetails;
  stops?: TripStopPoint[];
  routeGeometry?: any;
  serviceType?: TripServiceTypeInfo | null;
  estimatedDistanceMeters?: number | null;
  navigationWaypoints?: NavigationWaypoint[];
  preferences?: string[];
  passenger?: TripPassengerDetails;
  thirdPartyName?: string | null;
  thirdPartyPhone?: string | null;
  passengerRating?: {
    average: number;
    count: number;
  };
  redZoneAlert?: TripRedZoneAlertSnapshot | null;
}

export interface DriverLocationInput {
  latitude: number;
  longitude: number;
}

export interface StartTripInput {
  boarding_pin?: string;
}

export interface DriverCancelInput {
  reason_code: string;
  notes?: string;
  latitude: number;
  longitude: number;
}

export type CancellationSettlementMode =
  | 'mercado_pago_partial_refund'
  | 'mercado_pago_full_refund'
  | 'cash_passenger_debt'
  | 'corporate_charge'
  | 'none';

export interface TripCancellationPreview {
  cancellable: boolean;
  penalty_amount: string;
  refund_amount: string;
  debt_amount: string;
  company_charge_amount: string;
  driver_compensation_amount: string;
  settlement_mode: CancellationSettlementMode;
  actual_distance_m: number | null;
  actual_duration_s: number | null;
  estimated_distance_m: number;
  estimated_fare: string | null;
  currency: string;
  policy_code: string;
  refund_mode: string;
  auto_refund_window_ends_at: string | null;
}

export interface EarlyCancellationSettlementSummary {
  tripId: string;
  publicCode?: string | null;
  cancelledByRole: 'driver' | 'passenger' | 'admin' | 'system';
  isCash: boolean;
  paymentMethodLabel: string;
  actualDistanceMeters: number | null;
  proportionalFareAmount: number;
  driverCompensationAmount: number;
  currency: string;
  passengerName?: string | null;
}

export interface TripResponse {
  data: Trip;
}

/**
 * Error de API que conserva el status y el codigo del backend. Las actions
 * lanzan `Error` pelado, y el status se perdia: los `catch` que comparaban
 * `err.response.status` nunca se cumplian porque el `Error` recien creado no
 * arrastra la respuesta de axios.
 */
export class TripRequestError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'TripRequestError';
    this.status = status;
    this.code = code;
  }
}

export interface ActiveTripPassengerSummary {
  id: string | null;
  firstName: string;
  phone: string;
  avatarUrl?: string | null;
  avatar_url?: string | null;
}

export interface ActiveTripLocationSummary {
  address: string;
  latitude: number;
  longitude: number;
}

export interface ActiveTripSummary {
  id: string;
  code: string;
  status: 'assigned' | 'driver_arriving' | 'driver_arrived' | 'in_progress';
  origin: ActiveTripLocationSummary;
  stops?: TripStopPoint[];
  destination: ActiveTripLocationSummary;
  passenger: ActiveTripPassengerSummary;
  fare: number;
  startedAt: string | null;
  paymentMethod: string;
  isVoucher?: boolean;
  serviceType?: TripServiceTypeInfo | null;
  estimatedDistanceMeters?: number | null;
  routeGeometry?: unknown;
  navigationWaypoints?: NavigationWaypoint[];
}

export interface ActiveTripResponse {
  status: string;
  data: {
    trip: ActiveTripSummary | null;
  };
}

export interface PendingDriverOffersData {
  offers: TripOfferPayload[];
  serverNow: string;
}

export interface PendingDriverOffersResponse {
  status: 'success';
  data: PendingDriverOffersData;
}

export interface PaymentMethodInfo {
  label: string;
  icon: 'cash-outline' | 'card-outline' | 'business-outline';
  isCash: boolean;
}

export const getPassengerAvatarUrl = (
  passenger?: { avatarUrl?: string | null; avatar_url?: string | null } | null
): string | null => {
  const raw = passenger?.avatarUrl ?? passenger?.avatar_url;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const getPaymentMethodInfo = (method?: string | null): PaymentMethodInfo => {
  const m = method?.toLowerCase().trim() || '';
  if (m === 'cash' || m === 'efectivo') {
    return { label: 'Efectivo', icon: 'cash-outline', isCash: true };
  }
  if (m === 'voucher' || m === 'corporate_voucher') {
    return { label: 'Voucher Corporativo', icon: 'business-outline', isCash: false };
  }
  if (m === 'corporate' || m === 'corporativo') {
    return { label: 'Corporativo', icon: 'business-outline', isCash: false };
  }
  if (m === 'mercado_pago' || m === 'mercadopago' || m === 'mp') {
    return { label: 'Mercado Pago', icon: 'card-outline', isCash: false };
  }
  if (m === 'wallet' || m === 'billetera') {
    return { label: 'Billetera', icon: 'card-outline', isCash: false };
  }
  return { label: 'Tarjeta', icon: 'card-outline', isCash: false };
};

export interface PickupApproachEstimate {
  etaMinutes: number;
  distanceKm: number | null;
}

/**
 * Estima distancia y tiempo de llegada desde la ubicación actual del conductor
 * hasta el punto de retiro cuando el backend no envía `pickup.distanceKm`.
 */
export const calculatePickupApproach = (
  driverLat?: number | null,
  driverLng?: number | null,
  pickupLat?: number | null,
  pickupLng?: number | null,
  backendDistanceKm?: number | null,
  fallbackEtaMinutes?: number | null
): PickupApproachEstimate => {
  if (typeof backendDistanceKm === 'number' && Number.isFinite(backendDistanceKm) && backendDistanceKm > 0) {
    const roundedDist = Number(backendDistanceKm.toFixed(1));
    const computedEta =
      typeof fallbackEtaMinutes === 'number' && fallbackEtaMinutes > 0
        ? Math.round(fallbackEtaMinutes)
        : Math.max(1, Math.ceil((roundedDist / 25) * 60));
    return { etaMinutes: computedEta, distanceKm: roundedDist };
  }

  if (
    driverLat != null &&
    driverLng != null &&
    pickupLat != null &&
    pickupLng != null &&
    (driverLat !== 0 || driverLng !== 0) &&
    (pickupLat !== 0 || pickupLng !== 0)
  ) {
    const R = 6371;
    const dLat = (pickupLat - driverLat) * (Math.PI / 180);
    const dLon = (pickupLng - driverLng) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(driverLat * (Math.PI / 180)) *
        Math.cos(pickupLat * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const drivingKm = Math.max(0.1, R * c * 1.25);
    // Velocidad urbana promedio ~25 km/h (~2.4 min/km)
    const etaMinutes = Math.max(1, Math.ceil((drivingKm / 25) * 60));
    return {
      etaMinutes,
      distanceKm: Number(drivingKm.toFixed(1)),
    };
  }

  return {
    etaMinutes:
      typeof fallbackEtaMinutes === 'number' && fallbackEtaMinutes > 0
        ? Math.round(fallbackEtaMinutes)
        : 2,
    distanceKm: null,
  };
};

export const calculateTripDistanceKm = (
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null,
  fallbackMinutes?: number | null
): string => {
  if (
    lat1 != null &&
    lon1 != null &&
    lat2 != null &&
    lon2 != null &&
    (lat1 !== 0 || lon1 !== 0) &&
    (lat2 !== 0 || lon2 !== 0)
  ) {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const straightKm = R * c;
    const drivingKm = straightKm * 1.25; // factor urbano promedio
    if (drivingKm >= 0.1) {
      return `${drivingKm.toFixed(1)} km`;
    }
  }
  if (fallbackMinutes && fallbackMinutes > 0) {
    const estimatedKm = Math.max(1, fallbackMinutes * 0.55).toFixed(1);
    return `${estimatedKm} km`;
  }
  return '3.5 km';
};
