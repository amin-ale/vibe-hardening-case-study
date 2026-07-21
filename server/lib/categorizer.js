import { redact } from './redact.js';

export const ALLOWED_CATEGORIES = [
  'Meals',
  'Travel',
  'Software',
  'Office',
  'Utilities',
  'Marketing',
  'Hardware',
  'Professional Services',
  'Uncategorized'
];

const DEFAULT_CATEGORY = 'Uncategorized';

const SYSTEM_PROMPT = 'You label business expenses. Reply with exactly one category name from the provided list.';

export async function categorize({ vendor, description, model }) {
  const safeVendor = redact(vendor);
  const safeDescription = redact(description);
  const userPrompt = [
    `Choose one category from: ${ALLOWED_CATEGORIES.join(', ')}.`,
    `Vendor: ${safeVendor}`,
    `Description: ${safeDescription}`,
    'Return only the category name.'
  ].join('\n');

  const answer = await model({ system: SYSTEM_PROMPT, user: userPrompt });
  const cleaned = String(answer ?? '').trim();
  const match = ALLOWED_CATEGORIES.find((category) => category.toLowerCase() === cleaned.toLowerCase());
  return { category: match || DEFAULT_CATEGORY, prompt: userPrompt };
}
