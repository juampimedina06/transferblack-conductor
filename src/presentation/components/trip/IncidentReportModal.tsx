import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { CircleIconButton } from '../ui/CircleIconButton';
import {
  INCIDENT_CATEGORIES,
  TripIncidentCategory,
} from '../../../core/safety/interface/incident.interface';
import { reportTripIncident } from '../../../core/safety/actions/incident.actions';

interface IncidentReportModalProps {
  visible: boolean;
  tripId: string;
  passengerId?: string | null;
  passengerName?: string;
  onClose: () => void;
  onReportSuccess?: () => void;
}

export const IncidentReportModal: React.FC<IncidentReportModalProps> = ({
  visible,
  tripId,
  passengerId,
  passengerName = 'Pasajero',
  onClose,
  onReportSuccess,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<TripIncidentCategory>('violent_aggressive');
  const [description, setDescription] = useState<string>('');
  const [damageAmountStr, setDamageAmountStr] = useState<string>('');
  const [blockPassenger, setBlockPassenger] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeCategoryConfig =
    INCIDENT_CATEGORIES.find((c) => c.id === selectedCategory) || INCIDENT_CATEGORIES[0];

  const handleSelectCategory = (cat: TripIncidentCategory) => {
    void Haptics.selectionAsync();
    setSelectedCategory(cat);
    setErrorMessage(null);
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setErrorMessage('Por favor, describí brevemente lo sucedido.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const damageAmount = damageAmountStr
        ? parseFloat(damageAmountStr.replace(/[^0-9.]/g, ''))
        : undefined;

      await reportTripIncident({
        tripId,
        passengerId,
        passengerName,
        category: selectedCategory,
        description: description.trim(),
        blockPassenger,
        damageEstimatedAmount: damageAmount,
        reportedAt: new Date().toISOString(),
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onReportSuccess?.();
      onClose();
    } catch (err: any) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorMessage(err?.message || 'Error al enviar el reporte. Por favor, reintentá.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View className="flex-1 bg-black/85 justify-end">
        <SafeAreaView edges={['bottom']} className="w-full">
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View className="bg-surface border-t border-danger/35 rounded-t-[32px] p-5 max-h-[92vh]">
              {/* Header */}
              <View className="flex-row items-center justify-between pb-4 border-b border-charcoal">
                <View className="flex-row items-center gap-3 flex-1 pr-2">
                  <View className="w-10 h-10 rounded-xl bg-danger/15 items-center justify-center border border-danger/40">
                    <Ionicons name="shield-outline" size={21} color={THEME_COLORS.danger} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-platinum font-display text-lg">
                      Reportar incidente
                    </Text>
                    <Text className="text-ash font-montserrat text-xs">
                      Viaje con {passengerName}
                    </Text>
                  </View>
                </View>
                <CircleIconButton
                  icon="close"
                  accessibilityLabel="Cerrar modal de reporte"
                  onPress={onClose}
                />
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                className="pt-4"
              >
                {/* Categoría del Incidente */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Motivo principal
                </Text>
                <View className="flex-row flex-wrap gap-2 mb-3">
                  {INCIDENT_CATEGORIES.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => handleSelectCategory(cat.id)}
                        className={`flex-row items-center px-3.5 py-2 rounded-full border ${
                          isSelected
                            ? 'bg-danger/15 border-danger'
                            : 'bg-field border-charcoal'
                        }`}
                        accessibilityRole="button"
                        accessibilityLabel={cat.label}
                      >
                        <Ionicons
                          name={cat.icon as any}
                          size={15}
                          color={isSelected ? THEME_COLORS.danger : THEME_COLORS.ash}
                          style={{ marginRight: 6 }}
                        />
                        <Text
                          className={`font-montserrat-semibold text-xs ${
                            isSelected ? 'text-danger' : 'text-platinum'
                          }`}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Subtítulo explicativo de categoría */}
                <Text className="text-ash font-montserrat text-[11px] mb-4">
                  {activeCategoryConfig.description}
                </Text>

                {/* Campo de Daño si aplica */}
                {selectedCategory === 'damage_cleanliness' && (
                  <View className="mb-4">
                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                      Costo estimado de limpieza o arreglo ($ ARS)
                    </Text>
                    <View className="flex-row items-center bg-field border border-charcoal rounded-2xl px-4 py-3">
                      <Text className="text-gold font-display text-lg mr-2">$</Text>
                      <TextInput
                        value={damageAmountStr}
                        onChangeText={setDamageAmountStr}
                        placeholder="Ej. 15000"
                        placeholderTextColor={THEME_COLORS.ashMuted}
                        keyboardType="numeric"
                        className="flex-1 text-platinum font-display text-base"
                      />
                    </View>
                  </View>
                )}

                {/* Detalle o descripción */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Detalle de lo ocurrido
                </Text>
                <TextInput
                  value={description}
                  onChangeText={(val) => {
                    setDescription(val);
                    setErrorMessage(null);
                  }}
                  placeholder="Explicá brevemente qué pasó para que el equipo de soporte tome medidas..."
                  placeholderTextColor={THEME_COLORS.ashMuted}
                  multiline
                  maxLength={500}
                  className="bg-field border border-charcoal rounded-2xl p-4 text-platinum font-montserrat text-xs min-h-[90px] mb-4"
                  textAlignVertical="top"
                />

                {/* Switch de Bloqueo de Pasajero */}
                <View className="rounded-2xl p-4 mb-5 bg-field border border-danger/35 flex-row items-center justify-between">
                  <View className="flex-1 mr-3">
                    <View className="flex-row items-center gap-1.5 mb-1">
                      <Ionicons name="person-remove-outline" size={16} color={THEME_COLORS.danger} />
                      <Text className="text-platinum font-montserrat-bold text-xs">
                        Bloquear emparejamiento futuro
                      </Text>
                    </View>
                    <Text className="text-ash font-montserrat text-[11px] leading-4">
                      No volverás a recibir viajes ni solicitudes de este pasajero en la plataforma.
                    </Text>
                  </View>
                  <Switch
                    value={blockPassenger}
                    onValueChange={(val) => {
                      void Haptics.selectionAsync();
                      setBlockPassenger(val);
                    }}
                    trackColor={{ false: THEME_COLORS.surface, true: THEME_COLORS.danger }}
                    thumbColor={THEME_COLORS.platinum}
                  />
                </View>

                {/* Error Banner */}
                {errorMessage && (
                  <View className="bg-danger/10 border border-danger/40 rounded-2xl p-3 mb-4 flex-row items-center">
                    <Ionicons name="alert-circle" size={16} color={THEME_COLORS.danger} />
                    <Text className="text-danger font-montserrat text-xs ml-2 flex-1">
                      {errorMessage}
                    </Text>
                  </View>
                )}

                {/* Submit Button */}
                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={isSubmitting}
                  className="w-full h-14 rounded-full bg-danger/15 border border-danger/50 items-center justify-center mb-2 active:opacity-90"
                  accessibilityRole="button"
                  accessibilityLabel="Enviar reporte de incidente"
                >
                  {isSubmitting ? (
                    <ActivityIndicator color={THEME_COLORS.danger} />
                  ) : (
                    <Text className="text-danger font-montserrat-bold text-base">
                      {blockPassenger ? 'Enviar reporte y bloquear' : 'Enviar reporte'}
                    </Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
};
