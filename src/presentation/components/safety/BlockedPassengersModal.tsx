import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { useSafetyStore } from '../../safety/store/useSafetyStore';
import { BlockedPassengerRecord } from '../../../core/safety/interface/incident.interface';
import { Button } from '../ui/Button';
import { CircleIconButton } from '../ui/CircleIconButton';

interface BlockedPassengersModalProps {
  visible: boolean;
  onClose: () => void;
}

export const BlockedPassengersModal: React.FC<BlockedPassengersModalProps> = ({
  visible,
  onClose,
}) => {
  const blockedPassengers = useSafetyStore((state) => state.blockedPassengers);
  const unblockPassenger = useSafetyStore((state) => state.unblockPassenger);

  const handleUnblock = (record: BlockedPassengerRecord) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Desbloquear Pasajero',
      `¿Deseás remover el bloqueo a ${record.passengerName || 'este pasajero'}? Podrá volver a ser emparejado en tus viajes.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desbloquear',
          style: 'destructive',
          onPress: () => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            unblockPassenger(record.passengerId);
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/80 justify-end">
        <View className="bg-surface rounded-t-[32px] border-t border-charcoal max-h-[85%] pb-6 shadow-2xl">
          {/* Handle */}
          <View className="w-12 h-1 bg-charcoal rounded-full self-center mt-3 mb-4" />

          {/* Header */}
          <View className="px-5 pb-4 flex-row items-center justify-between border-b border-charcoal">
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-11 h-11 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3">
                <Ionicons name="ban-outline" size={20} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-platinum font-display text-lg">
                  Pasajeros bloqueados
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5">
                  Exclusión de emparejamiento por seguridad
                </Text>
              </View>
            </View>

            <CircleIconButton
              icon="close"
              accessibilityLabel="Cerrar lista de bloqueados"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
            />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 }}
          >
            {blockedPassengers.length > 0 ? (
              blockedPassengers.map((record) => (
                <View
                  key={record.passengerId}
                  className="bg-obsidian/70 border border-charcoal rounded-2xl p-4 mb-3 flex-row items-center justify-between"
                >
                  <View className="flex-row items-center flex-1 mr-3">
                    <View className="w-11 h-11 rounded-2xl bg-[#291216] border border-danger/30 items-center justify-center mr-3">
                      <Ionicons name="person-remove-outline" size={18} color={THEME_COLORS.danger} />
                    </View>
                    <View className="flex-1">
                      <Text className="font-montserrat-bold text-sm text-platinum mb-0.5">
                        {record.passengerName || 'Pasajero no identificado'}
                      </Text>
                      <Text className="font-montserrat text-xs text-ash leading-4 mb-1">
                        Motivo: {record.reason || 'Reporte de seguridad o mal comportamiento'}
                      </Text>
                      <Text className="font-montserrat text-[10px] text-ash-muted">
                        Bloqueado el {new Date(record.blockedAt).toLocaleDateString('es-AR')}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleUnblock(record)}
                    activeOpacity={0.75}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    className="px-3.5 py-2 rounded-full bg-field border border-charcoal items-center justify-center"
                  >
                    <Text className="font-montserrat-semibold text-[11px] text-gold">
                      Desbloquear
                    </Text>
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <View className="items-center py-10 px-4 rounded-3xl bg-obsidian/60 border border-charcoal">
                {/* Image slot: Ilustración para estado vacío de pasajeros bloqueados */}
                <View className="w-16 h-16 rounded-2xl bg-field border border-charcoal items-center justify-center mb-4">
                  <Ionicons name="shield-checkmark-outline" size={28} color={THEME_COLORS.gold} />
                </View>
                <Text className="font-display text-lg text-platinum text-center mb-2">
                  No tenés pasajeros bloqueados
                </Text>
                <Text className="font-montserrat text-xs text-ash text-center leading-5 max-w-[85%]">
                  Cuando reportás un incidente con un pasajero o calificás con 1 estrella, podés
                  bloquearlo para que el sistema nunca vuelva a asignarte sus viajes.
                </Text>
              </View>
            )}

            <View className="mt-4">
              <Button
                label="Cerrar"
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onClose();
                }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
