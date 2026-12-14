import React from 'react';
import { Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { THEME_COLORS } from '@/core/constants/theme';
import {
  getNavigationAppLabel,
  type NavigationAppProvider,
} from '@/core/navigation/externalNavigation';
import type { MapVisualType } from '@/presentation/settings/store/useDriverSettingsStore';

export interface NavigationMapPreviewProps {
  navigationApp: NavigationAppProvider;
  mapVisualType: MapVisualType;
  mapTrafficEnabled: boolean;
  autoLaunchExternalNavigation: boolean;
  navigationVoiceEnabled: boolean;
  navigationBluetoothAudio: boolean;
  floatingBubbleEnabled: boolean;
}

const MAP_VISUAL_LABELS: Record<MapVisualType, string> = {
  standard: 'Estándar',
  satellite: 'Satélite',
  hybrid: 'Híbrido',
};

function getExternalProviderAccent(provider: NavigationAppProvider): {
  color: string;
  bgClass: string;
  borderClass: string;
  icon: keyof typeof Ionicons.glyphMap;
  subtitle: string;
} {
  switch (provider) {
    case 'waze':
      return {
        color: '#38BDF8',
        bgClass: 'bg-[#0C2230]/95',
        borderClass: 'border-[#38BDF8]/40',
        icon: 'navigate-circle',
        subtitle: 'Alertas de tráfico en vivo',
      };
    case 'google_maps':
      return {
        color: '#34D399',
        bgClass: 'bg-[#0C261E]/95',
        borderClass: 'border-[#34D399]/40',
        icon: 'map',
        subtitle: 'Soporte de paradas intermedias',
      };
    case 'apple_maps':
      return {
        color: '#E2E8F0',
        bgClass: 'bg-[#181C24]/95',
        borderClass: 'border-white/25',
        icon: 'compass',
        subtitle: 'Navegación nativa de iOS',
      };
    default:
      return {
        color: '#276EF1',
        bgClass: 'bg-[#111622]/95',
        borderClass: 'border-white/15',
        icon: 'navigate',
        subtitle: 'Guía 3D dentro de Transfer Black',
      };
  }
}

export const NavigationMapPreview: React.FC<NavigationMapPreviewProps> = ({
  navigationApp,
  mapVisualType,
  mapTrafficEnabled,
  autoLaunchExternalNavigation,
  navigationVoiceEnabled,
  navigationBluetoothAudio,
  floatingBubbleEnabled,
}) => {
  const isSatellite = mapVisualType === 'satellite';
  const isHybrid = mapVisualType === 'hybrid';
  const isAerial = isSatellite || isHybrid;
  const showLabels = !isSatellite;
  const isExternal = navigationApp !== 'in_app';
  const providerMeta = getExternalProviderAccent(navigationApp);

  const groundFill = isAerial ? '#17231E' : '#0E131B';
  const blockFillA = isAerial ? '#26302B' : '#182030';
  const blockFillB = isAerial ? '#303937' : '#1E283B';
  const parkFill = isAerial ? '#1A3828' : '#132026';
  const waterFill = isAerial ? '#0A2230' : '#090E17';
  const roadMinor = isAerial ? (isHybrid ? 'rgba(226,232,240,0.34)' : 'rgba(180,190,185,0.22)') : '#212A3B';
  const roadMajor = isAerial ? (isHybrid ? 'rgba(241,245,249,0.52)' : 'rgba(195,204,198,0.30)') : '#2F3D56';
  const roadCasing = isAerial ? 'rgba(10,16,14,0.65)' : '#0B1018';
  const labelColor = isHybrid ? '#F8FAFC' : '#94A3B8';

  return (
    <View
      className="rounded-3xl overflow-hidden border border-charcoal bg-obsidian"
      accessibilityRole="image"
      accessibilityLabel={`Vista previa del mapa en modo ${MAP_VISUAL_LABELS[mapVisualType]} con navegación ${getNavigationAppLabel(navigationApp)}`}
    >
      <View className="h-[214px] w-full relative">
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 360 214"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <LinearGradient id="aerialOverlay" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#1B3027" stopOpacity={isAerial ? 0.5 : 0} />
              <Stop offset="55%" stopColor="#262E2A" stopOpacity={isAerial ? 0.35 : 0} />
              <Stop offset="100%" stopColor="#121D1A" stopOpacity={isAerial ? 0.55 : 0} />
            </LinearGradient>
            <LinearGradient id="bottomFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#0A0A0C" stopOpacity={0} />
              <Stop offset="100%" stopColor="#0A0A0C" stopOpacity={0.82} />
            </LinearGradient>
          </Defs>

          {/* Terreno base */}
          <Rect x="0" y="0" width="360" height="214" fill={groundFill} />
          {isAerial && <Rect x="0" y="0" width="360" height="214" fill="url(#aerialOverlay)" />}

          {/* Parque y río */}
          <Path d="M0 120 L78 106 L94 176 L0 190 Z" fill={parkFill} />
          <Path d="M276 0 L360 0 L360 72 L292 64 Z" fill={parkFill} />
          <Path
            d="M-10 38 Q95 54 182 32 T370 46 L370 64 Q266 48 182 52 T-10 58 Z"
            fill={waterFill}
          />

          {/* Manzanas / techos urbanos */}
          <Rect x="18" y="68" width="54" height="32" rx="4" fill={blockFillA} />
          <Rect x="104" y="64" width="66" height="44" rx="4" fill={blockFillB} />
          <Rect x="198" y="66" width="64" height="38" rx="4" fill={blockFillA} />
          <Rect x="106" y="124" width="58" height="46" rx="4" fill={blockFillA} />
          <Rect x="196" y="122" width="76" height="42" rx="4" fill={blockFillB} />
          <Rect x="292" y="88" width="54" height="48" rx="4" fill={blockFillA} />
          {isAerial && (
            <>
              {/* Detalles sutiles de techos en modo satelital */}
              <Rect x="112" y="72" width="22" height="14" rx="2" fill="#3C4643" opacity={0.75} />
              <Rect x="140" y="78" width="22" height="22" rx="2" fill="#47514E" opacity={0.65} />
              <Rect x="206" y="130" width="26" height="18" rx="2" fill="#3D4645" opacity={0.7} />
              <Rect x="238" y="136" width="24" height="20" rx="2" fill="#4A5450" opacity={0.65} />
              <Circle cx="36" cy="142" r="14" fill="#214A34" opacity={0.6} />
              <Circle cx="58" cy="154" r="11" fill="#1F4230" opacity={0.65} />
            </>
          )}

          {/* Calles secundarias */}
          <Path d="M0 112 L360 112" stroke={roadMinor} strokeWidth="6" />
          <Path d="M88 0 L88 214" stroke={roadMinor} strokeWidth="6" />
          <Path d="M280 0 L280 214" stroke={roadMinor} strokeWidth="6" />

          {/* Avenidas principales */}
          <Path d="M0 176 L360 176" stroke={roadCasing} strokeWidth="13" />
          <Path d="M0 176 L360 176" stroke={roadMajor} strokeWidth="9" />

          <Path d="M182 0 L182 214" stroke={roadCasing} strokeWidth="14" />
          <Path d="M182 0 L182 214" stroke={roadMajor} strokeWidth="10" />

          {/* Capa de tráfico en tiempo real */}
          {mapTrafficEnabled && (
            <>
              <Path d="M14 176 L112 176" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />
              <Path d="M116 176 L176 176" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
              <Path d="M188 176 L274 176" stroke="#EF4444" strokeWidth="3.5" strokeLinecap="round" />
              <Path d="M278 176 L350 176" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />
              <Path d="M88 68 L88 168" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
              <Path d="M280 74 L280 168" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" />
            </>
          )}

          {/* Ruta activa (estilo azul Uber con borde oscuro) */}
          <Path
            d="M116 184 L182 184 L182 112 L254 112 L254 78"
            fill="none"
            stroke="#102A6B"
            strokeWidth="10"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Path
            d="M116 184 L182 184 L182 112 L254 112 L254 78"
            fill="none"
            stroke="#276EF1"
            strokeWidth="5.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Pin de destino */}
          <Circle cx="254" cy="76" r="9" fill="#D4AF37" opacity={0.28} />
          <Circle cx="254" cy="76" r="5" fill="#D4AF37" stroke="#0A0A0C" strokeWidth="2" />

          {/* Cursor del conductor */}
          <Circle cx="116" cy="184" r="12" fill="#276EF1" opacity={0.25} />
          <Circle cx="116" cy="184" r="7.5" fill="#FFFFFF" stroke="#0A0A0C" strokeWidth="2" />
          <Polygon points="116,178 121,187 116,185 111,187" fill="#276EF1" />

          {/* Etiquetas de calles (ocultas en Satélite puro) */}
          {showLabels && (
            <>
              <SvgText
                x="194"
                y="104"
                fill={labelColor}
                fontSize="9.5"
                fontWeight="600"
              >
                Av. Colón
              </SvgText>
              <SvgText
                x="18"
                y="168"
                fill={labelColor}
                fontSize="9"
                fontWeight="600"
              >
                Bv. Chacabuco
              </SvgText>
              <SvgText
                x="266"
                y="80"
                fill="#F8FAFC"
                fontSize="9.5"
                fontWeight="700"
              >
                Destino
              </SvgText>
            </>
          )}

          {/* Degradado inferior para legibilidad del pie */}
          <Rect x="0" y="160" width="360" height="54" fill="url(#bottomFade)" />
        </Svg>

        {/* HUD Superior según app de navegación elegida */}
        <View className="absolute top-3 left-3 right-3">
          {!isExternal ? (
            <View className="flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#111622]/95 border border-white/15">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-8 h-8 rounded-xl bg-[#276EF1]/20 items-center justify-center mr-2.5">
                  <Ionicons name="arrow-redo" size={17} color="#FFFFFF" />
                </View>
                <View className="flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-white font-montserrat-bold text-xs"
                  >
                    250 m · Girá a la derecha
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-ash font-montserrat text-[11px]"
                  >
                    hacia Av. Colón · Transfer Black 3D
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                {navigationBluetoothAudio && navigationVoiceEnabled && (
                  <Ionicons name="bluetooth" size={14} color="#38BDF8" />
                )}
                <Ionicons
                  name={navigationVoiceEnabled ? 'volume-high' : 'volume-mute'}
                  size={16}
                  color={navigationVoiceEnabled ? THEME_COLORS.gold : THEME_COLORS.ash}
                />
              </View>
            </View>
          ) : (
            <View
              className={`flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl border ${providerMeta.bgClass} ${providerMeta.borderClass}`}
            >
              <View className="flex-row items-center flex-1 mr-2">
                <Ionicons
                  name={providerMeta.icon}
                  size={20}
                  color={providerMeta.color}
                />
                <View className="ml-2.5 flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-platinum font-montserrat-bold text-xs"
                  >
                    Navegando en {getNavigationAppLabel(navigationApp)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-ash font-montserrat text-[11px]"
                  >
                    {providerMeta.subtitle}
                  </Text>
                </View>
              </View>

              {autoLaunchExternalNavigation && (
                <View className="px-2 py-0.5 rounded-full bg-gold/15 border border-gold/40">
                  <Text className="text-gold font-montserrat-semibold text-[10px]">
                    AUTO
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Mini esfera flotante de retorno (solo cuando usa navegador externo en Android) */}
        {Platform.OS === 'android' && isExternal && floatingBubbleEnabled && (
          <View className="absolute right-3 bottom-10 w-9 h-9 rounded-full bg-obsidian border border-gold items-center justify-center">
            <Ionicons name="car-sport" size={15} color={THEME_COLORS.gold} />
          </View>
        )}

        {/* Pie discreto con resumen en vivo */}
        <View className="absolute bottom-2.5 left-3.5 right-3.5 flex-row items-center justify-between">
          <Text className="text-platinum/90 font-montserrat-semibold text-[11px]">
            Vista: {MAP_VISUAL_LABELS[mapVisualType]}
            {mapTrafficEnabled ? ' · Tráfico en vivo' : ''}
          </Text>
          <Text className="text-ash font-montserrat text-[10px] uppercase tracking-wider">
            Vista previa
          </Text>
        </View>
      </View>
    </View>
  );
};
