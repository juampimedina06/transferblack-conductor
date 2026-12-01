import React from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { Trip } from '../../../core/trip/interface/trip.interface';
import { UserProfile } from '../../../core/auth/interface/auth.interface';
import { Button } from '../ui/Button';
import { CircleIconButton } from '../ui/CircleIconButton';

interface OfficialTripProofModalProps {
  visible: boolean;
  trip?: Trip | null;
  driver?: UserProfile | null;
  onClose: () => void;
}

export const OfficialTripProofModal: React.FC<OfficialTripProofModalProps> = ({
  visible,
  trip,
  driver,
  onClose,
}) => {
  const driverFullName = driver
    ? `${driver.first_name || ''} ${driver.last_name || ''}`.trim() || 'Conductor Registrado'
    : 'Conductor Registrado';
  const driverDni = driver?.document_number || 'En legajo oficial';
  const passengerName = trip?.passenger?.fullName || 'Pasajero TransferBlack';
  const tripCode = trip?.id ? `TB-${trip.id.slice(0, 8).toUpperCase()}` : 'TB-EN-ESPERA';
  const pickupAddress = trip?.pickup?.address || 'Punto de encuentro registrado';
  const dropoffAddress = trip?.dropoff?.address || 'Destino fijado';
  const nowFormatted = new Date().toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/80 justify-end">
        <View className="bg-surface rounded-t-[32px] border-t border-charcoal max-h-[90%] pb-6 shadow-2xl">
          {/* Handle */}
          <View className="w-12 h-1 bg-charcoal rounded-full self-center mt-3 mb-4" />

          {/* Header */}
          <View className="px-5 pb-4 flex-row items-center justify-between border-b border-charcoal">
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-11 h-11 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3">
                <Ionicons name="shield-checkmark-outline" size={20} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-platinum font-display text-lg">
                  Comprobante oficial
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5">
                  Fuerzas de seguridad y control de tránsito
                </Text>
              </View>
            </View>

            <CircleIconButton
              icon="close"
              accessibilityLabel="Cerrar comprobante"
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
            {trip && trip.status !== 'completed' ? (
              <>
                {/* Status Certificate Banner */}
                <View className="bg-[#0B261C] border border-success/35 rounded-3xl p-4 mb-4 flex-row items-center">
                  <View className="w-11 h-11 rounded-2xl bg-success/15 border border-success/35 items-center justify-center mr-3.5">
                    <Ionicons name="shield-checkmark" size={22} color={THEME_COLORS.success} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-montserrat-bold text-[11px] text-success uppercase tracking-[1.2px]">
                      Servicio activo habilitado
                    </Text>
                    <Text className="font-montserrat-semibold text-sm text-platinum mt-0.5">
                      Código: {tripCode}
                    </Text>
                    <Text className="font-montserrat text-[11px] text-ash mt-0.5">
                      Emisión: {nowFormatted} hs
                    </Text>
                  </View>
                </View>

                {/* Details Section */}
                <View className="bg-obsidian/70 border border-charcoal rounded-3xl p-4 mb-4">
                  <Text className="font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] text-gold mb-3">
                    Datos del conductor y vehículo
                  </Text>

                  <View className="mb-2.5">
                    <Text className="font-montserrat text-[11px] text-ash">Conductor titular:</Text>
                    <Text className="font-montserrat-bold text-sm text-platinum">
                      {driverFullName}
                    </Text>
                  </View>

                  <View className="flex-row justify-between mb-2.5">
                    <View className="flex-1 mr-2">
                      <Text className="font-montserrat text-[11px] text-ash">DNI / Documento:</Text>
                      <Text className="font-montserrat-semibold text-xs text-platinum">
                        {driverDni}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="font-montserrat text-[11px] text-ash">Plataforma:</Text>
                      <Text className="font-montserrat-semibold text-xs text-gold">
                        TransferBlack Conductor
                      </Text>
                    </View>
                  </View>

                  <View className="h-[1px] bg-charcoal my-2.5" />

                  <Text className="font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] text-gold mb-3">
                    Datos del pasajero y recorrido
                  </Text>

                  <View className="mb-2.5">
                    <Text className="font-montserrat text-[11px] text-ash">Pasajero autorizado:</Text>
                    <Text className="font-montserrat-bold text-sm text-platinum">
                      {passengerName}
                    </Text>
                  </View>

                  <View className="mb-2.5">
                    <Text className="font-montserrat text-[11px] text-ash">Punto de retiro:</Text>
                    <Text className="font-montserrat-medium text-xs text-platinum">
                      {pickupAddress}
                    </Text>
                  </View>

                  <View className="mb-1">
                    <Text className="font-montserrat text-[11px] text-ash">Destino de traslado:</Text>
                    <Text className="font-montserrat-medium text-xs text-platinum">
                      {dropoffAddress}
                    </Text>
                  </View>
                </View>

                {/* Legal Framework Certificate Notice */}
                <View className="bg-field border border-charcoal rounded-2xl p-4 mb-4">
                  <View className="flex-row items-center mb-1.5">
                    <Ionicons name="information-circle-outline" size={16} color={THEME_COLORS.gold} />
                    <Text className="font-montserrat-bold text-xs text-platinum ml-2">
                      Validez legal de transporte privado
                    </Text>
                  </View>
                  <Text className="font-montserrat text-xs text-ash leading-4">
                    Este traslado se realiza bajo modalidad privada entre particulares mediante
                    intermediación de plataforma tecnológica TransferBlack, con seguimiento
                    satelital continuo y seguro de responsabilidad civil vigente.
                  </Text>
                </View>
              </>
            ) : (
              /* Empty state: No active trip */
              <View className="items-center py-8 px-4 rounded-3xl bg-obsidian/60 border border-charcoal mb-4">
                <View className="w-16 h-16 rounded-2xl bg-field border border-charcoal items-center justify-center mb-4">
                  <Ionicons name="document-text-outline" size={28} color={THEME_COLORS.gold} />
                </View>
                <Text className="font-display text-lg text-platinum text-center mb-2">
                  Sin viaje activo
                </Text>
                <Text className="font-montserrat text-xs text-ash text-center leading-5 max-w-[90%] mb-5">
                  Este comprobante digital se genera y valida automáticamente en tiempo real cuando
                  tenés un viaje en curso para que puedas exhibirlo ante cualquier control policial o de tránsito.
                </Text>
                <View className="w-full bg-field border border-charcoal rounded-2xl p-4">
                  <Text className="font-montserrat-bold text-[11px] text-gold mb-1 uppercase tracking-[1.2px]">
                    Conductor habilitado
                  </Text>
                  <Text className="font-montserrat-bold text-sm text-platinum">
                    {driverFullName}
                  </Text>
                  <Text className="font-montserrat text-xs text-ash mt-0.5">
                    DNI: {driverDni} · Estado: Activo en plataforma
                  </Text>
                </View>
              </View>
            )}

            <Button
              label="Cerrar comprobante"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
