import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  findVehicleColorOption,
  resolveVehicleImageCandidates,
} from '@/core/vehicle/data/vehicleCatalog';
import type {
  VehicleCatalogModel,
  VehicleCategoryType,
} from '@/core/vehicle/interface/vehicleCatalog.interface';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';

interface VehiclePreviewImageProps {
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  vehicleType?: VehicleCategoryType | string | null;
  catalogSlug?: string | null;
  explicitImageUrl?: string | null;
  catalog?: VehicleCatalogModel[];
  cdnBaseUrl?: string | null;
  height?: number;
  className?: string;
}

const getSilhouetteBodyPath = (vehicleType?: string | null): string => {
  const normalized = (vehicleType || '').toLowerCase();
  if (normalized.includes('van') || normalized.includes('monovolumen')) {
    // Executive van silhouette
    return 'M30 82 L30 50 Q32 34 52 32 L162 32 Q188 32 204 46 L224 52 Q232 55 232 68 L232 82 L208 82 A17 17 0 0 0 174 82 L88 82 A17 17 0 0 0 54 82 Z';
  }
  if (normalized.includes('suv') || normalized.includes('blindado')) {
    // Executive SUV silhouette
    return 'M28 82 L32 54 Q36 42 54 40 L76 38 L100 28 L166 28 Q184 28 198 44 L224 52 Q232 55 232 68 L232 82 L208 82 A17 17 0 0 0 174 82 L88 82 A17 17 0 0 0 54 82 Z';
  }
  // Executive sedan silhouette (default)
  return 'M24 82 L28 60 Q32 50 48 48 L78 46 L106 30 L162 30 Q180 30 198 48 L224 54 Q234 57 234 68 L234 82 L208 82 A17 17 0 0 0 174 82 L88 82 A17 17 0 0 0 54 82 Z';
};

export const VehiclePreviewImage: React.FC<VehiclePreviewImageProps> = ({
  brand,
  model,
  color,
  vehicleType,
  catalogSlug,
  explicitImageUrl,
  catalog = DEFAULT_VEHICLE_CATALOG_MODELS,
  cdnBaseUrl,
  height = 128,
  className = '',
}) => {
  const candidates = useMemo(
    () =>
      resolveVehicleImageCandidates({
        brand,
        model,
        color,
        vehicleType,
        catalogSlug,
        explicitImageUrl,
        catalog,
        cdnBaseUrl,
      }),
    [brand, model, color, vehicleType, catalogSlug, explicitImageUrl, catalog, cdnBaseUrl]
  );

  const candidatesKey = candidates.join('|');
  const [attemptState, setAttemptState] = useState<{ key: string; index: number }>({
    key: candidatesKey,
    index: 0,
  });
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  const currentIndex = attemptState.key === candidatesKey ? attemptState.index : 0;
  const activeUrl = candidates[currentIndex] ?? null;
  const isImageLoaded = Boolean(activeUrl && loadedUrl === activeUrl);

  const colorOpt = findVehicleColorOption(color);
  const bodyPath = getSilhouetteBodyPath(vehicleType);
  const isLightPaint = colorOpt.slug === 'blanco' || colorOpt.slug === 'gris-plata' || colorOpt.slug === 'amarillo';
  const strokeColor = isLightPaint ? '#A1A1AA' : '#D4AF37';

  return (
    <View
      className={`w-full rounded-2xl bg-field border border-charcoal overflow-hidden items-center justify-center relative ${className}`}
      style={{ height }}
    >
      {activeUrl ? (
        <>
          {!isImageLoaded && (
            <SkeletonBox className="absolute inset-0 w-full h-full rounded-2xl" />
          )}
          <Image
            source={{ uri: activeUrl }}
            style={{ width: '100%', height: '100%' }}
            contentFit="contain"
            transition={220}
            cachePolicy="memory-disk"
            onLoad={() => setLoadedUrl(activeUrl)}
            onError={() => {
              setAttemptState({ key: candidatesKey, index: currentIndex + 1 });
            }}
          />
        </>
      ) : (
        <View className="w-full h-full items-center justify-center px-4">
          <Svg width="220" height="92" viewBox="0 0 260 108">
            <Defs>
              <LinearGradient id="studioFloor" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#D4AF37" stopOpacity="0.02" />
                <Stop offset="0.5" stopColor="#D4AF37" stopOpacity="0.22" />
                <Stop offset="1" stopColor="#D4AF37" stopOpacity="0.02" />
              </LinearGradient>
            </Defs>
            {/* Studio floor reflection */}
            <Ellipse cx="130" cy="92" rx="108" ry="8" fill="url(#studioFloor)" />
            {/* Car body tinted to selected paint color */}
            <Path
              d={bodyPath}
              fill={colorOpt.hex}
              stroke={strokeColor}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {/* Cabin glass highlight */}
            <Path
              d="M90 46 L110 34 L158 34 L182 46 Z"
              fill="#0A090C"
              fillOpacity={0.62}
              stroke="#E4E4E5"
              strokeOpacity={0.22}
              strokeWidth={1}
            />
            {/* Front & rear alloy wheels */}
            <Circle cx="71" cy="82" r="14" fill="#0A090C" stroke="#A1A1AA" strokeWidth={2.2} />
            <Circle cx="71" cy="82" r="6" fill="#27272A" stroke="#D4AF37" strokeWidth={1.2} />
            <Circle cx="191" cy="82" r="14" fill="#0A090C" stroke="#A1A1AA" strokeWidth={2.2} />
            <Circle cx="191" cy="82" r="6" fill="#27272A" stroke="#D4AF37" strokeWidth={1.2} />
          </Svg>
          <Text
            className="text-ash-muted font-montserrat-medium text-[10px] tracking-[1px] uppercase -mt-1"
            numberOfLines={1}
          >
            {brand && model ? `${brand} ${model} · ${colorOpt.shortLabel}` : `Vista previa · ${colorOpt.shortLabel}`}
          </Text>
        </View>
      )}
    </View>
  );
};
