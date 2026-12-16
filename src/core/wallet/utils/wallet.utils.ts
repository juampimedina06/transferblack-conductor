import type {
  DriverWalletSummary,
  PayoutRequestStatus,
} from '../interface/wallet.interface';

export const IMMEDIATE_PAYOUT_FEE = 500;
export const MIN_IMMEDIATE_PAYOUT_AMOUNT = 500;

/**
 * Parsea de forma segura un valor monetario aceptando coma decimal (es-AR) y rechazando separadores múltiples o texto inválido.
 */
export const parseMoneySafe = (value: string | number | null | undefined): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value !== 'string') {
    return 0;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return 0;
  }
  const normalized = trimmed.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return 0;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Convierte un monto en pesos a centavos enteros para comparaciones sin errores de punto flotante.
 */
export const toCents = (amount: number): number => {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
};

/**
 * Determina si la hora actual en Argentina (GMT-3) está fuera de la ventana operativa de retiros inmediatos (08:00 a 20:00).
 */
export const isArgentinaOutsideOperatingHours = (date: Date = new Date()): boolean => {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Argentina/Buenos_Aires',
      hour: 'numeric',
      hour12: false,
    });
    const hour = parseInt(formatter.format(date), 10);
    return hour < 8 || hour >= 20;
  } catch {
    // Fallback: Argentina está siempre en UTC-3 sin horario de verano
    const utcHours = date.getUTCHours();
    const argHours = (utcHours - 3 + 24) % 24;
    return argHours < 8 || argHours >= 20;
  }
};

export interface PayoutStatusMeta {
  label: string;
  sublabel: string;
  badgeBg: string;
  badgeBorder: string;
  textColor: string;
  iconColor: string;
  iconName: 'time-outline' | 'hourglass-outline' | 'checkmark-circle-outline' | 'close-circle-outline' | 'ellipse-outline';
  isFailed: boolean;
}

/**
 * Normaliza y devuelve los textos y estilos para cada estado de retiro.
 */
export const getNormalizedPayoutStatusMeta = (status: PayoutRequestStatus): PayoutStatusMeta => {
  switch (status) {
    case 'pending':
    case 'requested':
      return {
        label: 'Pendiente',
        sublabel: 'Saldo reservado',
        badgeBg: 'bg-amber-500/15',
        badgeBorder: 'border-amber-500/40',
        textColor: 'text-amber-400',
        iconColor: '#F59E0B',
        iconName: 'time-outline',
        isFailed: false,
      };
    case 'processing':
    case 'approved':
      return {
        label: 'En procesamiento bancario',
        sublabel: 'En curso',
        badgeBg: 'bg-blue-500/15',
        badgeBorder: 'border-blue-500/40',
        textColor: 'text-blue-400',
        iconColor: '#3B82F6',
        iconName: 'hourglass-outline',
        isFailed: false,
      };
    case 'completed':
    case 'paid':
      return {
        label: 'Acreditado / Pagado',
        sublabel: 'Completado',
        badgeBg: 'bg-emerald-500/15',
        badgeBorder: 'border-emerald-500/40',
        textColor: 'text-emerald-400',
        iconColor: '#10B981',
        iconName: 'checkmark-circle-outline',
        isFailed: false,
      };
    case 'failed':
    case 'rejected':
      return {
        label: 'Rechazado',
        sublabel: 'Saldo reintegrado',
        badgeBg: 'bg-red-500/15',
        badgeBorder: 'border-red-500/40',
        textColor: 'text-red-400',
        iconColor: '#EF4444',
        iconName: 'close-circle-outline',
        isFailed: true,
      };
    default:
      return {
        label: status,
        sublabel: '',
        badgeBg: 'bg-charcoal/40',
        badgeBorder: 'border-charcoal',
        textColor: 'text-platinum',
        iconColor: '#A1A1AA',
        iconName: 'ellipse-outline',
        isFailed: false,
      };
  }
};

/**
 * Devuelve el monto de deuda actual del conductor (siempre >= 0).
 */
export const getDriverDebtAmount = (summary: DriverWalletSummary | null | undefined): number => {
  if (!summary) return 0;
  if (summary.debt_amount !== undefined) {
    return Math.max(0, parseMoneySafe(summary.debt_amount));
  }
  const balance = parseMoneySafe(summary.balance);
  return balance < 0 ? Math.abs(balance) : 0;
};

/**
 * Devuelve el límite máximo de deuda configurado por plataforma.
 */
export const getDriverDebtLimit = (summary: DriverWalletSummary | null | undefined): number => {
  if (!summary?.debt_limit) return 0;
  return Math.max(0, parseMoneySafe(summary.debt_limit));
};

/**
 * Devuelve el umbral preventivo (por defecto 80% del límite si no viene explícito).
 */
export const getDriverDebtWarningThreshold = (
  summary: DriverWalletSummary | null | undefined
): number => {
  if (!summary) return 0;
  if (summary.debt_warning_threshold !== undefined) {
    return Math.max(0, parseMoneySafe(summary.debt_warning_threshold));
  }
  const limit = getDriverDebtLimit(summary);
  return limit > 0 ? Number((limit * 0.8).toFixed(2)) : 0;
};

/**
 * Indica si la cuenta está pausada operativamente por superar el límite de deuda.
 */
export const isDriverDebtBlocked = (summary: DriverWalletSummary | null | undefined): boolean => {
  if (!summary) return false;
  return Boolean(summary.is_debt_blocked);
};

/**
 * Indica si corresponde mostrar la alerta preventiva (deuda >= umbral preventivo, sin bloqueo activo).
 */
export const isDriverDebtWarningActive = (
  summary: DriverWalletSummary | null | undefined
): boolean => {
  if (!summary || isDriverDebtBlocked(summary)) return false;
  const debt = getDriverDebtAmount(summary);
  const threshold = getDriverDebtWarningThreshold(summary);
  return debt > 0 && threshold > 0 && toCents(debt) >= toCents(threshold);
};

/**
 * Calcula el porcentaje de uso del límite de deuda (0 a 100).
 */
export const getDriverDebtUsagePercent = (
  summary: DriverWalletSummary | null | undefined
): number => {
  const debt = getDriverDebtAmount(summary);
  const limit = getDriverDebtLimit(summary);
  if (debt <= 0 || limit <= 0) return 0;
  return Math.min(100, Math.round((debt / limit) * 100));
};

export type MercadoPagoReturnStatus =
  | 'approved'
  | 'pending'
  | 'rejected'
  | 'cancelled'
  | 'unknown';

/**
 * Interpreta los query params que Mercado Pago agrega al volver a la app por deep link.
 */
export const parseMercadoPagoReturnStatus = (
  url: string | null | undefined
): MercadoPagoReturnStatus => {
  if (!url) return 'unknown';
  try {
    const parsed = new URL(url);
    const rawStatus = (
      parsed.searchParams.get('collection_status') ||
      parsed.searchParams.get('status') ||
      ''
    )
      .trim()
      .toLowerCase();

    if (rawStatus === 'approved' || rawStatus === 'success') return 'approved';
    if (
      rawStatus === 'pending' ||
      rawStatus === 'in_process' ||
      rawStatus === 'in_mediation' ||
      rawStatus === 'authorized'
    ) {
      return 'pending';
    }
    if (rawStatus === 'rejected' || rawStatus === 'failure' || rawStatus === 'failed') {
      return 'rejected';
    }
    if (rawStatus === 'cancelled' || rawStatus === 'canceled' || rawStatus === 'null') {
      return 'cancelled';
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
};
