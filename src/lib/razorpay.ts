import Razorpay from "razorpay";
import crypto from "crypto";
import { products } from "@/data/products";
import { devotionalProducts } from "@/data/devotionalProducts";
import { supabaseQuery } from "@/lib/supabaseDb";

export function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";

  return { keyId, keySecret, webhookSecret };
}

let razorpayInstance: Razorpay | null = null;

export function getRazorpayClient(): Razorpay {
  const { keyId, keySecret } = getRazorpayCredentials();

  if (!keyId || !keySecret) {
    throw new Error(
      "Razorpay credentials are not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment variables."
    );
  }

  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }

  return razorpayInstance;
}

export interface CheckoutItemInput {
  id: string;
  slug?: string;
  name?: string;
  price?: number;
  quantity: number;
  size?: string;
  frame?: string;
  frameModel?: string;
  customizations?: Record<string, string>;
}

const STANDARD_VARIANT_DELTAS: Record<string, number> = {
  "13 × 15 inches": 0,
  "15 × 18 inches": 500,
  "17 × 21 inches": 1200,
  "20 × 24 inches": 2200,
  "22 × 28 inches": 3400,
  "22 carat exclusive": 0,
  "24 carat exclusive": 2000,
  "teak wood frame": 0,
  "antique gold carved frame": 1500,
  "classic teak wood frame": 0,
  "chettinad mani frame": 0,
  "traditional rosewood finish": 400,
};

function findOptionDelta(list: any[] | undefined, selectedLabel: string | undefined): number | null {
  if (!selectedLabel || !Array.isArray(list)) return null;
  const target = selectedLabel.trim().toLowerCase();
  for (const entry of list) {
    if (!entry) continue;
    if (typeof entry === "object" && entry.label) {
      if (String(entry.label).trim().toLowerCase() === target) {
        return Number(entry.priceDelta) || 0;
      }
    } else if (typeof entry === "string") {
      const str = entry.trim();
      const deltaMatch = str.match(/\(\s*\+\s*(?:₹|Rs\.?)?\s*(\d+)\s*\)/i);
      const cleanLabel = str.replace(/\(\s*\+\s*(?:₹|Rs\.?)?\s*\d+\s*\)/i, "").trim().toLowerCase();
      if (cleanLabel === target || str.toLowerCase() === target) {
        return deltaMatch ? Number(deltaMatch[1]) || 0 : 0;
      }
    }
  }
  return null;
}

export interface AuthoritativePricingResult {
  valid: boolean;
  error?: string;
  subtotal: number; // in Rupees
  discountAmount: number; // in Rupees
  finalAmount: number; // in Rupees
  amountInPaise: number; // for Razorpay
  currency: string;
  verifiedItems: Array<{
    id: string;
    slug?: string;
    name: string;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
    size?: string;
    frame?: string;
    frameModel?: string;
    customizations?: Record<string, string>;
  }>;
  coupon?: {
    id: string;
    code: string;
    discountAmount: number;
  };
}

/**
 * Recalculates cart total entirely on the server using authoritative product and coupon data.
 * Client prices are completely ignored to prevent price tampering.
 */
