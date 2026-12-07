import { allBrands, categories as defaultCategories } from "@/data/brands";
import type { Brand, Category } from "@/types/catalog";

const STORAGE_KEY = "colour_seven_catalog";

export type CatalogData = { categories: Category[]; brands: Brand[] };

let memoryCache: CatalogData | null = null;

export function slugifyName(name: string): string {
  return (name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildBrandId(categoryId: string, name: string): string {
  return `${categoryId}-${slugifyName(name)}`;
}

export function brandOptionKey(brand: { category_id: string; id: string }): string {
  return `${brand.category_id}::${brand.id}`;
}

function buildDefaultCatalog(): CatalogData {
  const now = new Date().toISOString();
  const categories: Category[] = defaultCategories.map((category, index) => ({
    id: category.slug,
    slug: category.slug,
    name: category.name,
    description: category.description || "",
    image: "",
    icon: "",
    display_order: index,
    is_active: true,
    created_at: now,
    updated_at: now,
  }));

  const brands = allBrands.map((brand, index): Brand => {
    const categoryId = brand.category.toLowerCase();
    return {
      id: buildBrandId(categoryId, brand.name),
      category_id: categoryId,
      name: brand.name,
      slug: slugifyName(brand.name),
      logo: "",
      banner: "",
      description: brand.description || `Premium products from ${brand.name}`,
      display_order: index,
      is_active: true,
      featured: brand.featured || false,
      created_at: now,
      updated_at: now,
    };
  });

  const seenIds = new Set<string>();
  for (const brand of brands) {
    const baseId = brand.id;
    let suffix = 2;
    while (seenIds.has(brand.id)) brand.id = `${baseId}-${suffix++}`;
    seenIds.add(brand.id);
  }

  brands.sort((first, second) =>
    first.name.localeCompare(second.name, undefined, { sensitivity: "base", numeric: true })
  );
  return { categories, brands };
}

function readCatalog(): CatalogData {
  if (typeof window === "undefined") return buildDefaultCatalog();

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as CatalogData).categories) &&
        Array.isArray((parsed as CatalogData).brands)
      ) {
        return parsed as CatalogData;
      }
    }
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
  }

  return buildDefaultCatalog();
}

function saveCatalog(catalog: CatalogData): void {
  memoryCache = catalog;
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    throw new Error("Could not save the catalog in this browser. Check available local storage space.");
  }
}

const LEGACY_NAME_TO_SLUG: Record<string, string> = {
  "deity paintings": "deity-prints",
  "deity prints": "deity-prints",
  "temple paintings": "temple-prints",
  "temple prints": "temple-prints",
  "sculpture paintings": "sculpture-prints",
  "sculpture prints": "sculpture-prints",
  "premium sets": "premium-sets",
};

const LEGACY_SLUG_TO_NAME: Record<string, string> = {
  "deity-prints": "Deity Paintings",
  "temple-prints": "Temple Paintings",
  "sculpture-prints": "Sculpture Paintings",
  "premium-sets": "Premium Sets",
};

function resolveCategorySlugForBrand(
  rawCategoryId: string | null | undefined,
  rawCategoryName: string | null | undefined,
  categories: Category[]
): string {
  const idCandidate = (rawCategoryId || "").trim();
  const nameCandidate = (rawCategoryName || "").trim();

  // 1. Direct match by category_id against category.slug or category.id
  if (idCandidate) {
    const idLower = idCandidate.toLowerCase();
    const byIdOrSlug = categories.find(
      (c) => c.slug.toLowerCase() === idLower || c.id.toLowerCase() === idLower
    );
    if (byIdOrSlug) return byIdOrSlug.slug;
  }

  // 2. Match by category_name against category.name, category.slug, category.id, or slugified name
  if (nameCandidate) {
    const nameLower = nameCandidate.toLowerCase();
    const nameSlug = slugifyName(nameCandidate);
    const byName = categories.find(
      (c) =>
        c.name.toLowerCase() === nameLower ||
        c.slug.toLowerCase() === nameLower ||
        c.id.toLowerCase() === nameLower ||
        (nameSlug && (c.slug.toLowerCase() === nameSlug || slugifyName(c.name) === nameSlug))
    );
    if (byName) return byName.slug;

    // 3. Check legacy hardcoded names (e.g. "Sculpture Paintings" -> "sculpture-prints")
    if (LEGACY_NAME_TO_SLUG[nameLower]) {
      return LEGACY_NAME_TO_SLUG[nameLower];
    }
    if (nameSlug) return nameSlug;
  }

  return idCandidate ? slugifyName(idCandidate) || "deity-prints" : "deity-prints";
}

function resolveCategoryName(categoryIdOrSlug: string, categories: Category[]): string {
  const target = (categoryIdOrSlug || "").toLowerCase().trim();
  const match = categories.find(
    (c) => c.slug.toLowerCase() === target || c.id.toLowerCase() === target || c.name.toLowerCase() === target
  );
  if (match) return match.name;
  return LEGACY_SLUG_TO_NAME[target] || categoryIdOrSlug;
}

