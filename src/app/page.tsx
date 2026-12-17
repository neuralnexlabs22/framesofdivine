"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { devotionalAssets } from "@/data/devotional";
import { devotionalCategories } from "@/data/devotionalProducts";
import DevotionalProductCard from "@/components/DevotionalProductCard";
import TestimonialCarousel from "@/components/TestimonialCarousel";
import { useHomepageContent } from "@/context/HomepageContentContext";
import { useProducts } from "@/context/ProductContext";
import { useCatalog } from "@/context/CatalogContext";

const reveal = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.65, 0, 0.35, 1] as const } },
};

export default function HomePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const heroY = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const heroScale = useTransform(scrollYProgress, [0, 0.35], [1, 1.05]);

  const { getSection } = useHomepageContent();
  const heroConfig = getSection("hero") as { title?: string; subtitle?: string } | undefined;
  const studioOrdersConfig = getSection("studio_orders") as
    | { heading?: string; description?: string; enabled?: boolean }
    | undefined;

  const { products: liveProducts, loaded } = useProducts();
  const { categories: liveCategories } = useCatalog();
  const displayCategories =
    liveCategories && liveCategories.length > 0
      ? liveCategories
          .filter((c) => c.is_active !== false)
          .map((c) => ({
            slug: c.slug,
            name: c.name,
            description: c.description || `Sacred devotional paintings and artwork for ${c.name}.`,
            image: c.image || devotionalAssets.deityMontage.src,
          }))
      : devotionalCategories;
  const displayProducts = loaded
    ? liveProducts.map((p) => ({
        id: p.id,
        slug: p.slug || (p.id.startsWith("prod-") ? p.id.replace("prod-", "") : p.id),
        name: p.name,
        category: p.category,
        price: p.price,
        originalPrice: p.originalPrice || Math.round(p.price * 1.35),
        description: p.description,
        image: p.images?.[0] || "/assets/devotional/deity-gallery-montage.png",
        images: p.images || [],
        imageAlt: p.name,
        badge: p.brand || p.category,
        is_ready_stock: Boolean(p.is_ready_stock ?? p.isReadyStock),
        stock: p.stock ?? 10,
        delivery_min_days: p.delivery_min_days ?? p.deliveryMinDays,
        delivery_max_days: p.delivery_max_days ?? p.deliveryMaxDays,
        size:
          Array.isArray(p.sizes) && p.sizes[0]
            ? typeof p.sizes[0] === "object" && p.sizes[0] !== null
              ? (p.sizes[0] as any).label || "22KT Gold Tanjore Painting"
              : String(p.sizes[0])
            : "22KT Gold Tanjore Painting",
      }))
    : [];

  return (
    <div ref={containerRef} className="overflow-hidden bg-[#f4f0e8] text-black-deep">
      {/* HERO SECTION */}
      <section className="relative min-h-screen overflow-hidden border-b border-black/40 bg-black text-white">
        <motion.div className="absolute inset-0" style={{ y: heroY, scale: heroScale }}>
          <Image
            src={devotionalAssets.hero.src}
            alt={devotionalAssets.hero.alt}
            fill
            priority
            loading="eager"
            sizes="100vw"
            className="object-cover opacity-95 object-center md:object-[center_25%]"
          />
          {/* Natural shading to preserve rich gold foil luster and jewel tones */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-black/25" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.6)_75%,rgba(0,0,0,0.95)_100%)]" />
        </motion.div>

        <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-4 pb-24 pt-32 md:px-8">
          <motion.div initial="hidden" animate="show" transition={{ staggerChildren: 0.14 }} className="max-w-4xl drop-shadow-2xl">
            <motion.h1 variants={reveal} className="font-serif text-5xl font-medium uppercase leading-[0.94] tracking-normal text-white md:text-7xl lg:text-8xl [text-shadow:_0_4px_20px_rgba(0,0,0,0.9)]">
              {heroConfig?.title ? (
                heroConfig.title
              ) : (
                <>
                  <span className="inline-block text-[1.24em] leading-none align-baseline font-serif font-medium text-[#c9a227]">22</span> <span className="text-white">KT GOLD</span>
                  <span className="block italic text-white/95">TANJORE PAINTING</span>
                </>
              )}
            </motion.h1>
            <motion.p variants={reveal} className="mt-8 max-w-2xl text-base leading-8 text-white/95 md:text-lg [text-shadow:_0_2px_12px_rgba(0,0,0,0.9)] font-medium">
              {heroConfig?.subtitle ||
                "100% Handmade and Authentic 22 Carat Gold Leaves, Jaipur Stones & Teakwood Frame with Authentication Certificate."}
            </motion.p>
            <motion.div variants={reveal} className="mt-11 flex flex-col gap-4 sm:flex-row">
              <Link href="/shop" className="group inline-flex w-fit items-center gap-3 border border-white bg-white px-8 py-4 text-xs font-bold uppercase tracking-[0.22em] text-black transition-all hover:bg-transparent hover:text-white shadow-xl">
                Shop Now
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/custom-order" className="inline-flex w-fit items-center gap-3 border border-white/60 bg-black/40 px-8 py-4 text-xs font-bold uppercase tracking-[0.22em] text-white transition-all hover:bg-white hover:text-black shadow-xl backdrop-blur-md">
                <Sparkles className="h-4 w-4 text-[#c9a227]" />
                Custom Devotional Order
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* CATEGORIES SECTION - SHOP BY DEVOTIONAL CATEGORY */}
      <section className="px-4 py-16 md:px-8 bg-[#ede7db] border-b border-black-deep/10 text-black-deep">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-[#c9a227] font-bold">Divine Collections</p>
              <h2 className="font-serif text-3xl md:text-4xl uppercase text-black-deep">
                Shop By Devotional Category
              </h2>
            </div>
            <Link
              href="/shop"
              className="inline-flex w-fit items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-black-deep hover:text-[#c9a227] transition-colors"
            >
              All Categories <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-5 grid-cols-2 lg:grid-cols-4">
            {displayCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/shop/${category.slug}`}
                className="group relative block border border-black-deep/15 bg-black overflow-hidden rounded-xl shadow-md hover:border-[#c9a227] transition-all"
              >
                <div className="relative aspect-[4/5] overflow-hidden">
                  <Image
                    src={category.image || devotionalAssets.deityMontage.src}
                    alt={category.name}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover transition-transform duration-[1200ms] group-hover:scale-110 opacity-85 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />
                  <div className="absolute bottom-0 p-4 sm:p-5">
                    <Sparkles className="mb-2 h-4 w-4 text-[#c9a227]" />
                    <h3 className="font-serif text-lg sm:text-2xl text-white font-medium drop-shadow-md">
                      {category.name}
                    </h3>
                    <p className="mt-1 text-[11px] sm:text-xs leading-4 sm:leading-5 text-zinc-300 line-clamp-2 drop-shadow">
                      {category.description}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SHOPPING SECTION - FEATURED PRODUCTS */}
      <section id="shop-section" className="section-pad border-b border-black-deep/10" style={{ background: '#f4f0e8' }}>
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="eyebrow text-[#c9a227]">Featured Collection</p>
              <h2 className="section-title text-black-deep mb-6">Devotional Paintings</h2>
              <p className="text-black-charcoal/70 text-base leading-relaxed">
                Explore our curated selection of premium 22 KT Gold Tanjore paintings. Each piece is 100% handmade with authentic gold leaves, Jaipur stones and teakwood frame — crafted to preserve the divine essence of ancient Dravidian temple art.
              </p>
            </div>
            <Link href="/shop" className="inline-flex w-fit items-center gap-3 border border-black-deep/30 px-6 py-4 text-xs uppercase tracking-[0.22em] text-black-deep transition-cinematic hover:border-black-deep hover:bg-black-deep hover:text-white">
              View All Paintings <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          
          {displayProducts.length === 0 ? (
            <div className="border border-black-deep/15 bg-white-pure p-12 text-center">
              <Sparkles className="mx-auto mb-3 h-7 w-7 text-[#c9a227]" />
              <h3 className="font-serif text-xl uppercase text-black-deep">
                {loaded ? "Catalog Collection Being Curated" : "Loading Devotional Artworks..."}
              </h3>
              <p className="mt-2 text-xs text-black-charcoal/70 max-w-md mx-auto">
                {loaded
                  ? "New handcrafted 22KT Gold Tanjore paintings will appear here once published. You can also request a custom pooja room painting below."
                  : "Fetching live artworks from the studio gallery."}
              </p>
            </div>
          ) : (
            <div className="flex w-full gap-4 overflow-x-auto pb-8 snap-x snap-mandatory" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              <style jsx>{`
                div::-webkit-scrollbar {
                  display: none;
                }
              `}</style>
              {displayProducts.slice(0, 8).map((product) => (
                <div key={product.id} className="w-[260px] sm:w-[280px] md:w-[300px] shrink-0 snap-start flex flex-col items-stretch">
                  <DevotionalProductCard product={product} />
                </div>
              ))}
            </div>
          )}
          
          <div className="mt-12 flex justify-center">
            <Link href="/shop" className="group inline-flex items-center gap-3 border border-[#c9a227] text-[#c9a227] px-8 py-4 text-xs font-bold uppercase tracking-[0.22em] transition-cinematic hover:bg-[#c9a227] hover:text-black-deep">
              Explore Entire Shop
            </Link>
          </div>
        </div>
      </section>

      {/* STUDIO & ORDERS SECTION */}
      {studioOrdersConfig?.enabled !== false && (
        <section id="studio-orders-section" className="border-b border-black-deep/10 bg-[#ede7db] px-4 py-20 text-black-deep md:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-12 md:grid-cols-2 md:items-center">
              <div>
                <p className="eyebrow text-[#c9a227] font-bold">Custom Devotional Commissions</p>
                <h2 className="section-title text-black-deep mb-6">
                  {studioOrdersConfig?.heading || "STUDIO & ORDERS"}
                </h2>
                <p className="text-black-charcoal/85 text-lg md:text-xl font-serif leading-relaxed max-w-xl">
                  {studioOrdersConfig?.description ||
                    "Handcrafted Tanjore Paintings & Devotional Frames. Custom pooja room sizing available."}
                </p>
                <p className="mt-5 text-xs md:text-sm text-black-charcoal/70 leading-relaxed max-w-xl">
                  Each sanctum artwork is carefully handmade using authentic 22KT gold leaves, traditional limestone relief embossing, Jaipur semi-precious stones, and seasoned teakwood framing. We work closely with devotees and interior architects to curate bespoke sizing for home mandirs, apartment pooja alcoves, and private sanctums.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href="/custom-order"
                    className="inline-flex items-center gap-2.5 bg-black-deep text-white px-7 py-3.5 text-xs font-bold uppercase tracking-[0.2em] transition-all hover:bg-[#c9a227] hover:text-black-deep shadow-lg"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#c9a227]" />
                    Custom Order
                  </Link>
                  <a
                    href="https://wa.me/919047044916?text=Namaste!%20I%20am%20interested%20in%20custom%20pooja%20room%20sizing%20and%20devotional%20frames."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 border border-black-deep/30 bg-white/40 backdrop-blur-sm px-7 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-black-deep transition-all hover:border-black-deep hover:bg-white"
                  >
                    <span className="inline-block w-2 h-2 rounded-full bg-[#25D366]"></span>
                    Enquire on WhatsApp
                  </a>
                </div>
              </div>
              <div className="relative min-h-[380px] md:min-h-[440px] overflow-hidden border border-black-deep/15 rounded-2xl shadow-xl bg-black">
                <Image
                  src={devotionalAssets.hero.src}
                  alt="Studio & Orders - Handcrafted Tanjore Paintings & Devotional Frames"
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 p-5 rounded-xl bg-black/75 backdrop-blur-md border border-white/10 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#c9a227]">
                    Traditional Tanjore Art Studio
                  </p>
                  <p className="text-xs text-white/90 font-medium mt-1">
                    Bespoke pooja room sizes from 13×15 inches to 4×6 feet with authentic 22KT gold leaves & Teakwood frames.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* CUSTOMER TESTIMONIALS CAROUSEL */}
      <TestimonialCarousel />
    </div>
  );
}
