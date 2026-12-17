export interface Product {
  id: string;
  name: string;
  brand: string; // Deity / Religious Theme
  price: number;
  originalPrice?: number;
  category: "Deity Paintings" | "Temple Paintings" | "Sculpture Paintings" | "Premium Sets";
  images: string[];
  description: string;
  sizes: string[]; // Dimensions (e.g. 12x18 in, 16x24 in, 20x30 in)
  colors: string[]; // Framing / Finish Options (e.g. Teak Wood Frame, 22KT Gold Foil Accent, Archival Canvas Painting)
  stock: number;
  isNew: boolean;
  isTrending?: boolean;
}

export const products: Product[] = [];

export const collections = [
  {
    id: "col-deity-paintings",
    name: "Deity Paintings",
    image: "/assets/devotional/deity-gallery-montage.png",
    description: "Sacred Hindu deity framed photo paintings for pooja rooms and spiritual spaces.",
  },
  {
    id: "col-temple-paintings",
    name: "Temple Paintings",
    image: "/assets/devotional/temple-heritage.png",
    description: "Magnificent sacred temple architecture, soaring gopurams, and sculpted corridors.",
  },
  {
    id: "col-sculpture-paintings",
    name: "Sculpture Paintings",
    image: "/assets/devotional/sacred-sculptures.png",
    description: "Yali pillars, Chola bronzes, and sacred monolithic granite reliefs.",
  },
  {
    id: "col-premium-sets",
    name: "Premium Sets",
    image: "/images/tanjore_lakshmi_hero.jpg",
    description: "Curated multi-frame devotional collections for pooja rooms, housewarmings, and divine gifting.",
  },
];
