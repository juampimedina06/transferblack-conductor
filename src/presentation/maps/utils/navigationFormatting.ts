import type { Ionicons } from '@expo/vector-icons';
import type { Maneuver } from '@googlemaps/react-native-navigation-sdk';

export interface ManeuverVisual {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}

/**
 * Formatea metros a una cadena compacta y legible en español (ej. "150 m", "2,4 km").
 */
export function formatNavigationDistance(meters: number | null | undefined): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return '--';
  }
  if (meters < 1000) {
    const rounded = meters < 50 ? Math.max(10, Math.round(meters / 10) * 10) : Math.round(meters / 10) * 10;
    return `${rounded} m`;
  }
  const km = meters / 1000;
  if (km >= 10) {
    return `${Math.round(km)} km`;
  }
  return `${km.toFixed(1).replace('.', ',')} km`;
}

/**
 * Formatea segundos restantes a una etiqueta compacta estilo Uber (ej. "1 min", "14 min", "1 h 12 min").
 */
export function formatNavigationDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '--';
  }
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

/**
 * Convierte velocidad en m/s (LocationReading.speed) a km/h enteros seguros.
 */
export function formatSpeedKmh(speedMetersPerSecond: number | null | undefined): number {
  if (
    typeof speedMetersPerSecond !== 'number' ||
    !Number.isFinite(speedMetersPerSecond) ||
    speedMetersPerSecond <= 0.3
  ) {
    return 0;
  }
  return Math.round(speedMetersPerSecond * 3.6);
}

/**
 * Mapea el enum numérico `Maneuver` del SDK de Google Navigation a un ícono Ionicons y etiqueta clara.
 * Usa valores numéricos del enum `Maneuver` (ver `src/navigation/types.d.ts`) para mantenerse puro y testeable sin runtime nativo.
 */
export function resolveManeuverVisual(maneuver: Maneuver | number | undefined): ManeuverVisual {
  switch (maneuver) {
    case 2: // DESTINATION
    case 3: // DESTINATION_LEFT
    case 4: // DESTINATION_RIGHT
      return { icon: 'flag', label: 'Llegada al destino' };
    case 5: // STRAIGHT
    case 1: // DEPART
      return { icon: 'arrow-up', label: 'Seguí derecho' };
    case 6: // TURN_LEFT
    case 12: // TURN_SHARP_LEFT
    case 22: // ON_RAMP_LEFT
    case 28: // ON_RAMP_SHARP_LEFT
    case 33: // OFF_RAMP_LEFT
    case 39: // OFF_RAMP_SHARP_LEFT
      return { icon: 'return-up-back', label: 'Girá a la izquierda' };
    case 7: // TURN_RIGHT
    case 13: // TURN_SHARP_RIGHT
    case 23: // ON_RAMP_RIGHT
    case 29: // ON_RAMP_SHARP_RIGHT
    case 34: // OFF_RAMP_RIGHT
    case 40: // OFF_RAMP_SHARP_RIGHT
      return { icon: 'return-up-forward', label: 'Girá a la derecha' };
    case 8: // TURN_KEEP_LEFT
    case 10: // TURN_SLIGHT_LEFT
    case 17: // MERGE_LEFT
    case 19: // FORK_LEFT
    case 24: // ON_RAMP_KEEP_LEFT
    case 26: // ON_RAMP_SLIGHT_LEFT
    case 35: // OFF_RAMP_KEEP_LEFT
    case 37: // OFF_RAMP_SLIGHT_LEFT
      return { icon: 'arrow-up-outline', label: 'Mantenete a la izquierda' };
    case 9: // TURN_KEEP_RIGHT
    case 11: // TURN_SLIGHT_RIGHT
    case 18: // MERGE_RIGHT
    case 20: // FORK_RIGHT
    case 25: // ON_RAMP_KEEP_RIGHT
    case 27: // ON_RAMP_SLIGHT_RIGHT
    case 36: // OFF_RAMP_KEEP_RIGHT
    case 38: // OFF_RAMP_SLIGHT_RIGHT
      return { icon: 'arrow-up-outline', label: 'Mantenete a la derecha' };
    case 14: // TURN_U_TURN_CLOCKWISE
    case 15: // TURN_U_TURN_COUNTERCLOCKWISE
    case 30: // ON_RAMP_U_TURN_CLOCKWISE
    case 31: // ON_RAMP_U_TURN_COUNTERCLOCKWISE
    case 41: // OFF_RAMP_U_TURN_CLOCKWISE
    case 42: // OFF_RAMP_U_TURN_COUNTERCLOCKWISE
      return { icon: 'refresh', label: 'Hacé retorno en U' };
    case 43:
    case 44:
    case 45:
    case 46:
    case 47:
    case 48:
    case 49:
    case 50:
    case 51:
    case 52:
    case 53:
    case 54:
    case 55:
    case 56:
    case 57:
    case 58:
    case 59:
    case 60:
    case 61:
    case 62:
      return { icon: 'sync', label: 'Tomá la rotonda' };
    default:
      return { icon: 'navigate', label: 'Seguí la ruta' };
  }
}
