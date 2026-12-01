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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { CircleIconButton } from '../ui/CircleIconButton';
import { VisualGradient } from '../ui/VisualGradient';
import { useDriverTripStore, TripExtraItem } from '../../trip/store/useDriverTripStore';

interface AddTripExtraModalProps {
  visible: boolean;
  onClose: () => void;
}

type ExtraCategory = TripExtraItem['category'];

interface CategoryOption {
  id: ExtraCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  placeholder: string;
}

const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    id: 'toll',
    label: 'Peaje',
    icon: 'car-outline',
    placeholder: 'Ej. Peaje Autopista Carlos Paz / RAC',
  },
  {
    id: 'parking',
    label: 'Estacionamiento',
    icon: 'business-outline',
    placeholder: 'Ej. Estacionamiento Aeropuerto',
  },
  {
    id: 'extra_stop',
    label: 'Parada no planificada',
    icon: 'pin-outline',
    placeholder: 'Ej. Parada adicional solicitada por pasajero',
  },
  {
    id: 'other',
    label: 'Otro gasto',
    icon: 'receipt-outline',
    placeholder: 'Detalle del cargo adicional...',
  },
];

const PRESET_AMOUNTS = [1000, 2000, 3000, 5000];

export const AddTripExtraModal: React.FC<AddTripExtraModalProps> = ({
  visible,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ExtraCategory>('toll');
  const [amountStr, setAmountStr] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addTripExtra = useDriverTripStore((s) => s.addTripExtra);
  const currentCategory =
    CATEGORY_OPTIONS.find((c) => c.id === selectedCategory) || CATEGORY_OPTIONS[0];

  const handleSelectCategory = (cat: ExtraCategory) => {
    void Haptics.selectionAsync();
    setSelectedCategory(cat);
    setErrorMsg(null);
  };

  const handleSelectPreset = (preset: number) => {
    void Haptics.selectionAsync();
    setAmountStr(String(preset));
    setErrorMsg(null);
  };

  const handleSave = () => {
    const cleanAmount = parseFloat(amountStr.replace(/[^0-9.]/g, ''));
    if (!cleanAmount || cleanAmount <= 0) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setErrorMsg('Ingresá un monto válido mayor a $0.');
      return;
    }

    addTripExtra({
      category: selectedCategory,
      label: currentCategory.label,
      amount: cleanAmount,
      notes: notes.trim() || currentCategory.label,
    });

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Reset and close
    setAmountStr('');
    setNotes('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View className="flex-1 bg-black/80 justify-end">
        <SafeAreaView edges={['bottom']} className="w-full">
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View className="bg-surface border-t border-charcoal rounded-t-[32px] p-5 max-h-[90vh]">
              {/* Header */}
              <View className="flex-row items-center justify-between pb-4 border-b border-charcoal">
                <View className="flex-row items-center gap-3 flex-1 pr-2">
                  <View className="w-10 h-10 rounded-xl bg-field items-center justify-center border border-gold/35">
                    <Ionicons name="add-circle-outline" size={22} color={THEME_COLORS.gold} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-platinum font-display text-lg">
                      Agregar peaje o extra
                    </Text>
                    <Text className="text-ash font-montserrat text-xs">
                      100% percibido por el conductor sin comisión
                    </Text>
                  </View>
                </View>
                <CircleIconButton
                  icon="close"
                  accessibilityLabel="Cerrar modal"
                  onPress={onClose}
                />
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                className="pt-4"
              >
                {/* Category Pills */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Tipo de cargo
                </Text>
                <View className="flex-row flex-wrap gap-2 mb-4">
                  {CATEGORY_OPTIONS.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => handleSelectCategory(cat.id)}
                        className={`flex-row items-center px-3.5 py-2.5 rounded-full border ${
                          isSelected
                            ? 'bg-gold/15 border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                        accessibilityRole="button"
                        accessibilityLabel={`Categoría ${cat.label}`}
                      >
                        <Ionicons
                          name={cat.icon}
                          size={15}
                          color={isSelected ? THEME_COLORS.gold : THEME_COLORS.ash}
                          style={{ marginRight: 6 }}
                        />
                        <Text
                          className={`font-montserrat-semibold text-xs ${
                            isSelected ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Amount Section */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Monto a agregar ($ ARS)
                </Text>
                <View className="flex-row items-center bg-field border border-charcoal rounded-2xl px-4 py-3 mb-3">
                  <Text className="text-gold font-display text-2xl mr-2">$</Text>
                  <TextInput
                    value={amountStr}
                    onChangeText={(val) => {
                      setAmountStr(val);
                      setErrorMsg(null);
                    }}
                    placeholder="0"
                    placeholderTextColor={THEME_COLORS.ashMuted}
                    keyboardType="numeric"
                    inputMode="decimal"
                    className="flex-1 text-platinum font-display text-2xl"
                    style={{ fontVariant: ['tabular-nums'] }}
                  />
                </View>

                {/* Quick Presets */}
                <View className="flex-row gap-2 mb-4">
                  {PRESET_AMOUNTS.map((preset) => (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => handleSelectPreset(preset)}
                      className="flex-1 py-2.5 rounded-full bg-field border border-charcoal items-center justify-center active:opacity-80"
                      accessibilityRole="button"
                      accessibilityLabel={`Sumar ${preset} pesos`}
                    >
                      <Text className="text-platinum font-montserrat-semibold text-xs">
                        +${preset.toLocaleString('es-AR')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Notes Input */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Detalle o comprobante (opcional)
                </Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder={currentCategory.placeholder}
                  placeholderTextColor={THEME_COLORS.ashMuted}
                  maxLength={120}
                  className="bg-field border border-charcoal rounded-2xl p-3.5 text-platinum font-montserrat text-xs mb-4"
                />

                {/* Information Callout */}
                <View className="rounded-2xl p-3.5 mb-5 flex-row items-center bg-field border border-gold/30">
                  <Ionicons name="information-circle-outline" size={20} color={THEME_COLORS.gold} />
                  <Text className="text-ash font-montserrat text-[11px] ml-2.5 flex-1 leading-4">
                    Este importe se sumará automáticamente al recibo final del viaje y al total a cobrar en efectivo si aplica.
                  </Text>
                </View>

                {/* Error message */}
                {errorMsg && (
                  <View className="bg-danger/10 border border-danger/40 rounded-2xl p-3 mb-4 flex-row items-center">
                    <Ionicons name="alert-circle" size={16} color={THEME_COLORS.danger} />
                    <Text className="text-danger font-montserrat text-xs ml-2">
                      {errorMsg}
                    </Text>
                  </View>
                )}

                {/* Submit Action */}
                <TouchableOpacity
                  onPress={handleSave}
                  className="w-full h-14 rounded-full bg-gold items-center justify-center mb-2 overflow-hidden active:opacity-90"
                  accessibilityRole="button"
                  accessibilityLabel="Guardar e imputar cargo adicional"
                >
                  <VisualGradient tone="electrum" />
                  <Text className="text-obsidian font-montserrat-bold text-base">
                    Guardar e imputar cargo
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
};
