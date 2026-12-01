import React, { useCallback, useRef, useState } from 'react';
import {
  Dimensions,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME_COLORS } from '../../../core/constants/theme';
import {
  ParsedArgentineDni,
  parseArgentineDniPdf417,
} from '../../../core/onboarding/utils/parseArgentineDniPdf417';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GUIDE_WIDTH = Math.min(SCREEN_WIDTH - 48, 340);
const GUIDE_HEIGHT = 128;

interface DniBarcodeScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScanned: (dni: ParsedArgentineDni) => void;
}

export const DniBarcodeScannerModal: React.FC<DniBarcodeScannerModalProps> = ({
  visible,
  onClose,
  onScanned,
}) => {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [scanHint, setScanHint] = useState<string | null>(null);
  const hasScannedRef = useRef(false);

  const handleClose = useCallback(() => {
    hasScannedRef.current = false;
    setScanHint(null);
    setTorchEnabled(false);
    onClose();
  }, [onClose]);

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (hasScannedRef.current) return;

      const parsed = parseArgentineDniPdf417(result.data);
      if (!parsed) {
        setScanHint('No reconocimos un DNI argentino. Apuntá al código de barras rectangular.');
        return;
      }

      hasScannedRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onScanned(parsed);
      handleClose();
    },
    [handleClose, onScanned]
  );

  const handleRequestPermission = useCallback(async () => {
    await requestPermission();
  }, [requestPermission]);

  const isDeniedPermanently =
    permission !== null && !permission.granted && permission.canAskAgain === false;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-obsidian">
        {permission?.granted ? (
          <View className="flex-1">
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchEnabled}
              barcodeScannerSettings={{ barcodeTypes: ['pdf417'] }}
              onBarcodeScanned={handleBarcodeScanned}
            />

            {/* Top bar */}
            <View
              style={{ paddingTop: Math.max(insets.top, 20) + 8 }}
              className="flex-row items-center justify-between px-5 pb-4 bg-black/60"
            >
              <TouchableOpacity
                onPress={handleClose}
                accessibilityLabel="Cerrar escáner de DNI"
                accessibilityRole="button"
                className="w-11 h-11 rounded-full bg-charcoal/90 border border-white/15 items-center justify-center"
              >
                <Ionicons name="close" size={22} color={THEME_COLORS.platinum} />
              </TouchableOpacity>

              <Text className="text-platinum font-montserrat-bold text-base">
                Escanear DNI
              </Text>

              <TouchableOpacity
                onPress={() => setTorchEnabled((prev) => !prev)}
                accessibilityLabel={torchEnabled ? 'Apagar linterna' : 'Encender linterna'}
                accessibilityRole="button"
                className="w-11 h-11 rounded-full bg-charcoal/90 border border-white/15 items-center justify-center"
              >
                <Ionicons
                  name={torchEnabled ? 'flash' : 'flash-outline'}
                  size={20}
                  color={torchEnabled ? THEME_COLORS.gold : THEME_COLORS.platinum}
                />
              </TouchableOpacity>
            </View>

            {/* Center guide frame */}
            <View className="flex-1 items-center justify-center px-6">
              <View
                style={{ width: GUIDE_WIDTH, height: GUIDE_HEIGHT }}
                className="rounded-2xl border-2 border-gold bg-black/15 items-center justify-center"
              >
                <View className="w-4/5 h-0.5 bg-gold/60 rounded-full" />
              </View>

              <View className="mt-6 px-5 py-3 rounded-2xl bg-black/75 border border-white/10 max-w-xs">
                <Text className="text-platinum font-montserrat-semibold text-sm text-center">
                  Apuntá al código de barras del DNI
                </Text>
                <Text className="text-ash font-montserrat text-xs text-center mt-1 leading-4">
                  Es el rectángulo punteado (PDF417) en el frente inferior o dorso de tu tarjeta.
                </Text>
                {scanHint && (
                  <Text className="text-gold font-montserrat-semibold text-xs text-center mt-2">
                    {scanHint}
                  </Text>
                )}
              </View>
            </View>

            {/* Bottom fallback */}
            <View
              style={{ paddingBottom: Math.max(insets.bottom, 20) + 12 }}
              className="px-6 pt-4 bg-black/60"
            >
              <TouchableOpacity
                onPress={handleClose}
                accessibilityRole="button"
                accessibilityLabel="Cargar datos manualmente"
                className="py-3.5 rounded-xl bg-charcoal border border-white/15 items-center"
              >
                <Text className="text-platinum font-montserrat-semibold text-sm">
                  Prefiero cargar los datos manualmente
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View
            style={{
              paddingTop: Math.max(insets.top, 24) + 16,
              paddingBottom: Math.max(insets.bottom, 24) + 16,
            }}
            className="flex-1 px-6 justify-between"
          >
            <View className="flex-row justify-end">
              <TouchableOpacity
                onPress={handleClose}
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                className="w-11 h-11 rounded-full bg-charcoal border border-white/10 items-center justify-center"
              >
                <Ionicons name="close" size={22} color={THEME_COLORS.platinum} />
              </TouchableOpacity>
            </View>

            <View className="items-center px-2">
              <View className="w-16 h-16 rounded-2xl bg-gold/15 border border-gold/30 items-center justify-center mb-5">
                <Ionicons name="barcode-outline" size={32} color={THEME_COLORS.gold} />
              </View>
              <Text className="text-platinum font-montserrat-bold text-xl text-center mb-2">
                Permiso de cámara requerido
              </Text>
              <Text className="text-ash font-montserrat text-sm text-center leading-5">
                Usamos la cámara solo para leer el código de barras de tu DNI y autocompletar tu
                nombre, fecha de nacimiento y número de documento sin tipear.
              </Text>
            </View>

            <View className="gap-3">
              <TouchableOpacity
                onPress={() => {
                  if (isDeniedPermanently) {
                    void Linking.openSettings();
                  } else {
                    void handleRequestPermission();
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  isDeniedPermanently ? 'Abrir ajustes del sistema' : 'Permitir acceso a la cámara'
                }
                className="py-4 rounded-xl bg-gold items-center"
              >
                <Text className="text-obsidian font-montserrat-bold text-sm">
                  {isDeniedPermanently ? 'Abrir ajustes del sistema' : 'Permitir cámara y escanear'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cancelar y escribir manualmente"
                className="py-3.5 rounded-xl bg-charcoal border border-white/10 items-center"
              >
                <Text className="text-platinum font-montserrat-semibold text-sm">
                  Cargar manualmente
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};
