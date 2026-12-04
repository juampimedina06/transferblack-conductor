/**
 * Pure TypeScript ISO/IEC 18004 QR Code encoder (Byte mode, Error Correction Level L, Versions 1..20).
 * Produces a 100% standard scannable boolean matrix (true = dark module) for `react-native-svg`.
 */

// Version 1..20 specs for Error Correction Level L:
// [totalCodewords, ecCodewordsPerBlock, group1Blocks, group1DataCodewords, group2Blocks, group2DataCodewords]
const VERSION_L_SPECS: [number, number, number, number, number, number][] = [
  [26, 7, 1, 19, 0, 0], // V1 (max 17 bytes)
  [44, 10, 1, 34, 0, 0], // V2 (32)
  [70, 15, 1, 55, 0, 0], // V3 (53)
  [100, 20, 1, 80, 0, 0], // V4 (78)
  [134, 26, 1, 108, 0, 0], // V5 (106)
  [172, 18, 2, 68, 0, 0], // V6 (134)
  [196, 20, 2, 78, 0, 0], // V7 (154)
  [242, 24, 2, 97, 0, 0], // V8 (192)
  [292, 30, 2, 116, 0, 0], // V9 (230)
  [346, 18, 2, 68, 2, 69], // V10 (271)
  [404, 20, 4, 81, 0, 0], // V11 (321)
  [466, 24, 2, 92, 2, 93], // V12 (367)
  [532, 26, 4, 107, 0, 0], // V13 (425)
  [581, 30, 3, 115, 1, 116], // V14 (458)
  [655, 22, 5, 87, 1, 88], // V15 (520)
  [733, 24, 5, 98, 1, 99], // V16 (586)
  [815, 28, 1, 107, 5, 108], // V17 (644)
  [901, 30, 5, 120, 1, 121], // V18 (718)
  [991, 28, 3, 113, 4, 114], // V19 (792)
  [1085, 28, 3, 107, 5, 108], // V20 (858)
];

const ALIGNMENT_PATTERNS: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
];

// Format info 15-bit strings for EC Level L (01) and masks 0..7 (precomputed with BCH + XOR 0x5412)
const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

// Version info 18-bit strings for versions 7..20
const VERSION_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
  11: 0x0bbf6,
  12: 0x0c762,
  13: 0x0d847,
  14: 0x0e60d,
  15: 0x0f928,
  16: 0x10b78,
  17: 0x1145d,
  18: 0x12a17,
  19: 0x13532,
  20: 0x149a6,
};

// GF(256) tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function utf8Bytes(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(++i);
      code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

function selectVersion(byteLength: number): number {
  for (let v = 1; v <= VERSION_L_SPECS.length; v += 1) {
    const [, , g1Blocks, g1Data, g2Blocks, g2Data] = VERSION_L_SPECS[v - 1];
    const totalDataBytes = g1Blocks * g1Data + g2Blocks * g2Data;
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLength * 8;
    if (neededBits <= totalDataBytes * 8) {
      return v;
    }
  }
  throw new Error('QR payload exceeds supported Version 20 capacity');
}

function buildCodewords(bytes: Uint8Array, version: number): Uint8Array {
  const [, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = VERSION_L_SPECS[version - 1];
  const totalDataBytes = g1Blocks * g1Data + g2Blocks * g2Data;
  const countBits = version <= 9 ? 8 : 16;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode indicator 0100 (Byte)
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }

  // Terminator (up to 4 zero bits)
  const capacityBits = totalDataBytes * 8;
  const terminatorLen = Math.min(4, capacityBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) bits.push(0);

  // Byte alignment
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(totalDataBytes);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
    data[byteIdx++] = b;
  }

  // Pad codewords 0xEC, 0x11 alternating
  let padToggle = true;
  while (byteIdx < totalDataBytes) {
    data[byteIdx++] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }

  // Split into blocks and compute RS EC
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < g1Blocks; i += 1) {
    const block = data.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeRemainder(block, ecPerBlock));
  }
  for (let i = 0; i < g2Blocks; i += 1) {
    const block = data.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeRemainder(block, ecPerBlock));
  }

  // Interleave data codewords, then EC codewords
  const result: number[] = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) result.push(block[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const ec of ecBlocks) {
      result.push(ec[i]);
    }
  }

  return new Uint8Array(result);
}

function applyMaskCondition(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
}

function scorePenalty(matrix: boolean[][]): number {
  const n = matrix.length;
  let penalty = 0;

  // Rule 1: runs of 5+ same color in rows and cols
  for (let r = 0; r < n; r += 1) {
    let runRow = 1;
    let runCol = 1;
    for (let c = 1; c < n; c += 1) {
      if (matrix[r][c] === matrix[r][c - 1]) {
        runRow += 1;
        if (runRow === 5) penalty += 3;
        else if (runRow > 5) penalty += 1;
      } else {
        runRow = 1;
      }

      if (matrix[c][r] === matrix[c - 1][r]) {
        runCol += 1;
        if (runCol === 5) penalty += 3;
        else if (runCol > 5) penalty += 1;
      } else {
        runCol = 1;
      }
    }
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  return penalty;
}

export function generateQrCodeMatrix(text: string): boolean[][] {
  const bytes = utf8Bytes(text);
  const version = selectVersion(bytes.length);
  const size = version * 4 + 17;
  const codewords = buildCodewords(bytes, version);

  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      isFunction[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(top + dr, left + dc, inOuter && (onBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = ALIGNMENT_PATTERNS[version - 1];
  for (const r of centers) {
    for (const c of centers) {
      if (isFunction[r][c]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(r + dr, c + dc, dist !== 1);
        }
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // Version info (versions >= 7)
  if (version >= 7) {
    const vBits = VERSION_BITS[version];
    for (let i = 0; i < 18; i += 1) {
      const bit = ((vBits >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data bits in upward/downward zigzag
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert += 1) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (!isFunction[r][c]) {
          let dark = false;
          if (bitIndex < totalBits) {
            dark = ((codewords[bitIndex >> 3] >> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex += 1;
          }
          modules[r][c] = dark;
        }
      }
    }
  }

  // Evaluate all 8 masks and choose lowest penalty
  let bestMatrix = modules;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (!isFunction[r][c] && applyMaskCondition(mask, r, c) ? !val : val))
    );

    const fmt = FORMAT_BITS_L[mask];
    for (let i = 0; i <= 5; i += 1) candidate[8][i] = ((fmt >> (14 - i)) & 1) === 1;
    candidate[8][7] = ((fmt >> 8) & 1) === 1;
    candidate[8][8] = ((fmt >> 7) & 1) === 1;
    candidate[7][8] = ((fmt >> 6) & 1) === 1;
    for (let i = 0; i <= 5; i += 1) candidate[5 - i][8] = ((fmt >> (5 - i)) & 1) === 1;

    for (let i = 0; i <= 7; i += 1) candidate[8][size - 1 - i] = ((fmt >> i) & 1) === 1;
    for (let i = 0; i <= 6; i += 1) candidate[size - 1 - i][8] = ((fmt >> (14 - i)) & 1) === 1;

    const pen = scorePenalty(candidate);
    if (pen < bestPenalty) {
      bestPenalty = pen;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}
