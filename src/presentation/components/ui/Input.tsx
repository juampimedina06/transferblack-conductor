import React, { useState } from 'react';
import { StyleSheet, View, Text, TextInput, TextInputProps, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';
import { VisualGradient } from './VisualGradient';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  isPassword?: boolean;
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, InputProps>(({
  label,
  error,
  isPassword,
  secureTextEntry,
  editable = true,
  onFocus,
  onBlur,
  ...props
}, ref): React.JSX.Element => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>(undefined);

  const isPasswordField = isPassword || secureTextEntry;
  const isSecure = isPasswordField ? !isPasswordVisible : false;
  const isDisabled = editable === false;

  return (
    <View className="mb-5">
      {label ? (
        <Text className="mb-2 text-sm font-montserrat-semibold text-platinum">{label}</Text>
      ) : null}
      <View
        className={`relative h-[52px] flex-row items-center overflow-hidden rounded-2xl px-4 ${
          error
            ? 'border-[1.5px] border-danger bg-danger-surface'
            : isDisabled
              ? 'border border-charcoal bg-surface'
              : isFocused
                ? 'border-[1.5px] border-gold bg-field'
                : 'border border-charcoal bg-field'
        }`}
      >
        {!error && !isDisabled ? <VisualGradient tone="field" /> : null}
        {error ? <VisualGradient tone="garnet" /> : null}
        <View pointerEvents="none" style={styles.innerTopShadow} />

        <TextInput
          ref={ref}
          {...props}
          editable={editable}
          className={`flex-1 h-full text-base font-montserrat pr-2 py-0 ${
            isDisabled ? 'text-ash' : 'text-platinum'
          }`}
          placeholderTextColor={props.placeholderTextColor ?? THEME_COLORS.ash}
          selectionColor={THEME_COLORS.gold}
          cursorColor={THEME_COLORS.gold}
          secureTextEntry={isSecure}
          selection={props.selection ?? selection}
          onSelectionChange={(e) => {
            setSelection(e.nativeEvent.selection);
            props.onSelectionChange?.(e);
          }}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[{ paddingVertical: 0, textAlignVertical: 'center', includeFontPadding: false }, props.style]}
        />
        {isPasswordField ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => {
              if (typeof props.value === 'string') {
                setSelection({ start: props.value.length, end: props.value.length });
              }
              setIsPasswordVisible(!isPasswordVisible);
            }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={isFocused ? THEME_COLORS.gold : THEME_COLORS.ash}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? (
        <View className="mt-1.5 flex-row items-center gap-1.5">
          <Ionicons name="alert-circle-outline" size={14} color={THEME_COLORS.danger} />
          <Text className="text-xs text-danger font-montserrat-medium flex-1">{error}</Text>
        </View>
      ) : null}
    </View>
  );
});

Input.displayName = 'Input';

const styles = StyleSheet.create({
  innerTopShadow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
});