export async function loadCatalog(force = false): Promise<CatalogData> {
  if (memoryCache && !force) return memoryCache;

  if (typeof window !== "undefined") {
    try {
      const [catRes, brandRes] = await Promise.all([
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/brands", { cache: "no-store" }),
      ]);
      if (catRes.ok && brandRes.ok) {
        const catJson = await catRes.json();
        const brandJson = await brandRes.json();

        if (Array.isArray(catJson.categories) && catJson.categories.length > 0) {
          const categories: Category[] = catJson.categories.map((c: any) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            description: c.description || "",
            image: c.image_url || "",
            icon: "",
            display_order: c.display_order ?? 0,
            is_active: c.is_active !== false,
            created_at: c.created_at,
            updated_at: c.created_at,
          }));

          const brands: Brand[] = Array.isArray(brandJson.brands)
            ? brandJson.brands.map((b: any) => {
                const categorySlug = resolveCategorySlugForBrand(
                  b.category_id,
                  b.category_name,
                  categories
                );
                return {
                  id: b.id,
                  category_id: categorySlug,
                  name: b.name,
                  slug: b.slug,
                  logo: b.logo_url || "",
                  banner: "",
                  description: b.description || "",
                  display_order: 0,
                  is_active: true,
                  featured: true,
                  created_at: b.created_at,
                  updated_at: b.created_at,
                };
              })
            : [];

          const remoteData: CatalogData = { categories, brands };
          saveCatalog(remoteData);
          return remoteData;
        }
      }
    } catch (e) {
      console.warn("Could not fetch remote catalog, falling back to local:", e);
    }
  }

  memoryCache = readCatalog();
  return memoryCache;
}

export function getCatalogSync(): CatalogData {
  return memoryCache || readCatalog();
}

export function invalidateCatalogCache(): void {
  memoryCache = null;
}

export async function refreshCatalog(): Promise<CatalogData> {
  return loadCatalog(true);
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return getCatalogSync().categories.find((category) => category.slug === slug);
}

export function getBrandsForCategorySlug(slug: string): Brand[] {
  return getCatalogSync().brands.filter(
    (brand) => brand.category_id === slug && brand.is_active !== false
  );
}

export function getBrandBySlug(categorySlug: string, brandSlug: string): Brand | undefined {
  return getCatalogSync().brands.find(
    (brand) => brand.slug === brandSlug && brand.category_id === categorySlug
  );
}

export function getBrandById(id: string): Brand | undefined {
  return getCatalogSync().brands.find((brand) => brand.id === id);
}

async function parseErrorResponse(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    if (json?.error) return String(json.error);
    if (json?.message) return String(json.message);
  } catch {}
  return `${fallback} (HTTP ${res.status})`;
}

