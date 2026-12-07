import { NextRequest, NextResponse } from "next/server";
import { supabaseQuery } from "@/lib/supabaseDb";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const encoded = encodeURIComponent(id);
    const { data, error } = await supabaseQuery<any[]>("products", {
      query: `or=(id.eq.${encoded},slug.eq.${encoded})&limit=1`,
      useServiceRole: true,
    });

    if (error || !data || data.length === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ product: data[0] });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch product" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updatePayload: any = {
      updated_at: new Date().toISOString(),
    };

    if (body.name !== undefined) updatePayload.name = String(body.name).trim();
    if (body.slug !== undefined) updatePayload.slug = String(body.slug).trim();
    if (body.brand !== undefined) updatePayload.brand = String(body.brand).trim();
    if (body.price !== undefined) updatePayload.price = Number(body.price);
    if (body.originalPrice !== undefined)
      updatePayload.original_price = body.originalPrice ? Number(body.originalPrice) : null;
    if (body.category !== undefined) {
      updatePayload.category = body.category;
    }
    if (body.category_id !== undefined) {
      updatePayload.category_id = body.category_id;
    }
    if (body.images !== undefined) updatePayload.images = body.images;
    if (body.description !== undefined) updatePayload.description = String(body.description).trim();
    if (body.stock !== undefined) updatePayload.stock = Math.max(0, Number(body.stock) || 0);
    if (body.colors !== undefined) updatePayload.colors = body.colors;
    if (body.materials !== undefined) updatePayload.materials = body.materials;
    if (body.sizes !== undefined) updatePayload.sizes = body.sizes;
    if (body.frame_models !== undefined || body.frameModels !== undefined) {
      updatePayload.frame_models = body.frame_models || body.frameModels;
    }
    if (body.frame_model !== undefined || body.frameModel !== undefined) {
      updatePayload.frame_model = body.frame_model || body.frameModel;
    }
    if (body.isNew !== undefined) updatePayload.is_new = Boolean(body.isNew);
    if (body.isTrending !== undefined) updatePayload.is_trending = Boolean(body.isTrending);

    // Embed delivery / ready stock metadata tags in description cleanly when updated or when description changes
    const hasMetaChange =
      body.is_ready_stock !== undefined ||
      body.isReadyStock !== undefined ||
      body.delivery_min_days !== undefined ||
      body.deliveryMinDays !== undefined ||
      body.delivery_max_days !== undefined ||
      body.deliveryMaxDays !== undefined ||
      body.estimated_delivery_days !== undefined ||
      body.estimatedDeliveryDays !== undefined ||
      body.delivery_fee !== undefined ||
      body.deliveryFee !== undefined;

    if (hasMetaChange || body.description !== undefined) {
      const { data: currData } = await supabaseQuery<any[]>("products", {
        query: `id=eq.${encodeURIComponent(id)}&select=description`,
        useServiceRole: true,
      });
      const prevDesc = currData?.[0]?.description || "";
      const sourceForExistingTags = prevDesc;

      const prevReadyMatch = sourceForExistingTags.match(/<!--ready_stock:(true|false)-->/);
      const prevMinMatch = sourceForExistingTags.match(/<!--delivery_min_days:(\d+)-->/);
      const prevMaxMatch = sourceForExistingTags.match(/<!--delivery_max_days:(\d+)-->/);
      const prevDaysMatch = sourceForExistingTags.match(/<!--delivery_days:(.*?)-->/);
      const prevFeeMatch = sourceForExistingTags.match(/<!--delivery_fee:(.*?)-->/);
      const prevCatMatch = sourceForExistingTags.match(/<!--category:(.*?)-->/);

      const rawBaseDesc = (updatePayload.description !== undefined ? updatePayload.description : prevDesc)
        .replace(/<!--ready_stock:.*?-->\s*/g, "")
        .replace(/<!--delivery_min_days:.*?-->\s*/g, "")
        .replace(/<!--delivery_max_days:.*?-->\s*/g, "")
        .replace(/<!--delivery_days:.*?-->\s*/g, "")
        .replace(/<!--delivery_fee:.*?-->\s*/g, "")
        .replace(/<!--category:.*?-->\s*/g, "")
        .trim();

      const isRS =
        body.is_ready_stock !== undefined || body.isReadyStock !== undefined
          ? Boolean(body.is_ready_stock ?? body.isReadyStock)
          : prevReadyMatch?.[1] === "true";

      const minD =
        body.delivery_min_days !== undefined || body.deliveryMinDays !== undefined
          ? body.delivery_min_days ?? body.deliveryMinDays
          : prevMinMatch?.[1];

      const maxD =
        body.delivery_max_days !== undefined || body.deliveryMaxDays !== undefined
          ? body.delivery_max_days ?? body.deliveryMaxDays
          : prevMaxMatch?.[1];

      const estDays =
        body.estimated_delivery_days || body.estimatedDeliveryDays || prevDaysMatch?.[1];

      const delFee =
        body.delivery_fee !== undefined || body.deliveryFee !== undefined
          ? Number(body.delivery_fee ?? body.deliveryFee ?? 0)
          : prevFeeMatch?.[1];

      let tags = "";
      if (prevCatMatch?.[1] && body.category === undefined) {
        tags += `<!--category:${prevCatMatch[1]}-->\n`;
      }
      tags += `<!--ready_stock:${isRS ? "true" : "false"}-->\n`;
      if (estDays) tags += `<!--delivery_days:${estDays}-->\n`;
      if (delFee !== undefined && delFee !== "") tags += `<!--delivery_fee:${delFee}-->\n`;
      if (minD !== undefined && minD !== null && minD !== "") tags += `<!--delivery_min_days:${minD}-->\n`;
      if (maxD !== undefined && maxD !== null && maxD !== "") tags += `<!--delivery_max_days:${maxD}-->\n`;

      updatePayload.description = `${tags}${rawBaseDesc}`;
    }

    let activePayload = { ...updatePayload };
    let { data, error } = await supabaseQuery<any[]>("products", {
      method: "PATCH",
      query: `id=eq.${encodeURIComponent(id)}`,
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
      console.warn("Some extended columns missing in Supabase. Retrying patch with core columns...");
      const fallbackPayload = { ...activePayload };
      const models = fallbackPayload.frame_models;
      delete fallbackPayload.frame_models;
      delete fallbackPayload.frame_model;
      delete fallbackPayload.materials;
      delete fallbackPayload.category_id;
      if (models) {
        fallbackPayload.description = `<!--frame_models:${JSON.stringify(models)}-->\n${fallbackPayload.description || ""}`;
      }
      activePayload = fallbackPayload;
      const retryRes = await supabaseQuery<any[]>("products", {
        method: "PATCH",
        query: `id=eq.${encodeURIComponent(id)}`,
        body: activePayload,
        useServiceRole: true,
      });
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error && typeof error === "string" && error.includes("products_category_check")) {
      console.warn("Retrying patch with fallback category and embedded category tag due to check constraint...");
      const retryPayload = {
        ...activePayload,
        category: "Deity Paintings",
        description: `<!--category:${activePayload.category || "Deity Paintings"}-->\n${activePayload.description || ""}`,
      };
      const retryRes = await supabaseQuery<any[]>("products", {
        method: "PATCH",
        query: `id=eq.${encodeURIComponent(id)}`,
        body: retryPayload,
        useServiceRole: true,
      });
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }

    return NextResponse.json({ success: true, product: data?.[0] || activePayload });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { error } = await supabaseQuery("products", {
      method: "DELETE",
      query: `id=eq.${encodeURIComponent(id)}`,
      useServiceRole: true,
    });

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to delete product" },
      { status: 500 }
    );
  }
}
