import { NextRequest, NextResponse } from "next/server";
import { supabaseQuery } from "@/lib/supabaseDb";

function normalizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET() {
  try {
    const { data, error } = await supabaseQuery<any[]>("brands", {
      query: "order=created_at.asc",
      useServiceRole: true,
    });

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }

    return NextResponse.json({ brands: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load brands" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      slug,
      category_id,
      category_name = "Deity Paintings",
      description = "",
      logo_url = "",
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const brandSlug = normalizeSlug(String(slug || name)) || `theme-${Date.now().toString(36)}`;
    const catSlug = category_id ? normalizeSlug(String(category_id)) : normalizeSlug(String(category_name || ""));
    let id = body.id ? String(body.id).trim() : `${catSlug || "b"}-${brandSlug}`;

    // Ensure unique ID if another brand with same id already exists
    const { data: existingId } = await supabaseQuery<any[]>("brands", {
      query: `id=eq.${encodeURIComponent(id)}&limit=1`,
      useServiceRole: true,
    });
    if (existingId && existingId.length > 0) {
      id = `${id}-${Date.now().toString(36).slice(-4)}`;
    }

    const payload: Record<string, any> = {
      id,
      name: String(name).trim(),
      slug: brandSlug,
      category_id: catSlug || null,
      category_name: String(category_name || catSlug || "Deity Paintings").trim(),
      description: String(description || "").trim(),
      logo_url: logo_url || null,
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseQuery<any[]>("brands", {
      method: "POST",
      body: payload,
      useServiceRole: true,
    });

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }

    return NextResponse.json({ success: true, brand: data?.[0] || payload }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to add brand" }, { status: 500 });
  }
}
