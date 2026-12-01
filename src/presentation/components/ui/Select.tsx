import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';

export interface SelectOption {
  label: string;
  value: string | number;
}

interface SelectProps {
  label?: string;
  placeholder?: string;
  value?: string | number | null;
  options: SelectOption[];
  onSelect: (value: string | number) => void;
  error?: string;
  title?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  placeholder = 'Seleccionar opción',
  value,
  options,
  onSelect,
  error,
  title,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelect = (val: string | number) => {
    onSelect(val);
    setIsOpen(false);
  };

  return (
    <View className="mb-5">
      {label && (
        <Text className="mb-2 text-base font-montserrat-bold text-platinum">{label}</Text>
      )}

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setIsOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${selectedOption ? selectedOption.label : placeholder}` : placeholder}
        className={`h-[52px] flex-row items-center justify-between rounded-2xl border px-4 ${
          error
            ? 'border-danger bg-danger/10'
            : isOpen
              ? 'border-gold bg-field'
              : 'border-charcoal bg-field'
        }`}
      >
        <Text
          numberOfLines={1}
          className={`flex-1 mr-2 text-base font-montserrat ${
            selectedOption ? 'text-platinum' : 'text-ash'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons
          name="chevron-down"
          size={18}
          color={isOpen ? THEME_COLORS.gold : THEME_COLORS.platinum}
        />
      </TouchableOpacity>

      {error && <Text className="mt-1 text-xs text-danger font-montserrat">{error}</Text>}

      {/* Luxury Bottom Sheet Modal */}
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <View className="flex-1 justify-end">
          {/* Backdrop */}
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setIsOpen(false)}
            className="absolute inset-0 bg-black/80"
          />

          {/* Bottom Sheet */}
          <View className="bg-surface border-t border-charcoal rounded-t-3xl max-h-[70%] p-6 pb-10">
            <View className="w-10 h-1 rounded-full bg-charcoal self-center mb-4" />
            {/* Header */}
            <View className="flex-row items-center justify-between pb-4 mb-3 border-b border-charcoal">
              <Text className="text-xl font-display text-platinum">
                {title || label || 'Seleccionar'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsOpen(false)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole="button"
                accessibilityLabel="Cerrar selector"
                className="h-9 w-9 items-center justify-center rounded-full bg-field border border-charcoal"
              >
                <Ionicons name="close" size={18} color={THEME_COLORS.platinum} />
              </TouchableOpacity>
            </View>

            {/* Options List */}
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="always">
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <TouchableOpacity
                    key={String(option.value)}
                    activeOpacity={0.75}
                    onPress={() => handleSelect(option.value)}
                    className={`py-3.5 px-4 mb-2 rounded-2xl flex-row items-center justify-between border ${
                      isSelected
                        ? 'bg-gold/15 border-gold/40'
                        : 'bg-field border-charcoal'
                    }`}
                  >
                    <Text
                      className={`text-base font-montserrat ${
                        isSelected ? 'text-gold font-montserrat-semibold' : 'text-platinum'
                      }`}
                    >
                      {option.label}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={18} color={THEME_COLORS.gold} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};
