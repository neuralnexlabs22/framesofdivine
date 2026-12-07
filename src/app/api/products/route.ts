import { NextRequest, NextResponse } from "next/server";
import { supabaseQuery } from "@/lib/supabaseDb";
import { products as defaultProducts } from "@/data/products";

function mapDbToProduct(row: any) {
  let cat = row.category || "Deity Paintings";
  let desc = row.description || "";
  if (desc) {
    const match = desc.match(/<!--category:(.*?)-->/);
    if (match) {
      cat = match[1];
      desc = desc.replace(/<!--category:.*?-->\s*/g, "");
    }
  }

  let frameModels: any[] = [];
  if (Array.isArray(row.frame_models)) {
    frameModels = row.frame_models;
  } else if (desc.includes("<!--frame_models:")) {
    const match = desc.match(/<!--frame_models:(.*?)-->/);
    if (match) {
      try {
        frameModels = JSON.parse(match[1]);
      } catch {}
    }
  }
  desc = desc.replace(/<!--frame_models:.*?-->\s*/g, "");

  let estDelivery = row.estimated_delivery_days;
  if (!estDelivery && desc.includes("<!--delivery_days:")) {
    const match = desc.match(/<!--delivery_days:(.*?)-->/);
    if (match) {
      estDelivery = match[1];
    }
  }
  desc = desc.replace(/<!--delivery_days:.*?-->\s*/g, "");

  let delFee = row.delivery_fee;
  if ((delFee === undefined || delFee === null) && desc.includes("<!--delivery_fee:")) {
    const match = desc.match(/<!--delivery_fee:(.*?)-->/);
    if (match) {
      delFee = Number(match[1]) || 0;
    }
  }
  desc = desc.replace(/<!--delivery_fee:.*?-->\s*/g, "");

  let isReadyStock = Boolean(row.is_ready_stock);
  if (desc.includes("<!--ready_stock:true-->")) {
    isReadyStock = true;
  } else if (desc.includes("<!--ready_stock:false-->")) {
    isReadyStock = false;
  }
  desc = desc.replace(/<!--ready_stock:.*?-->\s*/g, "");

  let delMinDays = typeof row.delivery_min_days === "number" ? row.delivery_min_days : undefined;
  let delMaxDays = typeof row.delivery_max_days === "number" ? row.delivery_max_days : undefined;
  if (desc.includes("<!--delivery_min_days:")) {
    const match = desc.match(/<!--delivery_min_days:(\d+)-->/);
    if (match) {
      delMinDays = parseInt(match[1], 10);
    }
  }
  desc = desc.replace(/<!--delivery_min_days:.*?-->\s*/g, "");
  if (desc.includes("<!--delivery_max_days:")) {
    const match = desc.match(/<!--delivery_max_days:(\d+)-->/);
    if (match) {
      delMaxDays = parseInt(match[1], 10);
    }
  }
  desc = desc.replace(/<!--delivery_max_days:.*?-->\s*/g, "");

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brand || "Frames of Divine",
    price: Number(row.price),
    originalPrice: row.original_price ? Number(row.original_price) : undefined,
    category: cat,
    category_id: row.category_id || undefined,
    images: Array.isArray(row.images) ? row.images : [],
    description: desc.trim(),
    stock: row.stock ?? 10,
    colors: Array.isArray(row.colors) ? row.colors : [],
    materials: Array.isArray(row.materials) ? row.materials : Array.isArray(row.colors) ? row.colors : [],
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    frame_models: frameModels,
    frameModels,
    frame_model: row.frame_model || (frameModels[0]?.label || undefined),
    estimated_delivery_days: estDelivery || "5-7 business days",
    estimatedDeliveryDays: estDelivery || "5-7 business days",
    delivery_fee: Number(delFee || 0),
    deliveryFee: Number(delFee || 0),
    is_ready_stock: isReadyStock,
    isReadyStock,
    delivery_min_days: delMinDays,
    delivery_max_days: delMaxDays,
    deliveryMinDays: delMinDays,
    deliveryMaxDays: delMaxDays,
    isNew: Boolean(row.is_new),
    isTrending: Boolean(row.is_trending),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");

    let query = "order=created_at.desc";
    if (category && category !== "All") {
      query += `&category=eq.${encodeURIComponent(category)}`;
    }

    const { data: dbRows, error } = await supabaseQuery<any[]>("products", {
      query,
      useServiceRole: true,
    });

    if (error) {
      console.warn("Supabase products query fallback:", error);
      return NextResponse.json({ products: defaultProducts });
    }

    // If Supabase table is completely empty, automatically seed with default products
    if (!dbRows || dbRows.length === 0) {
      console.log("Supabase products table empty. Seeding initial catalog...");
      for (const p of defaultProducts) {
        const seedPayload = {
          id: p.id,
          name: p.name,
          slug: (p as any).slug || p.id,
          brand: p.brand || "Frames of Divine",
          price: p.price,
          original_price: p.originalPrice || Math.round(p.price * 1.35),
          category: p.category,
          images: p.images || [],
          description: p.description || "",
          stock: p.stock ?? 10,
          colors: p.colors || [],
          sizes: p.sizes || ["15 x 18 in", "17 x 21 in", "20 x 24 in"],
          is_new: Boolean(p.isNew),
          is_trending: Boolean(p.isTrending),
        };
        await supabaseQuery("products", {
          method: "POST",
          body: seedPayload,
          useServiceRole: true,
        });
      }

      // Re-fetch seeded rows
      const { data: seededRows } = await supabaseQuery<any[]>("products", {
        query: "order=created_at.desc",
        useServiceRole: true,
      });

      if (seededRows && seededRows.length > 0) {
        return NextResponse.json({ products: seededRows.map(mapDbToProduct) });
      }

      return NextResponse.json({ products: defaultProducts });
    }

    return NextResponse.json({ products: dbRows.map(mapDbToProduct) });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      brand = "Frames of Divine",
      price,
      originalPrice,
      category,
      category_id,
      images = [],
      description = "",
      stock = 10,
      colors = [],
      materials = [],
      sizes = [],
      frame_models = [],
      frameModels = [],
      estimated_delivery_days,
      estimatedDeliveryDays,
      delivery_fee,
      deliveryFee,
      is_ready_stock,
      isReadyStock,
      delivery_min_days,
      delivery_max_days,
      deliveryMinDays,
      deliveryMaxDays,
      isNew = false,
      isTrending = false,
    } = body;

    const effectiveDeliveryDays = estimated_delivery_days || estimatedDeliveryDays || "5-7 business days";
    const effectiveDeliveryFee = Number(delivery_fee ?? deliveryFee ?? 0);
    const effectiveFrameModels = frame_models.length > 0 ? frame_models : frameModels;
    const effectiveMaterials = materials.length > 0 ? materials : colors;
    const effectiveReadyStock = Boolean(is_ready_stock ?? isReadyStock ?? false);
    const effectiveMinDays = delivery_min_days !== undefined ? Number(delivery_min_days) : deliveryMinDays !== undefined ? Number(deliveryMinDays) : undefined;
    const effectiveMaxDays = delivery_max_days !== undefined ? Number(delivery_max_days) : deliveryMaxDays !== undefined ? Number(deliveryMaxDays) : undefined;
    const parsedStock = Number.isFinite(Number(stock)) ? Math.max(0, Number(stock)) : 10;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Product name is required" }, { status: 400 });
    }

    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      return NextResponse.json({ error: "Valid price is required" }, { status: 400 });
    }

    const id = body.id || `god-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    let slug =
      body.slug ||
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
    if (!slug) slug = id;

    // Ensure unique slug to avoid unique constraint collision on same-named products
    const { data: existingSlug } = await supabaseQuery<any[]>("products", {
      query: `slug=eq.${encodeURIComponent(slug)}&select=id&limit=1`,
      useServiceRole: true,
    });
    if (existingSlug && existingSlug.length > 0) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    // Prepare clean embedded tags
    const cleanDesc = String(description || "")
      .replace(/<!--ready_stock:.*?-->\s*/g, "")
      .replace(/<!--delivery_min_days:.*?-->\s*/g, "")
      .replace(/<!--delivery_max_days:.*?-->\s*/g, "")
      .replace(/<!--delivery_days:.*?-->\s*/g, "")
      .replace(/<!--delivery_fee:.*?-->\s*/g, "")
      .trim();

    let tags = `<!--ready_stock:${effectiveReadyStock ? "true" : "false"}-->\n`;
    if (effectiveDeliveryDays) tags += `<!--delivery_days:${effectiveDeliveryDays}-->\n`;
    if (effectiveDeliveryFee !== undefined) tags += `<!--delivery_fee:${effectiveDeliveryFee}-->\n`;
    if (effectiveMinDays !== undefined && Number.isFinite(effectiveMinDays)) {
      tags += `<!--delivery_min_days:${effectiveMinDays}-->\n`;
    }
    if (effectiveMaxDays !== undefined && Number.isFinite(effectiveMaxDays)) {
      tags += `<!--delivery_max_days:${effectiveMaxDays}-->\n`;
    }

    const basePayload: any = {
      id,
      name: name.trim(),
      slug,
      brand: brand.trim() || "Frames of Divine",
      price: numPrice,
      original_price: originalPrice ? Number(originalPrice) : null,
      category: category || "Deity Paintings",
      category_id: category_id || null,
      images: Array.isArray(images) ? images : [],
      description: `${tags}${cleanDesc}`,
      stock: parsedStock,
      colors: Array.isArray(colors) ? colors : [],
      materials: Array.isArray(effectiveMaterials) ? effectiveMaterials : [],
      sizes: Array.isArray(sizes) ? sizes : [],
      frame_models: Array.isArray(effectiveFrameModels) ? effectiveFrameModels : [],
      frame_model: effectiveFrameModels[0]?.label || null,
      is_new: Boolean(isNew),
      is_trending: Boolean(isTrending),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let activePayload = { ...basePayload };
    let { data, error } = await supabaseQuery<any[]>("products", {
      method: "POST",
      body: activePayload,
      useServiceRole: true,
    });

    if (
      error &&
      typeof error === "string" &&
      (error.includes("frame_models") ||
        error.includes("frame_model") ||
        error.includes("materials") ||
        error.includes("category_id"))
    ) {
      console.warn("Some extended columns missing in Supabase. Retrying with core columns...");
      const fallbackPayload = { ...activePayload };
      delete fallbackPayload.frame_models;
      delete fallbackPayload.frame_model;
      delete fallbackPayload.materials;
      delete fallbackPayload.category_id;
      if (effectiveFrameModels && effectiveFrameModels.length > 0) {
        fallbackPayload.description = `<!--frame_models:${JSON.stringify(effectiveFrameModels)}-->\n${fallbackPayload.description}`;
      }
      activePayload = fallbackPayload;
      const retryRes = await supabaseQuery<any[]>("products", {
        method: "POST",
        body: activePayload,
        useServiceRole: true,
      });
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error && typeof error === "string" && error.includes("products_category_check")) {
      console.warn("Retrying insert with Deity Paintings category fallback and embedded category tag...");
      const retryPayload = {
        ...activePayload,
        category: "Deity Paintings",
        description: `<!--category:${category || "Deity Paintings"}-->\n${activePayload.description || ""}`,
      };
      const retryRes = await supabaseQuery<any[]>("products", {
        method: "POST",
        body: retryPayload,
        useServiceRole: true,
      });
      data = retryRes.data;
      error = retryRes.error;
      if (!error) {
        activePayload = retryPayload;
      }
    }

    if (error) {
      console.error("Supabase insert product error:", error);
      return NextResponse.json({ error }, { status: 500 });
    }

    const created = data?.[0] ? mapDbToProduct(data[0]) : mapDbToProduct(activePayload);
    return NextResponse.json({ success: true, product: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to create product" },
      { status: 500 }
    );
  }
}
