import { z } from 'zod';
import { ALLOWED_CATEGORIES } from './categorizer.js';

const currency = z.string().regex(/^[A-Z]{3}$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const amount = z.number().int().nonnegative().max(100_000_000);

export const createExpenseSchema = z.object({
  vendor: z.string().trim().min(1).max(200),
  amount_cents: amount,
  currency: currency.default('USD'),
  description: z.string().trim().max(2000).optional().default(''),
  spent_on: isoDate.optional()
});

export const updateExpenseSchema = z
  .object({
    vendor: z.string().trim().min(1).max(200).optional(),
    amount_cents: amount.optional(),
    currency: currency.optional(),
    description: z.string().trim().max(2000).optional(),
    spent_on: isoDate.optional(),
    // Same allowlist the categorizer constrains the model to. Without this the model output is
    // policed but the client is not, and PATCH can write anything into the column the AI feature
    // is supposed to own.
    category: z.enum(ALLOWED_CATEGORIES).optional()
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'no fields to update' });

export const createReceiptSchema = z.object({
  expense_id: z.string().uuid(),
  storage_path: z.string().trim().min(1).max(400),
  file_name: z.string().trim().max(255).optional(),
  mime_type: z.string().trim().max(120).optional(),
  size_bytes: z.number().int().nonnegative().max(50_000_000).optional()
});

export const categorizeSchema = z.object({});

export function validate(schema, body) {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }))
    };
  }
  return { ok: true, value: result.data };
}
