import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { deleteDriverAccount } from '@/core/driver/actions/driver.actions';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  visible,
  onClose,
}) => {
  const logout = useAuthStore((state) => state.logout);

  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClose = () => {
    if (isDeleting) return;
    setPassword('');
    setReason('');
    setShowPassword(false);
    setErrorMessage(null);
    onClose();
  };

  const handleDelete = async () => {
    if (!password.trim()) {
      setErrorMessage('Debés ingresar tu contraseña para confirmar la eliminación.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    try {
      setIsDeleting(true);
      setErrorMessage(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      await deleteDriverAccount({
        password: password.trim(),
        reason: reason.trim() ? reason.trim() : undefined,
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Cierre de sesión atómico y purga de estado local tras la eliminación en el backend
      await logout();
      handleClose();
      router.replace('/auth/login' as any);
    } catch (err: any) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const serverMessage =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        'No se pudo procesar la eliminación de la cuenta. Verificá tu contraseña o comunicate con soporte.';
      setErrorMessage(serverMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-center items-center bg-black/80 px-4"
      >
        <View className="w-full max-w-sm bg-surface border border-charcoal rounded-3xl p-6 shadow-2xl">
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header con icono de advertencia */}
            <View className="items-center mb-5">
              <View className="w-14 h-14 rounded-2xl bg-danger/10 border border-danger/30 items-center justify-center mb-3">
                <Ionicons name="warning-outline" size={28} color="#F87171" />
              </View>
              <Text className="text-platinum font-display text-xl text-center">
                Eliminar cuenta
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center mt-1">
                Esta acción es permanente e irreversible
              </Text>
            </View>

            {/* Condiciones y detalles */}
            <View className="bg-[#291216] border border-danger/30 rounded-2xl p-3.5 mb-4 gap-1.5">
              <Text className="text-danger font-montserrat-semibold text-xs">
                Tené en cuenta:
              </Text>
              <Text className="text-platinum/85 font-montserrat text-xs leading-4">
                • Tus datos personales serán completamente anonimizados.
              </Text>
              <Text className="text-platinum/85 font-montserrat text-xs leading-4">
                • Tu perfil de conductor será dado de baja de inmediato.
              </Text>
              <Text className="text-platinum/85 font-montserrat text-xs leading-4">
                • No podés tener viajes activos, viajes programados, deudas ni retiros pendientes.
              </Text>
            </View>

            {/* Error banner si hubo fallo */}
            {errorMessage && (
              <View className="bg-danger/10 border border-danger/40 rounded-2xl p-3 mb-4 flex-row items-center">
                <Ionicons name="alert-circle-outline" size={18} color="#F87171" />
                <Text className="text-danger font-montserrat-medium text-xs flex-1 ml-2">
                  {errorMessage}
                </Text>
              </View>
            )}

            {/* Input Contraseña */}
            <View className="mb-4">
              <Text className="text-ash font-montserrat-medium text-xs mb-1.5">
                Ingresá tu contraseña para confirmar
              </Text>
              <View className="flex-row items-center bg-field border border-charcoal rounded-2xl px-3.5 py-3">
                <Ionicons name="lock-closed-outline" size={18} color="#9CA1B5" />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder="Tu contraseña actual"
                  placeholderTextColor="#71717A"
                  autoCapitalize="none"
                  className="flex-1 text-platinum font-montserrat text-sm ml-2.5"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#9CA1B5"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Input Motivo (opcional) */}
            <View className="mb-6">
              <Text className="text-ash font-montserrat-medium text-xs mb-1.5">
                Motivo de la baja (opcional)
              </Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                maxLength={500}
                multiline
                numberOfLines={3}
                placeholder="¿Por qué decidiste irte?"
                placeholderTextColor="#71717A"
                className="bg-field border border-charcoal rounded-2xl px-3.5 py-2.5 text-platinum font-montserrat text-sm min-h-[72px]"
                style={{ textAlignVertical: 'top' }}
              />
            </View>

            {/* Acciones */}
            <View className="gap-3">
              <TouchableOpacity
                onPress={handleDelete}
                disabled={isDeleting || !password.trim()}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Eliminar mi cuenta definitivamente"
                className={`w-full min-h-[52px] rounded-full flex-row items-center justify-center border ${
                  isDeleting || !password.trim()
                    ? 'bg-[#291216]/60 border-danger/20 opacity-60'
                    : 'bg-[#2B1419] border-danger/50'
                }`}
              >
                {isDeleting ? (
                  <>
                    <ActivityIndicator size="small" color="#F87171" />
                    <Text className="text-danger font-montserrat-bold text-sm ml-2">
                      Eliminando cuenta...
                    </Text>
                  </>
                ) : (
                  <Text className="text-danger font-montserrat-bold text-sm">
                    Eliminar mi cuenta definitivamente
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleClose}
                disabled={isDeleting}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Cancelar"
                className="w-full min-h-[48px] rounded-full bg-field border border-charcoal items-center justify-center"
              >
                <Text className="text-platinum font-montserrat-semibold text-sm">
                  Cancelar
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

