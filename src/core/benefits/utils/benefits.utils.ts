import type {
  CatalogPromotionItem,
  PromotionTargetAudience,
} from '../interface/benefits.interface';

const DAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const formatDiscountBadge = (
  discountType: string,
  discountValue: string
): string => {
  const numeric = Number(discountValue);
  const safeNumber = Number.isFinite(numeric) ? numeric : 0;

  if (discountType === 'FREE_ITEM') {
    return 'GRATIS';
  }

  if (discountType === 'PERCENTAGE') {
    const formatted = Number.isInteger(safeNumber)
      ? String(safeNumber)
      : safeNumber.toFixed(1).replace('.', ',');
    return `${formatted}% OFF`;
  }

  return `$${Math.round(safeNumber).toLocaleString('es-AR')} OFF`;
};

export const formatAudienceBadge = (audience: PromotionTargetAudience): string => {
  if (audience === 'DRIVER') return 'Exclusivo Chofer';
  if (audience === 'BOTH') return 'Chofer y Pasajero';
  return 'Pasajero';
};

export const formatBenefitDate = (isoDate: string): string => {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return 'Sin fecha';
  }

  return parsed.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  });
};

export const formatExpirationDateTime = (isoDate: string): string => {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return 'Fecha no disponible';
  }

  const datePart = parsed.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  });
  const timePart = parsed.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Argentina/Buenos_Aires',
  });

  return `${datePart} · ${timePart} hs`;
};

export const formatRemainingCountdown = (
  expiresAtIso: string,
  nowMs: number = Date.now()
): { label: string; isExpired: boolean; remainingSeconds: number } => {
  const expiresMs = new Date(expiresAtIso).getTime();
  if (Number.isNaN(expiresMs)) {
    return { label: 'Vencimiento no disponible', isExpired: false, remainingSeconds: 0 };
  }

  const diffSeconds = Math.floor((expiresMs - nowMs) / 1000);
  if (diffSeconds <= 0) {
    return { label: 'Cupón vencido', isExpired: true, remainingSeconds: 0 };
  }

  const days = Math.floor(diffSeconds / 86_400);
  const hours = Math.floor((diffSeconds % 86_400) / 3_600);
  const minutes = Math.floor((diffSeconds % 3_600) / 60);
  const seconds = diffSeconds % 60;

  if (days > 0) {
    return {
      label: `${days}d ${hours}h ${minutes}m`,
      isExpired: false,
      remainingSeconds: diffSeconds,
    };
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return {
      label: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
      isExpired: false,
      remainingSeconds: diffSeconds,
    };
  }

  return {
    label: `${pad(minutes)}:${pad(seconds)}`,
    isExpired: false,
    remainingSeconds: diffSeconds,
  };
};

export const formatVoucherTtl = (ttlMinutes: number): string => {
  if (!Number.isFinite(ttlMinutes) || ttlMinutes <= 0) return 'Uso único';
  if (ttlMinutes < 60) return `${ttlMinutes} min desde la emisión`;
  const hours = Math.floor(ttlMinutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hora' : 'horas'} desde la emisión`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'día' : 'días'} desde la emisión`;
};

export const buildBenefitConditions = (promotion: CatalogPromotionItem): string[] => {
  const items: string[] = [];
  const rules = promotion.rulesJson;

  if (promotion.maxDiscountAmount) {
    const cap = Number(promotion.maxDiscountAmount);
    if (Number.isFinite(cap) && cap > 0) {
      items.push(`Tope máximo de descuento: $${Math.round(cap).toLocaleString('es-AR')}.`);
    }
  }

  if (rules?.minTripsCompleted && rules.minTripsCompleted > 0) {
    items.push(
      `Requiere al menos ${rules.minTripsCompleted} ${rules.minTripsCompleted === 1 ? 'viaje completado' : 'viajes completados'}.`
    );
  }

  if (rules?.minTripsLast15Days && rules.minTripsLast15Days > 0) {
    items.push(`Requiere ${rules.minTripsLast15Days} viajes completados en los últimos 15 días.`);
  }

  if (rules?.minTripsLast30Days && rules.minTripsLast30Days > 0) {
    items.push(`Requiere ${rules.minTripsLast30Days} viajes completados en los últimos 30 días.`);
  }

  if (rules?.minActivitiesInWindow && rules.minActivitiesInWindow.count > 0) {
    const label =
      rules.minActivitiesInWindow.count === 1
        ? rules.activityLabel?.singular || 'viaje'
        : rules.activityLabel?.plural || 'viajes';
    items.push(
      `Requiere ${rules.minActivitiesInWindow.count} ${label} en los últimos ${rules.minActivitiesInWindow.windowDays} días.`
    );
  }

  if (Array.isArray(rules?.daysOfWeek) && rules.daysOfWeek.length > 0) {
    const days = rules.daysOfWeek
      .filter((d) => d >= 0 && d <= 6)
      .map((d) => DAY_NAMES_ES[d])
      .join(', ');
    if (days) {
      items.push(`Válido los días: ${days}.`);
    }
  }

  if (rules?.timeWindow?.start && rules?.timeWindow?.end) {
    items.push(`Horario habilitado: ${rules.timeWindow.start} a ${rules.timeWindow.end} hs.`);
  }

  items.push(`Validez del cupón emitido: ${formatVoucherTtl(promotion.voucherTtlMinutes)}.`);
  items.push('Cupón de un solo uso personal e intransferible.');

  return items;
};