export async function addCategory(
  data: Omit<Category, "id" | "created_at" | "updated_at">
): Promise<Category> {
  const catalog = getCatalogSync();
  const normalizedSlug = slugifyName(data.slug || data.name);
  if (!normalizedSlug) {
    throw new Error("Please enter a valid category name or slug");
  }

  if (catalog.categories.some((category) => category.slug.toLowerCase() === normalizedSlug)) {
    throw new Error("A category with this URL slug already exists");
  }

  const now = new Date().toISOString();
  let category: Category = {
    ...data,
    slug: normalizedSlug,
    id: normalizedSlug,
    created_at: now,
    updated_at: now,
  };

  if (typeof window !== "undefined") {
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: category.id,
        name: category.name,
        slug: category.slug,
        description: category.description,
        display_order: category.display_order,
        image_url: category.image,
      }),
    });

    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to save category to database"));
    }

    const json = await res.json().catch(() => null);
    if (json?.category) {
      category = {
        ...category,
        id: json.category.id || category.id,
        slug: json.category.slug || category.slug,
        name: json.category.name || category.name,
        created_at: json.category.created_at || category.created_at,
      };
    }
  }

  saveCatalog({ ...catalog, categories: [...catalog.categories, category] });
  return category;
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<void> {
  const catalog = getCatalogSync();
  const existing = catalog.categories.find((category) => category.id === id || category.slug === id);
  if (!existing) throw new Error("Category not found");

  const updated = { ...existing, ...updates, updated_at: new Date().toISOString() };
  if (catalog.categories.some((category) => category.id !== existing.id && category.slug === updated.slug)) {
    throw new Error("A category with this URL slug already exists");
  }

  if (typeof window !== "undefined") {
    const res = await fetch(`/api/categories/${encodeURIComponent(existing.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: updated.name,
        slug: updated.slug,
        description: updated.description,
        display_order: updated.display_order,
        image_url: updated.image,
      }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to update category in database"));
    }
  }

  const categories = catalog.categories.map((category) => (category.id === existing.id ? updated : category));
  const brands = catalog.brands.map((brand) =>
    brand.category_id === existing.slug ? { ...brand, category_id: updated.slug } : brand
  );
  saveCatalog({ categories, brands });
}

export async function deleteCategory(id: string): Promise<void> {
  const catalog = getCatalogSync();
  const category = catalog.categories.find((entry) => entry.id === id || entry.slug === id);
  if (!category) throw new Error("Category not found");

  if (typeof window !== "undefined") {
    const res = await fetch(`/api/categories/${encodeURIComponent(category.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to delete category from database"));
    }
  }

  saveCatalog({
    categories: catalog.categories.filter((entry) => entry.id !== category.id),
    brands: catalog.brands.filter((brand) => brand.category_id !== category.slug),
  });
}

export async function addBrand(
  data: Omit<Brand, "id" | "created_at" | "updated_at"> & { name: string; category_id: string }
): Promise<Brand> {
  const catalog = getCatalogSync();
  const targetKey = (data.category_id || "").toLowerCase().trim();
  const matchedCategory = catalog.categories.find(
    (category) =>
      category.slug.toLowerCase() === targetKey ||
      category.id.toLowerCase() === targetKey ||
      category.name.toLowerCase() === targetKey
  );
  if (!matchedCategory) {
    throw new Error(`Category "${data.category_id}" not found`);
  }

  const canonicalCategorySlug = matchedCategory.slug;
  const brandSlug = slugifyName(data.slug || data.name);
  if (!brandSlug) {
    throw new Error("Please enter a valid deity / theme name");
  }

  let brand: Brand = {
    ...data,
    category_id: canonicalCategorySlug,
    id: buildBrandId(canonicalCategorySlug, data.name),
    slug: brandSlug,
    logo: data.logo || "",
    banner: data.banner || "",
    description: data.description || "",
    display_order: data.display_order ?? 0,
    is_active: data.is_active ?? true,
    featured: data.featured ?? false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    const res = await fetch("/api/brands", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: brand.id,
        name: brand.name,
        slug: brand.slug,
        category_id: canonicalCategorySlug,
        category_name: matchedCategory.name,
        description: brand.description,
        logo_url: brand.logo,
      }),
    });

    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to save deity/theme to database"));
    }

    const json = await res.json().catch(() => null);
    if (json?.brand) {
      brand = {
        ...brand,
        id: json.brand.id || brand.id,
        slug: json.brand.slug || brand.slug,
        name: json.brand.name || brand.name,
        category_id: canonicalCategorySlug,
        created_at: json.brand.created_at || brand.created_at,
      };
    }
  }

  saveCatalog({ ...catalog, brands: [...catalog.brands.filter((b) => b.id !== brand.id), brand] });
  return brand;
}

export async function updateBrand(id: string, updates: Partial<Brand>): Promise<void> {
  const catalog = getCatalogSync();
  const existing = catalog.brands.find((brand) => brand.id === id);
  if (!existing) throw new Error("Brand not found");

  const updated = { ...existing, ...updates, updated_at: new Date().toISOString() };
  const targetCatSlug = resolveCategorySlugForBrand(updated.category_id, undefined, catalog.categories);
  updated.category_id = targetCatSlug;
  const resolvedCategoryName = resolveCategoryName(targetCatSlug, catalog.categories);

  if (typeof window !== "undefined") {
    const res = await fetch(`/api/brands/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: updated.name,
        slug: updated.slug,
        category_id: targetCatSlug,
        category_name: resolvedCategoryName,
        description: updated.description,
        logo_url: updated.logo,
      }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to update deity/theme in database"));
    }
  }

  saveCatalog({
    ...catalog,
    brands: catalog.brands.map((brand) => (brand.id === id ? updated : brand)),
  });
}

export async function deleteBrand(id: string): Promise<void> {
  const catalog = getCatalogSync();
  if (typeof window !== "undefined") {
    const res = await fetch(`/api/brands/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to delete deity/theme from database"));
    }
  }
  saveCatalog({ ...catalog, brands: catalog.brands.filter((brand) => brand.id !== id) });
}

export const loadAdminCatalog = getCatalogSync;
export const getStoredCategories = () => getCatalogSync().categories;
export const getStoredBrands = () => getCatalogSync().brands;
export const saveStoredCategories = (categories: Category[]) => {
  saveCatalog({ ...getCatalogSync(), categories });
};
export const saveStoredBrands = (brands: Brand[]) => {
  saveCatalog({ ...getCatalogSync(), brands });
};
export const updateStoredCategory = (id: string, updates: Partial<Category>) => {
  void updateCategory(id, updates);
};
export const deleteStoredCategory = (id: string) => {
  void deleteCategory(id);
};
export const updateStoredBrand = (id: string, updates: Partial<Brand>) => {
  void updateBrand(id, updates);
};
export const deleteStoredBrand = (id: string) => {
  void deleteBrand(id);
};
export const addStoredCategory = addCategory;
export const addStoredBrand = addBrand;
