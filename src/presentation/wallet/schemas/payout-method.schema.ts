import { z } from 'zod';

export const payoutMethodSchema = z
  .object({
    account_type: z.enum(['CBU', 'CVU'], {
      message: 'Selecciona CBU o CVU',
    }),
    cbu_cvu: z.string().trim(),
    alias: z.string().trim(),
    account_holder_name: z
      .string()
      .trim()
      .min(2, { message: 'El nombre del titular debe tener al menos 2 caracteres' })
      .max(150, { message: 'El nombre no puede superar 150 caracteres' }),
    account_holder_document: z
      .string()
      .trim()
      .min(6, { message: 'El CUIT o DNI debe tener al menos 6 caracteres' })
      .max(30, { message: 'El CUIT o DNI no puede superar 30 caracteres' }),
  })
  .superRefine((data, ctx) => {
    const hasCbu = data.cbu_cvu.length > 0;
    const hasAlias = data.alias.length > 0;

    if (!hasCbu && !hasAlias) {
      const message = 'Ingresá un CBU/CVU o un Alias (al menos uno es obligatorio)';
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['cbu_cvu'], message });
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['alias'], message });
      return;
    }

    if (hasCbu && !/^\d{22}$/.test(data.cbu_cvu)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cbu_cvu'],
        message: 'El CBU o CVU debe tener exactamente 22 dígitos numéricos',
      });
    }

    if (hasAlias && data.alias.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['alias'],
        message: 'El Alias debe tener al menos 6 caracteres',
      });
    }

    if (hasAlias && data.alias.length > 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['alias'],
        message: 'El Alias no puede superar 50 caracteres',
      });
    }
  });

export type PayoutMethodFormData = z.infer<typeof payoutMethodSchema>;
