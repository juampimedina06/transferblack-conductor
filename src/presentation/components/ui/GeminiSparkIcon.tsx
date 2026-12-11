import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { THEME_COLORS } from '../../../core/constants/theme';

interface GeminiSparkIconProps {
  size?: number;
  muted?: boolean;
  tone?: 'gold' | 'gemini';
}

/**
 * Ícono vectorial de 4 puntas estilo Google Gemini para atribución descriptiva
 * del asistente de lectura documental con IA.
 */
export const GeminiSparkIcon: React.FC<GeminiSparkIconProps> = ({
  size = 20,
  muted = false,
  tone = 'gold',
}) => {
  const gradientId = useId();
  const fill = muted
    ? '#6E6B7B'
    : tone === 'gold'
      ? THEME_COLORS.gold
      : `url(#${gradientId})`;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {tone === 'gemini' && !muted && (
        <Defs>
          <LinearGradient
            id={gradientId}
            x1="2"
            y1="2"
            x2="22"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#4285F4" />
            <Stop offset="52%" stopColor="#9B72CB" />
            <Stop offset="100%" stopColor="#D96570" />
          </LinearGradient>
        </Defs>
      )}
      <Path
        d="M12 2C12.35 7.15 16.85 11.65 22 12C16.85 12.35 12.35 16.85 12 22C11.65 16.85 7.15 12.35 2 12C7.15 11.65 11.65 7.15 12 2Z"
        fill={fill}
      />
    </Svg>
  );
};
