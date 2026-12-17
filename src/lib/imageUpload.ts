async function compressImageToWebpBlob(file: File, maxDimension = 1600, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This browser could not process the image");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", quality)
  );
  if (!blob) throw new Error("Failed to compress image");
  return blob;
}

export async function uploadAdminImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Select an image file");
  if (file.size > 15 * 1024 * 1024) throw new Error("Image must be 15 MB or smaller");

  let uploadFile: File = file;

  // Compress large images (> 2.5 MB) client-side so uploads always stay within Vercel's 4.5 MB limit
  if (file.size > 2.5 * 1024 * 1024 && file.type !== "image/svg+xml") {
    try {
      const compressedBlob = await compressImageToWebpBlob(file, 1600, 0.85);
      const baseName = file.name.replace(/\.[^.]+$/, "") || "artwork";
      uploadFile = new File([compressedBlob], `${baseName}.webp`, { type: "image/webp" });
    } catch (compErr) {
      console.warn("Pre-upload compression skipped:", compErr);
    }
  }

  // Upload to server -> Supabase Storage CDN
  try {
    const formData = new FormData();
    formData.append("file", uploadFile);
    const res = await fetch("/api/upload-image", {
      method: "POST",
      body: formData,
    });
    if (res.ok) {
      const data = await res.json();
      if (data.url) return data.url;
    } else {
      const errText = await res.text().catch(() => "");
      console.warn("Server upload returned non-OK:", res.status, errText);
    }
  } catch (err) {
    console.warn("Server upload failed, falling back to client canvas WebP:", err);
  }

  // Last-resort graceful fallback: compact WebP data URL
  const fallbackBlob = await compressImageToWebpBlob(file, 1200, 0.72);
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read compressed image"));
    reader.readAsDataURL(fallbackBlob);
  });
}

export async function uploadAdminRemoteUrl(url: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Enter a valid image URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Image URLs must use HTTP or HTTPS");
  }
  return parsed.toString();
}
