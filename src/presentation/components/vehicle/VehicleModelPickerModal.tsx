import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import {
  POPULAR_VEHICLE_BRANDS,
  slugifyVehicleToken,
} from '@/core/vehicle/data/vehicleCatalog';
import type { VehicleCatalogModel } from '@/core/vehicle/interface/vehicleCatalog.interface';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { StatusPill } from '@/presentation/components/ui/StatusPill';

interface VehicleModelPickerModalProps {
  visible: boolean;
  models: VehicleCatalogModel[];
  selectedSlug?: string | null;
  onSelectModel: (model: VehicleCatalogModel) => void;
  onSelectManual: () => void;
  onClose: () => void;
}

const ALL_BRANDS = 'ALL';

export const VehicleModelPickerModal: React.FC<VehicleModelPickerModalProps> = ({
  visible,
  models,
  selectedSlug,
  onSelectModel,
  onSelectManual,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>(ALL_BRANDS);
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24) + 8;
  const bottomPadding = Math.max(insets.bottom, 16);

  const brandChips = useMemo(() => {
    const present = new Set(models.map((m) => m.brand));
    const orderedPopular = POPULAR_VEHICLE_BRANDS.filter((b) => present.has(b));
    const extras = Array.from(present)
      .filter((b) => !orderedPopular.includes(b))
      .sort((a, b) => a.localeCompare(b, 'es'));
    return [ALL_BRANDS, ...orderedPopular, ...extras];
  }, [models]);

  const filteredModels = useMemo(() => {
    const query = slugifyVehicleToken(searchQuery);
    return models
      .filter((item) => {
        if (selectedBrand !== ALL_BRANDS && item.brand !== selectedBrand) {
          return false;
        }
        if (!query) return true;
        const haystack = slugifyVehicleToken(`${item.brand} ${item.model} ${item.vehicleType}`);
        return haystack.includes(query);
      })
      .sort((a, b) => {
        if (a.popular && !b.popular) return -1;
        if (!a.popular && b.popular) return 1;
        return `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`, 'es');
      });
  }, [models, searchQuery, selectedBrand]);

  const handleClose = () => {
    setSearchQuery('');
    setSelectedBrand(ALL_BRANDS);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-obsidian" style={{ paddingTop: topPadding }}>
        {/* Header */}
        <View className="px-5 py-3 flex-row items-center justify-between">
          <CircleIconButton
            icon="close"
            accessibilityLabel="Cerrar selector de vehículo"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              handleClose();
            }}
          />
          <View className="flex-1 ml-4">
            <Text className="text-platinum font-display text-xl">Elegí tu vehículo</Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Autocompleta categoría y plazas al instante
            </Text>
          </View>
        </View>

        {/* Search input */}
        <View className="px-5 mt-2 mb-3">
          <View className="flex-row items-center bg-field border border-charcoal rounded-2xl px-4 h-12">
            <Ionicons name="search-outline" size={18} color={THEME_COLORS.ash} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Buscá marca o modelo (ej: Corolla, SW4, Clase C)"
              placeholderTextColor={THEME_COLORS.ashMuted}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="search"
              className="flex-1 text-platinum font-montserrat text-sm ml-2.5"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close-circle" size={18} color={THEME_COLORS.ash} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Brand filter chips */}
        <View className="mb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
          >
            {brandChips.map((brand) => {
              const isActive = selectedBrand === brand;
              const label = brand === ALL_BRANDS ? 'Todas las marcas' : brand;
              return (
                <TouchableOpacity
                  key={brand}
                  activeOpacity={0.85}
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedBrand(brand);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`Filtrar por ${label}`}
                  className={`h-9 px-4 rounded-full border items-center justify-center ${
                    isActive ? 'bg-gold border-gold' : 'bg-field border-charcoal'
                  }`}
                >
                  <Text
                    className={`text-xs ${
                      isActive
                        ? 'text-obsidian font-montserrat-bold'
                        : 'text-platinum font-montserrat-medium'
                    }`}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Model list */}
        <FlatList
          data={filteredModels}
          keyExtractor={(item) => item.slug}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const isSelected = selectedSlug === item.slug;
            return (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onSelectModel(item);
                  handleClose();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${item.brand} ${item.model}, ${item.vehicleType}, ${item.defaultSeats} plazas`}
                className={`mb-2.5 px-4 py-3.5 rounded-2xl border flex-row items-center justify-between ${
                  isSelected
                    ? 'bg-warning-surface border-gold'
                    : 'bg-surface border-charcoal'
                }`}
              >
                <View className="flex-1 mr-3">
                  <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1.2px]">
                    {item.brand}
                  </Text>
                  <Text
                    className={`font-montserrat-bold text-[15px] mt-0.5 ${
                      isSelected ? 'text-gold' : 'text-platinum'
                    }`}
                    numberOfLines={1}
                  >
                    {item.model}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2">
                  <StatusPill
                    label={`${item.vehicleType} · ${item.defaultSeats}p`}
                    variant={item.segment === 'premium' ? 'electrum' : 'rhodium'}
                    className="px-2.5 py-0.5"
                  />
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={20} color={THEME_COLORS.gold} />
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View className="py-10 items-center px-4">
              <Ionicons name="car-sport-outline" size={32} color={THEME_COLORS.ashMuted} />
              <Text className="text-platinum font-montserrat-bold text-sm text-center mt-3">
                No encontramos ese modelo en el catálogo
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center mt-1 leading-5">
                Podés cargarlo manualmente tocando el botón de abajo.
              </Text>
            </View>
          }
        />

        {/* Manual escape hatch footer */}
        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: bottomPadding }}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onSelectManual();
              handleClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Ingresar marca y modelo manualmente"
            className="w-full h-12 rounded-full bg-field border border-charcoal flex-row items-center justify-center"
          >
            <Ionicons name="create-outline" size={16} color={THEME_COLORS.gold} />
            <Text className="text-gold font-montserrat-semibold text-xs ml-2">
              Mi modelo no está en la lista · Cargar manual
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
