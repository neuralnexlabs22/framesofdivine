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
    const { data, error } = await supabaseQuery<any[]>("categories", {
      query: "order=display_order.asc",
      useServiceRole: true,
    });

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }

    return NextResponse.json({ categories: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, slug, description = "", display_order = 0, image_url = "" } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const cleanSlug = normalizeSlug(String(slug || name));
    if (!cleanSlug) {
      return NextResponse.json({ error: "Valid category slug is required" }, { status: 400 });
    }

    // Check if slug or id already exists
    const { data: existing } = await supabaseQuery<any[]>("categories", {
      query: `or=(slug.eq.${encodeURIComponent(cleanSlug)},id.eq.${encodeURIComponent(cleanSlug)})&limit=1`,
      useServiceRole: true,
    });
    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: "A category with this URL slug already exists" },
        { status: 409 }
      );
    }

    const id = body.id ? normalizeSlug(String(body.id)) || `cat-${cleanSlug}` : cleanSlug;
    const payload = {
      id,
      name: String(name).trim(),
      slug: cleanSlug,
      description: String(description || "").trim(),
      display_order: Number(display_order) || 0,
      image_url: image_url || null,
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseQuery<any[]>("categories", {
      method: "POST",
      body: payload,
      useServiceRole: true,
    });

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }

    return NextResponse.json({ success: true, category: data?.[0] || payload }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to add category" }, { status: 500 });
  }
}
