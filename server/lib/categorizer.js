export const DEFAULT_CATEGORY = 'Uncategorized';

export async function categorize({ vendor, description, model }) {
  const prompt = `Categorize this business expense into a short category name.\nVendor: ${vendor}\nDescription: ${description}\nReturn only the category.`;
  const answer = await model({ system: 'You label business expenses.', user: prompt });
  return { category: String(answer).trim() };
}