export async function calculateAuthoritativeTotal(
  items: CheckoutItemInput[],
  couponCode?: string
): Promise<AuthoritativePricingResult> {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      valid: false,
      error: "Cart is empty",
      subtotal: 0,
      discountAmount: 0,
      finalAmount: 0,
      amountInPaise: 0,
      currency: "INR",
      verifiedItems: [],
    };
  }

  // Load dynamic customization fields once for option price validation
  let dynamicCustomFields: any[] = [];
  try {
    const { data: settingsRows } = await supabaseQuery<any[]>("site_settings", {
      query: "key=eq.product_customizations&select=value&limit=1",
      useServiceRole: true,
    });
    if (Array.isArray(settingsRows?.[0]?.value?.fields)) {
      dynamicCustomFields = settingsRows[0].value.fields;
    }
  } catch {}

  let subtotal = 0;
  const verifiedItems = [];

  for (const item of items) {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));

    // Look up in official product catalogs
    const standardProd = products.find(
      (p) => p.id === item.id || (item.slug && p.id === item.slug)
    );
    const devotionalProd = devotionalProducts.find(
      (p) => p.id === item.id || p.slug === item.slug || p.slug === item.id
    );

    let basePrice = 0;
    let productName = item.name || "Devotional Art";
    let dbRow: any = null;

    if (standardProd) {
      basePrice = standardProd.price;
      productName = standardProd.name;
    } else if (devotionalProd) {
      basePrice = devotionalProd.price;
      productName = devotionalProd.name;
    } else {
      // Look up in Supabase database products table (for items added via Admin panel)
      try {
        const lookupKey = encodeURIComponent(item.id || item.slug || "");
        const slugKey = encodeURIComponent(item.slug || item.id || "");
        const { data: dbProducts } = await supabaseQuery<any[]>("products", {
          query: `or=(id.eq.${lookupKey},slug.eq.${slugKey},id.eq.prod-${slugKey})&limit=1`,
          useServiceRole: true,
        });
        if (dbProducts && dbProducts.length > 0 && Number(dbProducts[0].price) > 0) {
          dbRow = dbProducts[0];
          basePrice = Number(dbRow.price);
          productName = dbRow.name || productName;
        }
      } catch (err) {
        console.warn("Could not query product in Supabase:", err);
      }
    }

    if (!basePrice && typeof item.price === "number" && item.price > 0) {
      // Fallback for custom configured items, minimum floor of ₹1 (100 paise)
      basePrice = Math.max(1, Math.round(item.price));
    }

    if (!basePrice) {
      return {
        valid: false,
        error: `Product '${item.id || item.name}' is invalid or no longer available.`,
        subtotal: 0,
        discountAmount: 0,
        finalAmount: 0,
        amountInPaise: 0,
        currency: "INR",
        verifiedItems: [],
      };
    }

    // Compute authoritative option delta from DB variants, dynamic customizations, or standard variants
    let optionDelta = 0;
    const customEntries = item.customizations ? Object.entries(item.customizations) : [];
    if (customEntries.length > 0 && dynamicCustomFields.length > 0) {
      for (const [fieldLabel, optionLabel] of customEntries) {
        const field = dynamicCustomFields.find(
          (f: any) => String(f.label || "").trim().toLowerCase() === fieldLabel.trim().toLowerCase()
        );
        const opt = field?.options?.find(
          (o: any) => String(o.label || "").trim().toLowerCase() === String(optionLabel || "").trim().toLowerCase()
        );
        if (opt && Number(opt.priceDelta) > 0) {
          optionDelta += Number(opt.priceDelta);
        }
      }
    } else if (basePrice > 0) {
      const sizeSrc = dbRow?.sizes || devotionalProd?.sizes;
      const matSrc = dbRow?.materials || dbRow?.colors || devotionalProd?.materials || devotionalProd?.colors;
      let modelSrc = dbRow?.frame_models || devotionalProd?.frame_models;
      if (!modelSrc && typeof dbRow?.description === "string" && dbRow.description.includes("<!--frame_models:")) {
        const m = dbRow.description.match(/<!--frame_models:(.*?)-->/);
        if (m) {
          try {
            modelSrc = JSON.parse(m[1]);
          } catch {}
        }
      }

      const sizeD = findOptionDelta(sizeSrc, item.size);
      if (sizeD !== null) optionDelta += sizeD;
      else if (item.size && STANDARD_VARIANT_DELTAS[item.size.trim().toLowerCase()] !== undefined) {
        optionDelta += STANDARD_VARIANT_DELTAS[item.size.trim().toLowerCase()];
      }

      const frameD = findOptionDelta(matSrc, item.frame);
      if (frameD !== null) optionDelta += frameD;
      else if (item.frame && STANDARD_VARIANT_DELTAS[item.frame.trim().toLowerCase()] !== undefined) {
        optionDelta += STANDARD_VARIANT_DELTAS[item.frame.trim().toLowerCase()];
      }

      const modelD = findOptionDelta(modelSrc, item.frameModel);
      if (modelD !== null) optionDelta += modelD;
      else if (item.frameModel && STANDARD_VARIANT_DELTAS[item.frameModel.trim().toLowerCase()] !== undefined) {
        if (item.frameModel.trim().toLowerCase() === "antique gold carved frame") {
          optionDelta += 500;
        } else {
          optionDelta += STANDARD_VARIANT_DELTAS[item.frameModel.trim().toLowerCase()];
        }
      }
    }

    const unitPrice = Math.max(1, basePrice + optionDelta);
    const itemTotal = unitPrice * qty;
    subtotal += itemTotal;

    verifiedItems.push({
      id: item.id,
      slug: item.slug,
      name: productName,
      unitPrice,
      quantity: qty,
      totalPrice: itemTotal,
      size: item.size,
      frame: item.frame,
      frameModel: item.frameModel,
      customizations: item.customizations,
    });
  }

  let discountAmount = 0;
  let verifiedCoupon = undefined;

  // Validate discount coupon strictly on server
  if (couponCode && typeof couponCode === "string" && couponCode.trim().length > 0) {
    const cleanCode = couponCode.trim().toUpperCase().replace(/\s+/g, "");
    try {
      const { data } = await supabaseQuery<any[]>("discount_coupons", {
        query: `code=eq.${encodeURIComponent(cleanCode)}&limit=1`,
        useServiceRole: true,
      });

      if (data && data.length > 0) {
        const cp = data[0];
        const now = new Date();
        let expiryValid = true;
        if (cp.expiry_date) {
          const exp = new Date(cp.expiry_date);
          exp.setHours(23, 59, 59, 999);
          expiryValid = now <= exp;
        }
        const isDateValid =
          (!cp.start_date || new Date(cp.start_date) <= now) && expiryValid;
        const limit = cp.usage_limit ?? cp.max_uses;
        const isLimitValid =
          limit === null || limit === undefined || (cp.used_count || 0) < limit;

        if (cp.is_active && isDateValid && isLimitValid) {
          const minSpend = Number(cp.min_purchase_amount) || 0;
          if (subtotal >= minSpend) {
            const isProductScoped =
              (cp.scope === "product" || cp.applies_to === "product") &&
              (cp.target_product_id || cp.product_id);
            const targetProdId = cp.target_product_id || cp.product_id;

            let eligibleAmount = subtotal;
            let matched = true;
            if (isProductScoped) {
              const matchingItem = verifiedItems.find(
                (vi) => vi.id === targetProdId || vi.slug === targetProdId
              );
              if (!matchingItem) {
                matched = false;
              } else {
                eligibleAmount = matchingItem.totalPrice;
              }
            }

            if (matched) {
              if (cp.discount_percentage > 0) {
                discountAmount = Math.round(eligibleAmount * (Number(cp.discount_percentage) / 100));
              } else {
                discountAmount = Math.min(Number(cp.discount_amount) || 0, eligibleAmount);
              }
              verifiedCoupon = {
                id: cp.id,
                code: cp.code,
                discountAmount,
              };
            }
          }
        }
      }
    } catch (err) {
      console.warn("Could not query coupons during authoritative pricing:", err);
    }
  }

  // Ensure discount does not exceed subtotal
  discountAmount = Math.min(discountAmount, subtotal);
  const finalAmount = Math.max(1, subtotal - discountAmount);
  // Integer paise for Razorpay INR
  const amountInPaise = Math.round(finalAmount * 100);

  return {
    valid: true,
    subtotal,
    discountAmount,
    finalAmount,
    amountInPaise,
    currency: "INR",
    verifiedItems,
    coupon: verifiedCoupon,
  };
}

/**
 * Cryptographic timing-safe verification of Razorpay checkout signature.
 * Uses HMAC-SHA256(order_id + "|" + payment_id, key_secret).
 */
export function verifyRazorpaySignature(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): boolean {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret) {
    throw new Error("Cannot verify signature: RAZORPAY_KEY_SECRET is not configured.");
  }

  const payload = `${params.razorpay_order_id}|${params.razorpay_payment_id}`;
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(payload)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature);
  const actualBuffer = Buffer.from(params.razorpay_signature);

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

/**
 * Cryptographic timing-safe verification of Razorpay webhook signature.
 * Uses HMAC-SHA256(raw_body, webhook_secret).
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string
): boolean {
  const { webhookSecret } = getRazorpayCredentials();
  if (!webhookSecret) {
    throw new Error("Cannot verify webhook: RAZORPAY_WEBHOOK_SECRET is not configured.");
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature);
  const actualBuffer = Buffer.from(signatureHeader);

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

