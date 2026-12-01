export type ParsedDniGender = 'MASCULINO' | 'FEMENINO' | 'OTRO';

export interface ParsedArgentineDni {
  firstName: string;
  lastName: string;
  documentNumber: string;
  birthDate: string; // YYYY-MM-DD
  gender: ParsedDniGender;
  issuedAt: string | null; // YYYY-MM-DD when available
  tramiteNumber: string | null;
}

const UPPERCASE_WORDS_SPLIT_REGEX = /\s+/;
const DIGITS_ONLY_REGEX = /\D/g;
const DNI_DIGITS_REGEX = /^\d{7,9}$/;

function toTitleCase(raw: string): string {
  return raw
    .trim()
    .split(UPPERCASE_WORDS_SPLIT_REGEX)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLocaleLowerCase('es-AR');
      return lower.charAt(0).toLocaleUpperCase('es-AR') + lower.slice(1);
    })
    .join(' ');
}

function parseDdMmYyyyToIso(raw: string): string | null {
  const trimmed = raw.trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return null;
  }

  return `${match[3]}-${match[2]}-${match[1]}`;
}

function mapRenaperGender(raw: string): ParsedDniGender | null {
  const normalized = raw.trim().toUpperCase();
  if (normalized === 'M') return 'MASCULINO';
  if (normalized === 'F') return 'FEMENINO';
  if (normalized === 'X') return 'OTRO';
  return null;
}

/**
 * Parses the official RENAPER Argentine DNI PDF417 barcode payload.
 *
 * Supported formats:
 * - Current DNI card (2012+):
 *   `tramite@APELLIDO@NOMBRE@SEXO@DNI@EJEMPLAR@DD/MM/YYYY@DD/MM/YYYY[@cuil]`
 * - Legacy DNI card (pre-2012, leading `@`):
 *   `@DNI@EJEMPLAR@1@APELLIDO@NOMBRE@ARGENTINA@DD/MM/YYYY@SEXO@DD/MM/YYYY@...`
 */
export function parseArgentineDniPdf417(rawPayload: string): ParsedArgentineDni | null {
  if (!rawPayload || typeof rawPayload !== 'string') return null;

  const cleaned = rawPayload.trim();
  if (!cleaned.includes('@')) return null;

  const parts = cleaned.split('@');

  // Legacy format starts with `@` -> parts[0] === '' and parts[1] is the DNI number
  if (parts[0] === '' && parts.length >= 10) {
    const documentNumber = (parts[1] ?? '').replace(DIGITS_ONLY_REGEX, '');
    const lastName = toTitleCase(parts[4] ?? '');
    const firstName = toTitleCase(parts[5] ?? '');
    const birthDate = parseDdMmYyyyToIso(parts[7] ?? '');
    const gender = mapRenaperGender(parts[8] ?? '');
    const issuedAt = parseDdMmYyyyToIso(parts[9] ?? '');
    const tramiteNumber = (parts[10] ?? '').replace(DIGITS_ONLY_REGEX, '') || null;

    if (!DNI_DIGITS_REGEX.test(documentNumber) || !firstName || !lastName || !birthDate || !gender) {
      return null;
    }

    return {
      firstName,
      lastName,
      documentNumber,
      birthDate,
      gender,
      issuedAt,
      tramiteNumber,
    };
  }

  // Current RENAPER format (8+ fields)
  if (parts.length >= 8) {
    const tramiteNumber = (parts[0] ?? '').replace(DIGITS_ONLY_REGEX, '') || null;
    const lastName = toTitleCase(parts[1] ?? '');
    const firstName = toTitleCase(parts[2] ?? '');
    const gender = mapRenaperGender(parts[3] ?? '');
    const documentNumber = (parts[4] ?? '').replace(DIGITS_ONLY_REGEX, '');
    const birthDate = parseDdMmYyyyToIso(parts[6] ?? '');
    const issuedAt = parseDdMmYyyyToIso(parts[7] ?? '');

    if (!DNI_DIGITS_REGEX.test(documentNumber) || !firstName || !lastName || !birthDate || !gender) {
      return null;
    }

    return {
      firstName,
      lastName,
      documentNumber,
      birthDate,
      gender,
      issuedAt,
      tramiteNumber,
    };
  }

  return null;
}
