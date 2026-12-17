"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

interface ProductImageGalleryProps {
  images: string[];
  alt: string;
  cropPosition?: string;
}

export default function ProductImageGallery({
  images,
  alt,
  cropPosition,
}: ProductImageGalleryProps) {
  const cleanImages = (images || []).map((src) => (src || "").trim()).filter(Boolean);
  const displayImages =
    cleanImages.length > 0 ? cleanImages : ["/assets/devotional/deity-gallery-montage.png"];

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});

  const activeSrc = displayImages[selectedIndex] || displayImages[0];
  const hasFailed = Boolean(failedIndices[selectedIndex]);

  return (
    <div className="space-y-4">
      <div className="relative min-h-[420px] sm:min-h-[540px] md:min-h-[640px] w-full overflow-hidden border border-black-deep/15 bg-[#eae4d6] flex items-center justify-center p-3">
        {cropPosition && selectedIndex === 0 ? (
          <div
            className="absolute inset-0 bg-cover bg-no-repeat"
            role="img"
            aria-label={alt}
            style={{
              backgroundImage: `url(${activeSrc})`,
              backgroundPosition: cropPosition,
              backgroundSize: "400% 300%",
            }}
          />
        ) : hasFailed ? (
          <div className="flex flex-col items-center justify-center text-center p-8 text-black-charcoal/60">
            <Sparkles className="h-10 w-10 text-[#c9a227] mb-3" />
            <p className="font-serif text-lg uppercase text-black-deep">{alt}</p>
            <p className="mt-1 text-xs">Image preview unavailable</p>
          </div>
        ) : (
          <img
            src={activeSrc}
            alt={alt}
            onError={() =>
              setFailedIndices((prev) => ({
                ...prev,
                [selectedIndex]: true,
              }))
            }
            className="max-h-[620px] w-full h-full object-contain"
          />
        )}
      </div>

      {displayImages.length > 1 && (
        <div className="grid grid-cols-5 gap-3">
          {displayImages.map((src, idx) => (
            <button
              key={`${idx}-${src.slice(0, 32)}`}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`relative aspect-square overflow-hidden border bg-[#eae4d6] p-1 transition-all ${
                idx === selectedIndex
                  ? "border-[#c9a227] ring-2 ring-[#c9a227]"
                  : "border-black-deep/15 opacity-75 hover:opacity-100"
              }`}
              aria-label={`View image ${idx + 1}`}
            >
              <img
                src={src}
                alt={`${alt} view ${idx + 1}`}
                className="h-full w-full object-contain"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
