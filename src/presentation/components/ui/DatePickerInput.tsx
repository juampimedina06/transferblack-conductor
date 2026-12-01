import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  Modal,
} from 'react-native';
import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';
import { Button } from './Button';

interface DatePickerInputProps {
  label?: string;
  placeholder?: string;
  value?: string | null;
  onChangeDate: (dateStr: string) => void;
  error?: string;
  title?: string;
  minYear?: number;
  maxYear?: number;
  containerClassName?: string;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export const DatePickerInput: React.FC<DatePickerInputProps> = ({
  label,
  placeholder = 'AAAA-MM-DD',
  value,
  onChangeDate,
  error,
  title,
  minYear = 1950,
  maxYear = new Date().getFullYear(),
  containerClassName = 'mb-5',
}) => {
  const [showPicker, setShowPicker] = useState(false);

  const minDate = minYear ? new Date(minYear, 0, 1) : undefined;
  const maxDate = maxYear ? new Date(maxYear, 11, 31) : undefined;

  // Parse local date safely without timezone offset shift; default to today clamped within [minDate, maxDate]
  const parseDate = (val?: string | null): Date => {
    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const [y, m, d] = val.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (minDate && today < minDate) {
      return new Date(minDate.getTime());
    }
    if (maxDate && today > maxDate) {
      return new Date(maxDate.getTime());
    }
    return today;
  };

  const [tempDate, setTempDate] = useState<Date>(() => parseDate(value));

  const handleOpen = () => {
    setTempDate(parseDate(value));
    setShowPicker(true);
  };

  // Android fires onValueChange only when the user picks a date; onDismiss covers the cancel case.
  const handleAndroidPick = (_event: DateTimePickerChangeEvent, selectedDate?: Date) => {
    setShowPicker(false);
    if (selectedDate) {
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      onChangeDate(`${year}-${month}-${day}`);
    }
  };

  const handleIosConfirm = () => {
    const year = tempDate.getFullYear();
    const month = String(tempDate.getMonth() + 1).padStart(2, '0');
    const day = String(tempDate.getDate()).padStart(2, '0');
    onChangeDate(`${year}-${month}-${day}`);
    setShowPicker(false);
  };

  const formatDisplay = (val: string) => {
    if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
    const [y, m, d] = val.split('-');
    const monthName = MONTH_NAMES[parseInt(m, 10) - 1];
    return `${parseInt(d, 10)} de ${monthName} de ${y}`;
  };

  return (
    <View className={containerClassName}>
      {label && (
        <Text className="mb-2 text-base font-montserrat-bold text-platinum">{label}</Text>
      )}

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${value ? formatDisplay(value) : placeholder}` : placeholder}
        className={`h-[52px] flex-row items-center justify-between rounded-2xl border px-4 ${
          error
            ? 'border-danger bg-danger/10'
            : showPicker
              ? 'border-gold bg-field'
              : 'border-charcoal bg-field'
        }`}
      >
        <Text
          numberOfLines={1}
          className={`flex-1 mr-2 text-base font-montserrat ${
            value ? 'text-platinum' : 'text-ash'
          }`}
        >
          {value ? formatDisplay(value) : placeholder}
        </Text>
        <Ionicons
          name="calendar-outline"
          size={19}
          color={showPicker ? THEME_COLORS.gold : THEME_COLORS.ash}
        />
      </TouchableOpacity>

      {error && <Text className="mt-1 text-xs text-danger font-montserrat">{error}</Text>}

      {/* Android: Native DatePickerDialog dialog */}
      {Platform.OS === 'android' && showPicker && (
        <DateTimePicker
          value={parseDate(value)}
          mode="date"
          display="default"
          minimumDate={minDate}
          maximumDate={maxDate}
          onValueChange={handleAndroidPick}
          onDismiss={() => setShowPicker(false)}
        />
      )}

      {/* iOS: Native Wheel Picker in Bottom Sheet */}
      {Platform.OS === 'ios' && (
        <Modal
          visible={showPicker}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPicker(false)}
        >
          <View className="flex-1 justify-end">
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setShowPicker(false)}
              className="absolute inset-0 bg-black/80"
            />
            <View className="bg-surface border-t border-charcoal rounded-t-3xl p-6 pb-10">
              <View className="w-10 h-1 rounded-full bg-charcoal self-center mb-4" />
              <View className="flex-row items-center justify-between pb-4 mb-4 border-b border-charcoal">
                <Text className="text-xl font-display text-platinum">
                  {title || label || 'Seleccionar fecha'}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowPicker(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar selector de fecha"
                  className="h-9 w-9 items-center justify-center rounded-full bg-field border border-charcoal"
                >
                  <Ionicons name="close" size={18} color={THEME_COLORS.platinum} />
                </TouchableOpacity>
              </View>

              <DateTimePicker
                value={tempDate}
                mode="date"
                display="spinner"
                themeVariant="dark"
                minimumDate={minDate}
                maximumDate={maxDate}
                onValueChange={(_event: DateTimePickerChangeEvent, date?: Date) => {
                  if (date) setTempDate(date);
                }}
              />

              <View className="mt-6">
                <Button
                  label="Confirmar fecha"
                  variant="primary"
                  onPress={handleIosConfirm}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};
