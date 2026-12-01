import { Alert, Linking } from 'react-native';

/**
 * Sanitizes a raw phone string and opens the system phone dialer with graceful error feedback.
 */
export async function openPhoneDialer(
  rawPhone: string | null | undefined,
  contactLabel = 'el pasajero'
): Promise<boolean> {
  const sanitized = (rawPhone ?? '').trim().replace(/[^\d+*#]/g, '');

  if (!sanitized) {
    Alert.alert(
      'Teléfono no disponible',
      `No se encontró un número de teléfono válido para contactar a ${contactLabel}.`
    );
    return false;
  }

  const url = `tel:${sanitized}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert(
      'No se pudo abrir el teléfono',
      `No fue posible iniciar la llamada automáticamente. Podés marcar manualmente: ${sanitized}`
    );
    return false;
  }
}
