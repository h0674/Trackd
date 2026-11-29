import mongoose from 'mongoose';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'untitled';
}

export async function generateUniqueSlug(
  model: mongoose.Model<any>,
  baseText: string
): Promise<string> {
  const base = slugify(baseText);
  let candidate = base;
  let counter = 2;
  while (await model.exists({ slug: candidate })) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}
