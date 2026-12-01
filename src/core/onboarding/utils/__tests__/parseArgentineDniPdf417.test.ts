import { describe, expect, it } from 'vitest';
import { parseArgentineDniPdf417 } from '../parseArgentineDniPdf417';

describe('parseArgentineDniPdf417', () => {
  it('parses current RENAPER DNI card payload (male, compound names)', () => {
    const payload =
      '00612345678@MEDINA GOMEZ@JUAN PABLO@M@40123456@A@15/08/1996@20/05/2021@204';

    expect(parseArgentineDniPdf417(payload)).toEqual({
      firstName: 'Juan Pablo',
      lastName: 'Medina Gomez',
      documentNumber: '40123456',
      birthDate: '1996-08-15',
      gender: 'MASCULINO',
      issuedAt: '2021-05-20',
      tramiteNumber: '00612345678',
    });
  });

  it('parses female and non-binary (X) gender markers', () => {
    const femalePayload =
      '00511122233@LOPEZ@MARIA SOL@F@35987654@B@03/11/1991@10/02/2020';
    const nonBinaryPayload =
      '00799988877@PEREZ@ALEX@X@38456123@A@29/02/1996@01/03/2022';

    expect(parseArgentineDniPdf417(femalePayload)?.gender).toBe('FEMENINO');
    expect(parseArgentineDniPdf417(nonBinaryPayload)).toEqual({
      firstName: 'Alex',
      lastName: 'Perez',
      documentNumber: '38456123',
      birthDate: '1996-02-29',
      gender: 'OTRO',
      issuedAt: '2022-03-01',
      tramiteNumber: '00799988877',
    });
  });

  it('parses legacy pre-2012 RENAPER DNI payload starting with @', () => {
    const legacyPayload =
      '@28456789@A@1@GARCIA@CARLOS ALBERTO@ARGENTINA@04/07/1980@M@12/03/2011@00123456789@1234';

    expect(parseArgentineDniPdf417(legacyPayload)).toEqual({
      firstName: 'Carlos Alberto',
      lastName: 'Garcia',
      documentNumber: '28456789',
      birthDate: '1980-07-04',
      gender: 'MASCULINO',
      issuedAt: '2011-03-12',
      tramiteNumber: '00123456789',
    });
  });

  it('returns null for non-DNI barcodes, empty strings, or invalid dates', () => {
    expect(parseArgentineDniPdf417('')).toBeNull();
    expect(parseArgentineDniPdf417('https://transferblack.com')).toBeNull();
    expect(parseArgentineDniPdf417('001@PEREZ@JUAN@M@123@A@10/10/1990@10/10/2020')).toBeNull();
    expect(parseArgentineDniPdf417('001@PEREZ@JUAN@M@35123456@A@31/02/1990@10/10/2020')).toBeNull();
  });
});
