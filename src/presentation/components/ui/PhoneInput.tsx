import React, { useState, useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';

export interface CountryDialCode {
  country: string;
  code: string;
  flag: string;
}

export const COUNTRIES_DIAL_CODES: CountryDialCode[] = [
  { country: 'Argentina', code: '+54', flag: '🇦🇷' },
  { country: 'Uruguay', code: '+598', flag: '🇺🇾' },
  { country: 'Chile', code: '+56', flag: '🇨🇱' },
  { country: 'Brasil', code: '+55', flag: '🇧🇷' },
  { country: 'Paraguay', code: '+595', flag: '🇵🇾' },
  { country: 'Bolivia', code: '+591', flag: '🇧🇴' },
  { country: 'Perú', code: '+51', flag: '🇵🇪' },
  { country: 'Colombia', code: '+57', flag: '🇨🇴' },
  { country: 'México', code: '+52', flag: '🇲🇽' },
  { country: 'Estados Unidos / Canadá', code: '+1', flag: '🇺🇸' },
  { country: 'España', code: '+34', flag: '🇪🇸' },
];

interface PhoneInputProps extends Omit<TextInputProps, 'onChange' | 'value'> {
  label?: string;
  value?: string;
  onChangePhone: (fullPhone: string) => void;
  error?: string;
  defaultCountryCode?: string;
}

export const PhoneInput = forwardRef<React.ComponentRef<typeof TextInput>, PhoneInputProps>(
  (
    {
      label = 'Número de Teléfono',
      value = '',
      onChangePhone,
      error,
      defaultCountryCode = '+54',
      onBlur,
      onFocus,
      ...textInputProps
    },
    ref
  ) => {
    const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
    useImperativeHandle(ref, () => inputRef.current as React.ComponentRef<typeof TextInput>);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    // Encontrar código inicial a partir del valor existente o el default (+54)
    const findInitialCountry = useCallback((val: string): CountryDialCode => {
      if (val && val.startsWith('+')) {
        // Ordenar por longitud descendente para matchear códigos más específicos primero
        const matched = [...COUNTRIES_DIAL_CODES]
          .sort((a, b) => b.code.length - a.code.length)
          .find((c) => val.startsWith(c.code));
        if (matched) return matched;
      }
      return (
        COUNTRIES_DIAL_CODES.find((c) => c.code === defaultCountryCode) ||
        COUNTRIES_DIAL_CODES[0]
      );
    }, [defaultCountryCode]);

    const initialCountry = findInitialCountry(value);
    const [selectedCountry, setSelectedCountry] = useState<CountryDialCode>(initialCountry);

    // Extraer dígitos nacionales del valor completo
    const getNationalDigits = useCallback((fullVal: string, code: string) => {
      if (!fullVal) return '';
      if (fullVal.startsWith(code)) {
        return fullVal.slice(code.length);
      }
      return fullVal.replace(/^\+\d+/, '');
    }, []);

    const [nationalNumber, setNationalNumber] = useState(
      getNationalDigits(value, initialCountry.code)
    );

    // Sincronizar si cambia el value externo
    useEffect(() => {
      if (value) {
        const country = findInitialCountry(value);
        setSelectedCountry(country);
        setNationalNumber(getNationalDigits(value, country.code));
      } else {
        setNationalNumber('');
      }
    }, [value, findInitialCountry, getNationalDigits]);

    const handleTextChange = (text: string) => {
      // Limpiar todo lo que no sea dígito
      const digits = text.replace(/\D/g, '');
      setNationalNumber(digits);

      if (digits.length > 0) {
        onChangePhone(`${selectedCountry.code}${digits}`);
      } else {
        onChangePhone('');
      }
    };

    const handleSelectCountry = (country: CountryDialCode) => {
      setSelectedCountry(country);
      setIsModalOpen(false);

      if (nationalNumber.length > 0) {
        onChangePhone(`${country.code}${nationalNumber}`);
      }
      // Re-enfocar el input de texto
      setTimeout(() => inputRef.current?.focus(), 150);
    };

    return (
      <View className="mb-5">
        {label && (
          <Text className="mb-2 text-base font-montserrat-bold text-platinum">{label}</Text>
        )}

        <View className="flex-row gap-2.5 items-center">
          {/* Country Selector Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setIsModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Código de país ${selectedCountry.country} ${selectedCountry.code}`}
            className={`h-[52px] px-3.5 rounded-2xl border flex-row items-center justify-center gap-1.5 ${
              error
                ? 'border-danger bg-danger/10'
                : isModalOpen
                  ? 'border-gold bg-field'
                  : 'border-charcoal bg-field'
            }`}
            style={{ minWidth: 96 }}
          >
            <Text className="text-platinum font-montserrat-bold text-base">
              {selectedCountry.code}
            </Text>
            <Ionicons
              name="caret-down"
              size={11}
              color={isModalOpen ? THEME_COLORS.gold : THEME_COLORS.platinum}
            />
          </TouchableOpacity>

          {/* National Number Input */}
          <View
            className={`flex-1 h-[52px] flex-row items-center rounded-2xl border px-4 ${
              error
                ? 'border-danger bg-danger/10'
                : isFocused
                  ? 'border-gold bg-field'
                  : 'border-charcoal bg-field'
            }`}
          >
            <TextInput
              ref={inputRef}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              placeholder="11 1234-5678"
              placeholderTextColor={THEME_COLORS.ash}
              value={nationalNumber}
              onChangeText={handleTextChange}
              onFocus={(e) => {
                setIsFocused(true);
                onFocus?.(e);
              }}
              onBlur={(e) => {
                setIsFocused(false);
                onBlur?.(e);
              }}
              className="flex-1 h-full text-base text-white font-montserrat py-0"
              style={{ paddingVertical: 0, textAlignVertical: 'center', includeFontPadding: false }}
              {...textInputProps}
            />
          </View>
        </View>

        {error && <Text className="mt-1 text-xs text-danger font-montserrat">{error}</Text>}

        {/* Modal Selección de País */}
        <Modal
          visible={isModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsModalOpen(false)}
        >
          <View className="flex-1 justify-end">
            {/* Backdrop */}
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/80"
            />

            {/* Bottom Sheet */}
            <View className="bg-surface border-t border-charcoal rounded-t-3xl max-h-[70%] p-6 pb-10">
              <View className="w-10 h-1 rounded-full bg-charcoal self-center mb-4" />
              <View className="flex-row items-center justify-between pb-4 mb-3 border-b border-charcoal">
                <Text className="text-xl font-display text-platinum">
                  Código de país
                </Text>
                <TouchableOpacity
                  onPress={() => setIsModalOpen(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar selector de país"
                  className="h-9 w-9 items-center justify-center rounded-full bg-field border border-charcoal"
                >
                  <Ionicons name="close" size={18} color={THEME_COLORS.platinum} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="always">
                {COUNTRIES_DIAL_CODES.map((item) => {
                  const isSelected = item.code === selectedCountry.code;
                  return (
                    <TouchableOpacity
                      key={item.code + item.country}
                      activeOpacity={0.75}
                      onPress={() => handleSelectCountry(item)}
                      className={`py-3.5 px-4 mb-2 rounded-2xl flex-row items-center justify-between border ${
                        isSelected
                          ? 'bg-gold/15 border-gold/40'
                          : 'bg-field border-charcoal'
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <Text className="text-2xl">{item.flag}</Text>
                        <View>
                          <Text
                            className={`text-base font-montserrat ${
                              isSelected ? 'text-gold font-montserrat-semibold' : 'text-platinum'
                            }`}
                          >
                            {item.country}
                          </Text>
                          <Text className="text-xs text-ash font-montserrat">
                            Prefijo internacional
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row items-center gap-2">
                        <Text
                          className={`text-base font-montserrat-bold ${
                            isSelected ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          {item.code}
                        </Text>
                        {isSelected && (
                          <Ionicons name="checkmark" size={18} color={THEME_COLORS.gold} />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }
);

PhoneInput.displayName = 'PhoneInput';
