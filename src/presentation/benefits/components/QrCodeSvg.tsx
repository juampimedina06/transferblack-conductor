import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { generateQrCodeMatrix } from '@/core/benefits/utils/qrCodeMatrix';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  quietZone?: number;
}

/**
 * Renders a standard ISO/IEC 18004 scannable QR code on a high-contrast white surface.
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({
  value,
  size = 216,
  quietZone = 4,
}) => {
  const encoded = useMemo(() => {
    try {
      const matrix = generateQrCodeMatrix(value);
      const count = matrix.length;
      const parts: string[] = [];

      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (matrix[r][c]) {
            const x = c + quietZone;
            const y = r + quietZone;
            parts.push(`M${x},${y}h1v1h-1z`);
          }
        }
      }

      return {
        viewBoxSize: count + quietZone * 2,
        pathData: parts.join(''),
      };
    } catch {
      return null;
    }
  }, [value, quietZone]);

  if (!encoded) {
    return (
      <View
        style={{ width: size, height: size }}
        className="rounded-2xl bg-white items-center justify-center p-4"
      >
        <Text className="text-obsidian font-montserrat-semibold text-xs text-center">
          Mostrá el código alfanumérico en el comercio.
        </Text>
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Código QR del cupón de beneficio"
      className="rounded-2xl bg-white p-3 items-center justify-center"
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${encoded.viewBoxSize} ${encoded.viewBoxSize}`}
      >
        <Rect
          x={0}
          y={0}
          width={encoded.viewBoxSize}
          height={encoded.viewBoxSize}
          fill="#FFFFFF"
        />
        <Path d={encoded.pathData} fill="#090A0D" />
      </Svg>
    </View>
  );
};
