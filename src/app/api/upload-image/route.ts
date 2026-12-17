import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://xruuhhtxnhtaqzdyzimf.supabase.co";
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const BUCKET_NAME = "product-images";

async function ensureBucketExists(): Promise<void> {
  if (!SUPABASE_SERVICE_KEY) return;
  await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: BUCKET_NAME, name: BUCKET_NAME, public: true }),
  }).catch(() => {});
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files (JPEG, PNG, WebP) are allowed" },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Image size must be 10MB or less" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const ext = path.extname(file.name) || ".webp";
    const cleanExt = [".jpg", ".jpeg", ".png", ".webp", ".svg", ".gif", ".avif"].includes(
      ext.toLowerCase()
    )
      ? ext.toLowerCase()
      : ".webp";
    const filename = `devotional-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${cleanExt}`;

    // 1. Primary persistent storage: Supabase Storage public bucket
    if (SUPABASE_SERVICE_KEY) {
      const uploadToSupabase = () =>
        fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${filename}`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_SERVICE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
            "Content-Type": file.type || "image/webp",
            "x-upsert": "true",
          },
          body: buffer,
        });

      let storageRes = await uploadToSupabase();

      if (!storageRes.ok) {
        await ensureBucketExists();
        storageRes = await uploadToSupabase();
      }

      if (storageRes.ok) {
        const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${filename}`;
        return NextResponse.json({ success: true, url: publicUrl });
      }

      const errBody = await storageRes.text().catch(() => "");
      console.warn("Supabase storage upload failed, trying local fallback:", errBody);
    }

    // 2. Local filesystem fallback (for offline/local dev without Supabase key)
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const filepath = path.join(uploadDir, filename);

    await writeFile(filepath, buffer);

    const publicUrl = `/uploads/${filename}`;
    return NextResponse.json({ success: true, url: publicUrl });
  } catch (err: any) {
    console.error("Upload handler error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload image" },
      { status: 500 }
    );
  }
}
