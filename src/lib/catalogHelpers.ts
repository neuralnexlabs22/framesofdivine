import type { Brand, Category } from "@/types/catalog";
import { slugifyName } from "@/lib/catalogStore";

export { brandOptionKey } from "@/lib/catalogStore";

export const PRODUCT_CATEGORIES = [
  "Deity Paintings",
  "Temple Paintings",
  "Sculpture Paintings",
  "Premium Sets",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

const SLUG_TO_CATEGORY: Record<string, ProductCategory> = {
  "deity-prints": "Deity Paintings",
  "temple-prints": "Temple Paintings",
  "sculpture-prints": "Sculpture Paintings",
  "premium-sets": "Premium Sets",
};

const CATEGORY_TO_SLUG: Record<ProductCategory, string> = {
  "Deity Paintings": "deity-prints",
  "Temple Paintings": "temple-prints",
  "Sculpture Paintings": "sculpture-prints",
  "Premium Sets": "premium-sets",
};

export function slugToProductCategory(slug: string, fallbackName?: string): string {
  return SLUG_TO_CATEGORY[slug] || fallbackName || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function productCategoryToSlug(category: string): string {
  return CATEGORY_TO_SLUG[category as ProductCategory] || slugifyName(category);
}

export function getBrandsForProductCategory(
  category: string,
  brands: Brand[],
  categories?: Category[]
): Brand[] {
  const raw = (category || "").trim();
  const rawLower = raw.toLowerCase();
  const rawSlug = slugifyName(raw);

  const matchedCat = categories?.find(
    (c) =>
      c.id.toLowerCase() === rawLower ||
      c.slug.toLowerCase() === rawLower ||
      c.name.toLowerCase() === rawLower ||
      (rawSlug && (c.slug.toLowerCase() === rawSlug || slugifyName(c.name) === rawSlug))
  );

  const candidateKeys = new Set<string>();
  if (matchedCat) {
    candidateKeys.add(matchedCat.slug.toLowerCase());
    candidateKeys.add(matchedCat.id.toLowerCase());
    candidateKeys.add(matchedCat.name.toLowerCase());
  }
  if (CATEGORY_TO_SLUG[raw as ProductCategory]) {
    candidateKeys.add(CATEGORY_TO_SLUG[raw as ProductCategory]);
  }
  if (SLUG_TO_CATEGORY[rawLower]) {
    candidateKeys.add(rawLower);
  }
  if (rawLower) candidateKeys.add(rawLower);
  if (rawSlug) candidateKeys.add(rawSlug);

  return brands.filter(
    (b) =>
      b.is_active !== false &&
      (candidateKeys.has((b.category_id || "").toLowerCase()) ||
        candidateKeys.has(slugifyName(b.category_id || "")))
  );
}

export const ADMIN_SELECT_CLASS =
  "w-full bg-zinc-900 border border-white/20 rounded-lg px-4 py-3 text-white font-bold focus:border-[#c9a227] focus:outline-none transition-colors appearance-none cursor-pointer";

export const ADMIN_OPTION_CLASS = "bg-zinc-900 text-white font-semibold";
