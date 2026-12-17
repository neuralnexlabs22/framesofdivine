"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Package,
  Sparkles,
  Landmark,
  Crown,
  Layers,
  PlusCircle,
  ExternalLink,
  Tag,
  Store,
  Phone,
  Ticket,
  MessageSquare,
  BarChart3,
  Send,
  Users,
  ShoppingBag,
  Sliders,
  Trash2,
  Edit2,
  ArrowRight,
} from "lucide-react";
import { useProducts } from "@/context/ProductContext";
import { useCatalog } from "@/context/CatalogContext";
import { brandOptionKey } from "@/lib/catalogHelpers";

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  "Deity Prints": Sparkles,
  "Temple Prints": Landmark,
  "Sculpture Prints": Crown,
  "Premium Sets": Layers,
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const categoryIconBySlug: Record<string, React.ComponentType<{ className?: string }>> = {
  "deity-prints": Sparkles,
  "temple-prints": Landmark,
  "sculpture-prints": Crown,
  "premium-sets": Layers,
};

export default function AdminDashboard() {
  const { products, loaded, deleteProduct } = useProducts();
  const { categories: catalogCategories, brands: catalogBrands } = useCatalog();
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteProduct = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteProduct(id);
      setDeleteConfirm(null);
    } finally {
      setDeletingId(null);
    }
  };

  const [stats, setStats] = useState({
    couponsCount: 0,
    activeCoupons: 0,
    reviewsCount: 0,
    avgRating: "5.0",
    todayViews: 0,
    todayVisitors: 0,
    enquiriesCount: 0,
    newEnquiries: 0,
    ordersCount: 0,
    ordersRevenue: 0,
  });

  useEffect(() => {
    // Fetch live counts from backend APIs
    async function fetchStats() {
      try {
        const [couponsRes, reviewsRes, analyticsRes, enquiriesRes, ordersRes] = await Promise.all([
          fetch("/api/coupons").then((r) => r.json()).catch(() => ({})),
          fetch("/api/reviews?all=true").then((r) => r.json()).catch(() => ({})),
          fetch("/api/analytics/stats").then((r) => r.json()).catch(() => ({})),
          fetch("/api/enquiries").then((r) => r.json()).catch(() => ({})),
          fetch("/api/orders").then((r) => r.json()).catch(() => ({})),
        ]);

        const coupons = couponsRes.coupons || [];
        const reviews = reviewsRes.reviews || [];
        const metrics = analyticsRes.metrics || {};
        const enquiries = enquiriesRes.enquiries || [];
        const orders = ordersRes.orders || [];

        const avg =
          reviews.length > 0
            ? (reviews.reduce((sum: number, r: any) => sum + (r.rating || 5), 0) / reviews.length).toFixed(1)
            : "5.0";

        const paidRevenue = orders
          .filter((o: any) => o.payment_status === "captured" || o.payment_status === "paid")
          .reduce((sum: number, o: any) => sum + (Number(o.total_amount) || 0), 0);

        setStats({
          couponsCount: coupons.length,
          activeCoupons: coupons.filter((c: any) => c.is_active).length,
          reviewsCount: reviews.length,
          avgRating: avg,
          todayViews: metrics.todayViews || 0,
          todayVisitors: metrics.todayUniqueVisitors || 0,
          enquiriesCount: enquiries.length,
          newEnquiries: enquiries.filter((e: any) => e.status === "new").length,
          ordersCount: orders.length,
          ordersRevenue: paidRevenue,
        });
      } catch (err) {
        console.warn("Could not load supplementary admin stats:", err);
      }
    }
    fetchStats();
  }, []);

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-[#c9a227] border-t-transparent rounded-full" />
      </div>
    );
  }

  const categoryCounts: Record<string, number> = {
    "Deity Prints": products.filter((p) => p.category === "Deity Paintings" || (p.category as string) === "Deity Prints").length,
    "Temple Prints": products.filter((p) => p.category === "Temple Paintings" || (p.category as string) === "Temple Prints").length,
    "Sculpture Prints": products.filter((p) => p.category === "Sculpture Paintings" || (p.category as string) === "Sculpture Prints").length,
    "Premium Sets": products.filter((p) => p.category === "Premium Sets").length,
  };

  const recentProducts = [...products].reverse().slice(0, 6);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#c9a227]">
            Frames of Divine • Admin
          </span>
          <h1 className="text-3xl md:text-4xl font-serif font-medium uppercase tracking-tight text-white mt-1">
            Devotional Store Dashboard
          </h1>
          <p className="text-zinc-400 mt-1 text-sm">
            Centralized management for prints, discount coupons, customer reviews, analytics, and custom orders
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/products/add"
            className="flex items-center gap-2 bg-[#c9a227] text-black font-black uppercase tracking-wider text-xs px-4 py-2.5 rounded-xl hover:brightness-110 transition-all shadow-md shadow-[#c9a227]/20"
          >
            <PlusCircle className="w-4 h-4" />
            Add New Print
          </Link>
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 border border-white/10 hover:border-[#c9a227]/40 text-white font-bold uppercase tracking-wider text-xs px-4 py-2.5 rounded-xl transition-all"
          >
            <ExternalLink className="w-4 h-4 text-[#c9a227]" />
            Live Gallery
          </Link>
        </div>
      </div>

      {/* Primary Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {/* Total Products */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-[#070707] border border-[#c9a227]/20 rounded-2xl p-5"
        >
          <div className="flex items-start justify-between mb-3">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
              Devotional Prints
            </span>
            <Package className="w-4 h-4 text-[#c9a227]" />
          </div>
          <p className="text-3xl font-black text-white">{products.length}</p>
          <span className="text-[10px] text-zinc-500 mt-1 block">Live gallery catalog items</span>
        </motion.div>

        {/* Orders & Payments */}
        <Link href="/admin/orders">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.12 }}
            className="bg-[#070707] border border-[#c9a227]/30 hover:border-[#c9a227] transition-all rounded-2xl p-5 cursor-pointer h-full"
          >
            <div className="flex items-start justify-between mb-3">
              <span className="text-xs text-[#c9a227] uppercase tracking-wider font-semibold">
                Orders & Payments
              </span>
              <ShoppingBag className="w-4 h-4 text-[#c9a227]" />
            </div>
            <p className="text-3xl font-black text-white">{stats.ordersCount}</p>
            <span className="text-[10px] text-zinc-400 mt-1 block">
              ₹{stats.ordersRevenue.toLocaleString("en-IN")} collected
            </span>
          </motion.div>
        </Link>

        {/* Active Coupons */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
          className="bg-[#070707] border border-white/5 hover:border-[#c9a227]/30 transition-all rounded-2xl p-5"
        >
          <div className="flex items-start justify-between mb-3">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
              Active Coupons
            </span>
            <Ticket className="w-4 h-4 text-[#c9a227]" />
          </div>
          <p className="text-3xl font-black text-white">{stats.activeCoupons}</p>
          <span className="text-[10px] text-zinc-500 mt-1 block">
            {stats.couponsCount} configured reverse-price offers
          </span>
        </motion.div>

        {/* Customer Reviews */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-[#070707] border border-white/5 hover:border-[#c9a227]/30 transition-all rounded-2xl p-5"
        >
          <div className="flex items-start justify-between mb-3">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
              Devotee Reviews
            </span>
            <MessageSquare className="w-4 h-4 text-green-400" />
          </div>
          <p className="text-3xl font-black text-white">{stats.reviewsCount}</p>
          <span className="text-[10px] text-zinc-500 mt-1 block">
            Average score: {stats.avgRating} / 5.0
          </span>
        </motion.div>

        {/* Today's Traffic */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.25 }}
          className="bg-[#070707] border border-white/5 hover:border-[#c9a227]/30 transition-all rounded-2xl p-5"
        >
          <div className="flex items-start justify-between mb-3">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
              Today&apos;s Visitors
            </span>
            <BarChart3 className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-3xl font-black text-white">{stats.todayVisitors}</p>
          <span className="text-[10px] text-zinc-500 mt-1 block">
            {stats.todayViews} page views recorded
          </span>
        </motion.div>

        {/* Custom Enquiries */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-[#070707] border border-white/5 hover:border-[#c9a227]/30 transition-all rounded-2xl p-5"
        >
          <div className="flex items-start justify-between mb-3">
            <span className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
              Custom Orders
            </span>
            <Send className="w-4 h-4 text-yellow-400" />
          </div>
          <p className="text-3xl font-black text-white">{stats.enquiriesCount}</p>
          <span className="text-[10px] text-yellow-500 mt-1 block">
            {stats.newEnquiries} new requests pending
          </span>
        </motion.div>
      </div>

      {/* Catalog: Categories & Deities */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-serif font-bold text-white uppercase tracking-wider">
              Sacred Collections & Themes
            </h2>
            <p className="text-xs text-zinc-400">
              Browse categories or filter by deities and temple architectures
            </p>
          </div>
          <div className="flex gap-3">
            <Link
              href="/admin/categories"
              className="text-xs font-bold text-[#c9a227] hover:underline uppercase tracking-wider"
            >
              Manage Categories →
            </Link>
            <Link
              href="/admin/brands"
              className="text-xs font-bold text-[#c9a227] hover:underline uppercase tracking-wider"
            >
              Manage Deities & Themes →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {catalogCategories.map((cat) => {
            const Icon = categoryIconBySlug[cat.slug] || Layers;
            const brandCount = catalogBrands.filter(
              (b) => b.category_id === cat.id || b.category_id === cat.slug
            ).length;
            return (
              <Link
                key={cat.id}
                href={`/admin/brands?category=${cat.slug}`}
                className="bg-[#070707] border border-white/10 rounded-xl p-4 hover:border-[#c9a227]/40 transition-all group"
              >
                <Icon className="w-5 h-5 text-[#c9a227] mb-2" />
                <p className="font-bold text-white text-sm uppercase leading-tight group-hover:text-[#c9a227] transition-colors">
                  {cat.name}
                </p>
                <p className="text-xs font-semibold text-zinc-400 mt-1">
                  {brandCount > 0 ? `${brandCount} deities / themes` : "All editions"}
                </p>
              </Link>
            );
          })}
        </div>

        {catalogBrands.length > 0 && (
          <div className="bg-[#070707] border border-white/5 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#c9a227]" />
                <h3 className="font-bold text-white uppercase text-xs tracking-wider">
                  Featured Deities & Temples
                </h3>
              </div>
              <Link href="/admin/brands" className="text-xs text-[#c9a227] hover:underline">
                View all ({catalogBrands.length})
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {catalogBrands
                .filter((b) => b.featured)
                .slice(0, 16)
                .map((b) => (
                  <span
                    key={brandOptionKey(b)}
                    className="px-3 py-1.5 rounded-lg bg-[#c9a227]/10 border border-[#c9a227]/30 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <span>🕉️</span> {b.name}
                  </span>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick Action Hub: 4 Key Sections */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/admin/coupons"
          className="group flex items-center gap-4 p-5 bg-[#070707] border border-white/5 rounded-2xl hover:border-[#c9a227]/40 transition-all"
        >
          <div className="w-12 h-12 rounded-xl bg-[#c9a227]/10 border border-[#c9a227]/20 flex items-center justify-center group-hover:bg-[#c9a227]/20 transition-colors">
            <Ticket className="w-5 h-5 text-[#c9a227]" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Discount Coupons</h3>
            <p className="text-xs text-zinc-500">Reverse-price formula & codes</p>
          </div>
        </Link>

        <Link
          href="/admin/reviews"
          className="group flex items-center gap-4 p-5 bg-[#070707] border border-white/5 rounded-2xl hover:border-[#c9a227]/40 transition-all"
        >
          <div className="w-12 h-12 rounded-xl bg-[#c9a227]/10 border border-[#c9a227]/20 flex items-center justify-center group-hover:bg-[#c9a227]/20 transition-colors">
            <MessageSquare className="w-5 h-5 text-[#c9a227]" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Customer Reviews</h3>
            <p className="text-xs text-zinc-500">Manage storefront testimonials</p>
          </div>
        </Link>

        <Link
          href="/admin/analytics"
          className="group flex items-center gap-4 p-5 bg-[#070707] border border-white/5 rounded-2xl hover:border-[#c9a227]/40 transition-all"
        >
          <div className="w-12 h-12 rounded-xl bg-[#c9a227]/10 border border-[#c9a227]/20 flex items-center justify-center group-hover:bg-[#c9a227]/20 transition-colors">
            <BarChart3 className="w-5 h-5 text-[#c9a227]" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Visitor Analytics</h3>
            <p className="text-xs text-zinc-500">Traffic trends & top pages</p>
          </div>
        </Link>

        <Link
          href="/admin/enquiries"
          className="group flex items-center gap-4 p-5 bg-[#070707] border border-white/5 rounded-2xl hover:border-[#c9a227]/40 transition-all"
        >
          <div className="w-12 h-12 rounded-xl bg-[#c9a227]/10 border border-[#c9a227]/20 flex items-center justify-center group-hover:bg-[#c9a227]/20 transition-colors">
            <Send className="w-5 h-5 text-[#c9a227]" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Custom Enquiries</h3>
            <p className="text-xs text-zinc-500">Bespoke devotional requests</p>
          </div>
        </Link>

        <Link
          href="/admin/customizations"
          className="group flex items-center gap-4 p-5 bg-[#070707] border border-white/5 rounded-2xl hover:border-[#c9a227]/40 transition-all"
        >
          <div className="w-12 h-12 rounded-xl bg-[#c9a227]/10 border border-[#c9a227]/20 flex items-center justify-center group-hover:bg-[#c9a227]/20 transition-colors">
            <Sliders className="w-5 h-5 text-[#c9a227]" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Customization Options</h3>
            <p className="text-xs text-zinc-500">Dynamic dimensions, frames & pricing</p>
          </div>
        </Link>
      </div>

      {/* Devotional Prints */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-white">Recent Devotional Prints</h2>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c9a227] hover:underline"
          >
            Manage All ({products.length})
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {recentProducts.length === 0 ? (
          <p className="text-zinc-500 text-sm">No products yet.</p>
        ) : (
          <div className="bg-[#070707] border border-white/5 rounded-2xl overflow-hidden">
            {recentProducts.map((product, i) => (
              <div
                key={product.id}
                className={`flex items-center gap-4 p-4 hover:bg-white/[0.02] transition-colors ${
                  i < recentProducts.length - 1
                    ? "border-b border-white/5"
                    : ""
                }`}
              >
                <Link
                  href={`/admin/products/edit/${product.id}`}
                  className="flex items-center gap-4 flex-1 min-w-0 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-zinc-900 overflow-hidden flex-shrink-0">
                    {product.images[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        <Package className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate group-hover:text-[#c9a227] transition-colors">
                      {product.name}
                    </p>
                    <p className="text-xs text-zinc-300 font-medium truncate">
                      {product.category} · {product.brand}
                    </p>
                  </div>
                </Link>
                <span className="text-sm font-bold text-[#c9a227] flex-shrink-0">
                  {currency.format(product.price)}
                </span>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Link
                    href={`/admin/products/edit/${product.id}`}
                    title="Edit Print"
                    className="p-2 rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:border-[#c9a227]/40 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </Link>
                  {deleteConfirm === product.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === product.id}
                        onClick={() => handleDeleteProduct(product.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500 text-white text-xs font-bold hover:bg-red-600 disabled:opacity-50 transition-colors"
                      >
                        {deletingId === product.id ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === product.id}
                        onClick={() => setDeleteConfirm(null)}
                        className="px-2 py-1.5 rounded-lg border border-white/10 text-zinc-300 text-xs font-semibold hover:text-white transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      title="Delete Print"
                      onClick={() => setDeleteConfirm(product.id)}
                      className="p-2 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
