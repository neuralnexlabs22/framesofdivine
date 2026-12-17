import { devotionalAssets } from "@/data/devotional";

export type ProductOptionVariant = {
  label: string;
  priceDelta: number;
};

export type DevotionalProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  category_id?: string;
  price: number;
  originalPrice?: number;
  description: string;
  image: string;
  images?: string[];
  imageAlt: string;
  cropPosition?: string;
  badge: string;
  size: string;
  sizes?: Array<ProductOptionVariant | string>;
  colors?: Array<ProductOptionVariant | string>;
  materials?: Array<ProductOptionVariant | string>;
  frame_models?: Array<ProductOptionVariant | string>;
  frameModel?: string;
  estimated_delivery_days?: string;
  delivery_fee?: number;
  is_ready_stock?: boolean;
  stock?: number;
  delivery_min_days?: number;
  delivery_max_days?: number;
};

export const devotionalCategories = [
  {
    slug: "deity-prints",
    name: "Deity Paintings",
    description: "100% handcrafted 22KT gold leaves Tanjore paintings.",
    image: devotionalAssets.deityMontage.src,
  },
  {
    slug: "temple-prints",
    name: "Temple Paintings",
    description: "Sacred temple gopurams and sanctum architectural paintings.",
    image: devotionalAssets.temple.src,
  },
  {
    slug: "sculpture-prints",
    name: "Sculpture Paintings",
    description: "Yali pillars, bronze icons, and sacred deity paintings.",
    image: devotionalAssets.sculptures.src,
  },
  {
    slug: "premium-sets",
    name: "Premium Sets",
    description: "Curated devotional photo sets for pooja rooms and gifting.",
    image: devotionalAssets.hero.src,
  },
];

export const devotionalProducts: DevotionalProduct[] = [];

export function getDevotionalProduct(_slug: string): DevotionalProduct | undefined {
  return undefined;
}

export function getProductsByCategory(_categorySlug: string): DevotionalProduct[] {
  return [];
}
