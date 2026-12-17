"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Ticket,
  CheckCircle,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  Check,
  CreditCard,
  Lock,
  Sparkles,
  Truck,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useContactInfo } from "@/context/ContactInfoContext";
import { calculateDeliveryDates, type DeliverySettings } from "@/lib/deliverySettings";

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if ((window as any).Razorpay) return resolve(true);

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CartDrawer() {
  const {
    items,
    totalItems,
    subtotal,
    finalTotal,
    discountAmount,
    appliedCoupon,
    couponError,
    couponSuccess,
    isCartOpen,
    closeCart,
    isCheckoutOpen,
    closeCheckout,
    removeItem,
    updateQuantity,
    applyCoupon,
    removeCoupon,
    clearCart,
  } = useCart();

  const { contactInfo } = useContactInfo();
  const whatsappNumber = contactInfo?.whatsapp_number || "9047044916";

  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"razorpay" | "cod">("razorpay");
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    items: typeof items;
    subtotal: number;
    discountAmount: number;
    finalTotal: number;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: "razorpay" | "cod";
    deliveryEstimate?: string;
  } | null>(null);

  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings | null>(null);

  useEffect(() => {
    if (isCheckoutOpen) {
      setPaymentMethod("razorpay");
      setShowCheckoutModal(true);
    }
  }, [isCheckoutOpen]);

  useEffect(() => {
    fetch("/api/delivery-settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) setDeliverySettings(data.settings);
      })
      .catch(() => {});
  }, []);

  const overallDeliveryEstimate = useMemo(() => {
    const minD = deliverySettings?.min_delivery_days ?? 20;
    const maxD = deliverySettings?.max_delivery_days ?? 25;
    const calcType = deliverySettings?.calculation_type || "calendar_days";
    const nonDays = deliverySettings?.non_delivery_days || [0];
    return calculateDeliveryDates(minD, maxD, calcType, nonDays);
  }, [deliverySettings]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCodeInput.trim()) return;
    setApplyingCoupon(true);
    await applyCoupon(couponCodeInput);
    setApplyingCoupon(false);
  };

  const handleWhatsAppCheckout = async () => {
    // Format message
    const rawDigits = whatsappNumber.replace(/\D/g, "");
    const cleanPhone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://framesofdivine.vercel.app";

    const itemsList = items
      .map((i, idx) => {
        const slug = i.slug || i.id;
        const link = slug ? `\n   Product Link: ${baseUrl}/products/${slug}` : "";
        const modelStr = i.frameModel ? `\n   Frame Model: ${i.frameModel}` : "";
        const customDetails = i.customizations && Object.keys(i.customizations).length > 0
          ? "\n   " + Object.entries(i.customizations).map(([k, v]) => `${k}: ${v}`).join("\n   ")
          : "";
        const readyStr = i.is_ready_stock ? `\n   Availability: Ready Stock Available` : "";
        return `${idx + 1}. *${i.name}*\n   Size: ${i.size || "Standard"}\n   Material/Framing: ${i.frame || "22KT Gold Tanjore Painting"}${modelStr}${customDetails}${readyStr}\n   Qty: ${i.quantity} × ₹${Number(i.price).toLocaleString("en-IN")}${link}`;
      })
      .join("\n\n");

    let message = `*NEW ORDER REQUEST — FRAMES OF DIVINE*\n\n`;
    message += `Hello! I would like to order the following devotional paintings:\n\n`;
    message += `${itemsList}\n\n`;
    message += `──────────────────\n`;
    message += `*Subtotal:* ₹${subtotal.toLocaleString("en-IN")}\n`;
    if (appliedCoupon) {
      message += `*Coupon Applied:* ${appliedCoupon.code} (-₹${discountAmount.toLocaleString("en-IN")})\n`;
    }
    message += `*Final Amount:* ₹${finalTotal.toLocaleString("en-IN")}\n`;
    message += `──────────────────\n\n`;

    if (customerName || customerPhone || customerAddress) {
      message += `*Delivery Details:*\n`;
      if (customerName) message += `• Customer: ${customerName}\n`;
      if (customerPhone) message += `• Phone: ${customerPhone}\n`;
      if (customerAddress) message += `• Address: ${customerAddress}\n`;
      message += `• Estimated Delivery: ${overallDeliveryEstimate.displayText}\n\n`;
    } else {
      message += `*Estimated Delivery:* ${overallDeliveryEstimate.displayText}\n\n`;
    }

    message += `Please confirm availability, framing finish, and dispatch timeline. Thank you!`;

    // Record order in background
    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName || "WhatsApp Customer",
          customer_phone: customerPhone || null,
          shipping_address: customerAddress || "WhatsApp Order",
          items,
          subtotal,
          discount_amount: discountAmount,
          final_amount: finalTotal,
          coupon_code: appliedCoupon?.code,
          coupon_id: appliedCoupon?.id,
          payment_method: "whatsapp",
        }),
      });
    } catch (err) {
      console.warn("Could not record order:", err);
    }

    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, "_blank");
  };

  const handleRazorpayCheckout = async () => {
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      alert("Please fill in your name, mobile number, and delivery address.");
      return;
    }

    setOrderSubmitting(true);
    try {
      // 1. Ensure Razorpay Checkout SDK is loaded
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        alert("Unable to load Razorpay payment gateway. Please check your network connection.");
        setOrderSubmitting(false);
        return;
      }

      // 2. Request backend to calculate authoritative total & create Razorpay order
      const createRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim() || undefined,
          shipping_address: customerAddress.trim(),
          coupon_code: appliedCoupon?.code,
        }),
      });

      const orderData = await createRes.json();
      if (!createRes.ok || !orderData.success) {
        alert(orderData.error || "Could not initialize payment with server.");
        setOrderSubmitting(false);
        return;
      }

      // 3. Open Razorpay Standard Checkout modal
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Frames of Divine",
        description: "Devotional Tanjore Paintings & Sacred Frames",
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: customerName.trim(),
          contact: customerPhone.trim(),
          email: customerEmail.trim() || undefined,
        },
        notes: {
          internal_order_id: orderData.orderId,
        },
        theme: {
          color: "#c9a227",
        },
        modal: {
          ondismiss: () => {
            setOrderSubmitting(false);
          },
        },
        handler: async function (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) {
          try {
            // 4. Verify signature cryptographically on server
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                internal_order_id: orderData.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyResult = await verifyRes.json();
            if (verifyRes.ok && verifyResult.success) {
              setConfirmedOrder({
                orderId: orderData.orderId,
                items: [...items],
                subtotal,
                discountAmount,
                finalTotal: orderData.amount ? Math.round(Number(orderData.amount) / 100) : finalTotal,
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                customerAddress: customerAddress.trim(),
                paymentMethod: "razorpay",
                deliveryEstimate: orderData.deliveryEstimate?.displayText || overallDeliveryEstimate.displayText,
              });
              setOrderSuccess(orderData.orderId);
              clearCart();
            } else {
              alert(
                verifyResult.error ||
                  "Payment verification pending. Our team will verify and dispatch your order."
              );
            }
          } catch (verErr) {
            console.warn("Payment verification network note:", verErr);
            alert("Payment processed. Your order will be confirmed shortly via our secure webhook.");
          } finally {
            setOrderSubmitting(false);
          }
        },
      };

      const razorpayInstance = new (window as any).Razorpay(options);
      razorpayInstance.on("payment.failed", function (failResponse: any) {
        const errorDetails = failResponse?.error;
        console.warn("Razorpay payment notice:", errorDetails || failResponse);
        const reason =
          errorDetails?.description ||
          errorDetails?.reason ||
          "Payment could not be completed or was cancelled.";
        alert(`Payment notice: ${reason}`);
        setOrderSubmitting(false);
      });
      razorpayInstance.open();
    } catch (err: any) {
      alert(err?.message || "Failed to initiate payment. Please try again.");
      setOrderSubmitting(false);
    }
  };

  const handleDirectOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      alert("Please fill in your name, phone, and delivery address.");
      return;
    }

    setOrderSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          shipping_address: customerAddress.trim(),
          items,
          subtotal,
          discount_amount: discountAmount,
          final_amount: finalTotal,
          coupon_code: appliedCoupon?.code,
          coupon_id: appliedCoupon?.id,
          payment_method: "cash_on_delivery",
        }),
      });

      const json = await res.json();
      if (res.ok) {
        setConfirmedOrder({
          orderId: json.order_id || "GOD-ORDER",
          items: [...items],
          subtotal,
          discountAmount,
          finalTotal,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerAddress: customerAddress.trim(),
          paymentMethod: "cod",
        });
        setOrderSuccess(json.order_id || "GOD-ORDER");
        clearCart();
      } else {
        alert(json.error || "Failed to place order");
      }
    } catch (err) {
      alert("Failed to connect to server. Please try again.");
    } finally {
      setOrderSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div key="cart-drawer-overlay" className="fixed inset-0 z-[120] flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          {/* Drawer Body */}
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#070707] text-white border-l border-black-deep/10 shadow-2xl"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-black-deep/10 px-6 py-5">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#c9a227]" />
                <h2 className="font-serif text-lg uppercase tracking-wider text-white">
                  Sacred Cart
                </h2>
                <span className="rounded-full bg-[#c9a227]/20 border border-[#c9a227]/40 px-2 py-0.5 text-[10px] font-bold text-[#c9a227]">
                  {totalItems}
                </span>
              </div>
              <button
                onClick={closeCart}
                aria-label="Close cart"
                className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content Area */}
            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 border border-black-deep/10 text-zinc-600">
                  <ShoppingBag className="h-8 w-8 text-[#c9a227]/40" />
                </div>
                <h3 className="font-serif text-xl uppercase tracking-wider text-white">
                  Your Cart Is Empty
                </h3>
                <p className="mt-2 text-xs leading-5 text-zinc-400 max-w-xs">
                  Discover curated Hindu deities, sacred temples, and devotional Tanjore paintings.
                </p>
                <button
                  onClick={closeCart}
                  className="mt-6 inline-flex items-center gap-2 border border-[#c9a227] bg-[#c9a227] px-6 py-3 text-xs font-bold uppercase tracking-widest text-black hover:brightness-110 transition-all"
                >
                  Explore Collection
                </button>
              </div>
            ) : (
              <>
                {/* Scrollable Item List */}
                <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-white/5">
                  {items.map((item, idx) => {
                    const uniqueKey =
                      item.cartItemId ||
                      `${item.id || item.slug || "cart-item"}-${item.size || "std"}-${item.frame || "frame"}-${idx}`;
                    return (
                      <div key={uniqueKey} className="py-4 flex gap-4 items-start">
                      {/* Image Thumbnail */}
                      <div className="relative h-20 w-16 flex-shrink-0 overflow-hidden border border-black-deep/10 bg-black">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#c9a227]">
                            <Sparkles className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeCart}
                          className="font-serif text-sm font-semibold text-white hover:text-[#c9a227] line-clamp-1 transition-colors"
                        >
                          {item.name}
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-zinc-400">
                          {item.size && <span>{item.size}</span>}
                          {item.frame && <span>· {item.frame}</span>}
                          {item.frameModel && <span>· Model: {item.frameModel}</span>}
                          {item.customizations &&
                            Object.entries(item.customizations).map(([k, v]) => (
                              <span key={k}>· {k}: {v}</span>
                            ))}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-[10px]">
                          {item.is_ready_stock && (
                            <span className="bg-[#c9a227]/20 border border-[#c9a227]/40 text-[#c9a227] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider text-[9px]">
                              Ready Stock
                            </span>
                          )}
                          <span className="text-zinc-400 flex items-center gap-1">
                            <Truck className="h-3 w-3 text-[#c9a227]" />
                            {item.estimated_delivery_text || overallDeliveryEstimate.displayText}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="font-semibold text-sm text-[#c9a227]">
                            ₹{item.price.toLocaleString("en-IN")}
                          </span>
                          {item.originalPrice && (
                            <span className="text-[11px] text-zinc-500 line-through">
                              ₹{item.originalPrice.toLocaleString("en-IN")}
                            </span>
                          )}

                          {/* Quantity Controls */}
                          <div className="flex items-center border border-black-deep/10 rounded-lg overflow-hidden bg-black">
                            <button
                              onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="px-2 py-1 text-zinc-400 hover:text-white transition-colors"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2 text-xs font-semibold">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="px-2 py-1 text-zinc-400 hover:text-white transition-colors"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => removeItem(item.cartItemId)}
                        aria-label="Remove item"
                        className="text-zinc-500 hover:text-red-400 p-1 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

                {/* Footer Section: Coupon & Totals */}
                <div className="border-t border-black-deep/10 bg-[#040404] p-6 space-y-4">
                  {/* Coupon Application Box */}
                  <div className="space-y-2">
                    {appliedCoupon ? (
                      <div className="flex items-center justify-between rounded-xl bg-green-500/10 border border-green-500/30 px-3.5 py-2.5 text-xs text-green-400">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 shrink-0" />
                          <div>
                            <span className="font-mono font-bold tracking-wider uppercase">
                              {appliedCoupon.code}
                            </span>
                            <span className="text-[11px] text-green-300 ml-1.5">
                              (-₹{discountAmount.toLocaleString("en-IN")})
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={removeCoupon}
                          className="text-[10px] uppercase font-bold text-red-400 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleApplyCoupon} className="flex gap-2">
                        <div className="relative flex-1">
                          <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                          <input
                            type="text"
                            placeholder="Enter coupon code..."
                            value={couponCodeInput}
                            onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                            className="w-full rounded-xl bg-black border border-black-deep/10 pl-9 pr-3 py-2 text-xs uppercase text-white placeholder-zinc-500 focus:border-[#c9a227] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={applyingCoupon || !couponCodeInput.trim()}
                          className="rounded-xl border border-[#c9a227]/40 bg-[#c9a227]/15 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#c9a227] hover:bg-[#c9a227] hover:text-black disabled:opacity-40 transition-all"
                        >
                          {applyingCoupon ? "Applying..." : "Apply"}
                        </button>
                      </form>
                    )}

                    {couponError && (
                      <p className="text-[11px] text-red-400 flex items-center gap-1.5">
                        <AlertCircle className="h-3 w-3 shrink-0" /> {couponError}
                      </p>
                    )}
                    {couponSuccess && !appliedCoupon && (
                      <p className="text-[11px] text-green-400 flex items-center gap-1.5">
                        <CheckCircle className="h-3 w-3 shrink-0" /> {couponSuccess}
                      </p>
                    )}
                  </div>

                  {/* Calculations */}
                  <div className="space-y-1.5 text-xs text-zinc-400 pt-2 border-t border-white/5">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-semibold text-white">
                        ₹{subtotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-green-400 font-semibold">
                        <span>Discount ({appliedCoupon?.code})</span>
                        <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[11px]">
                      <span className="text-zinc-300">Packaging & Delivery</span>
                      <span className="text-zinc-300 font-medium">Free Insured Packaging</span>
                    </div>
                    <div className="flex justify-between border-t border-black-deep/10 pt-2 text-base font-serif font-bold text-white">
                      <span>Final Total</span>
                      <span className="text-[#c9a227]">
                        ₹{finalTotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2 pt-2">
                    <button
                      onClick={() => {
                        setPaymentMethod("razorpay");
                        setShowCheckoutModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-[#c9a227] bg-[#c9a227] px-4 py-3.5 text-xs font-black uppercase tracking-widest text-black hover:brightness-110 transition-all shadow-lg shadow-[#c9a227]/20"
                    >
                      <Lock className="h-4 w-4" />
                      Pay Securely with Razorpay
                    </button>
                    <button
                      onClick={handleWhatsAppCheckout}
                      className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-white/10 hover:border-white/30 transition-all"
                    >
                      <MessageSquare className="h-4 w-4 text-[#25D366]" />
                      Order via WhatsApp
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}

      {/* Direct Checkout Modal */}
      {showCheckoutModal && (
        <div key="checkout-modal-overlay" className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-lg rounded-3xl bg-[#0a0a0a] border border-[#c9a227]/30 p-6 sm:p-8 space-y-6 text-white shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            {orderSuccess ? (
              <div className="text-center py-6 space-y-4">
                <div className="h-16 w-16 mx-auto rounded-2xl bg-green-500/10 border border-green-500/30 flex items-center justify-center text-green-400">
                  <Check className="h-8 w-8" />
                </div>
                <h3 className="font-serif text-2xl uppercase tracking-wider text-white">
                  Order Placed Successfully!
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
                  Thank you for ordering with Frames of Divine. Your order reference is:
                </p>
                <div className="font-mono text-sm font-bold text-[#c9a227] bg-[#c9a227]/10 py-2 px-4 rounded-xl inline-block border border-[#c9a227]/30">
                  {orderSuccess}
                </div>
                <p className="text-xs text-zinc-300">
                  Our team will contact you via WhatsApp to confirm framing details and dispatch timing.
                </p>
                {confirmedOrder && (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-left text-xs space-y-2 max-h-48 overflow-y-auto">
                    <div className="flex justify-between items-center text-[#c9a227] font-bold border-b border-white/10 pb-2">
                      <span>Total Paid: ₹{confirmedOrder.finalTotal.toLocaleString("en-IN")}</span>
                      <span className="uppercase text-[10px] tracking-wider text-green-400">● {confirmedOrder.paymentMethod === "razorpay" ? "Captured" : "COD"}</span>
                    </div>
                    {confirmedOrder.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-zinc-300 pt-1">
                        <div>
                          <p className="font-semibold text-white">{it.name}</p>
                          <p className="text-[10px] text-zinc-400">
                            {it.size || "Standard"} • {it.frame || "Traditional Finish"}
                            {it.frameModel ? ` • Model: ${it.frameModel}` : ""}
                          </p>
                        </div>
                        <p className="font-mono">₹{(Number(it.price) * it.quantity).toLocaleString("en-IN")}</p>
                      </div>
                    ))}
                  </div>
                )}
                {/* Delivery Snapshot in Confirmation */}
                <div className="bg-[#c9a227]/10 border border-[#c9a227]/40 rounded-2xl p-4 text-left space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#c9a227]">
                    <Truck className="h-4 w-4" />
                    <span>Locked Estimated Delivery Window</span>
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {confirmedOrder?.deliveryEstimate || overallDeliveryEstimate.displayText}
                  </p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    This dynamic date range is recorded permanently with your order and will not be altered by future store updates.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  {(() => {
                    const rawDigits = whatsappNumber.replace(/\D/g, "");
                    const targetPhone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
                    const order = confirmedOrder || {
                      orderId: orderSuccess,
                      items,
                      subtotal,
                      discountAmount,
                      finalTotal,
                      customerName: customerName.trim(),
                      customerPhone: customerPhone.trim(),
                      customerAddress: customerAddress.trim(),
                      paymentMethod,
                    };
                    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://framesofdivine.vercel.app";

                    const itemsText = (order.items && order.items.length > 0)
                      ? order.items
                          .map((i, idx) => {
                            const slug = i.slug || i.id;
                            const link = slug ? `\n   Product Link: ${baseUrl}/products/${slug}` : "";
                            const modelStr = i.frameModel ? `\n   Frame Model: ${i.frameModel}` : "";
                            return `${idx + 1}. *${i.name}*\n   Size: ${i.size || "Standard"}\n   Finish/Material: ${i.frame || "22KT Gold Tanjore Painting"}${modelStr}\n   Qty: ${i.quantity} × ₹${Number(i.price).toLocaleString("en-IN")}${link}`;
                          })
                          .join("\n\n")
                      : "Devotional Artwork Order";

                    const msg =
                      `*PAID ORDER NOTIFICATION — FRAMES OF DIVINE*\n\n` +
                      `*Order ID:* ${order.orderId}\n` +
                      `*Payment Status:* ${order.paymentMethod === "razorpay" ? "Captured via Razorpay (Paid Online)" : "Cash on Delivery"}\n\n` +
                      `*Customer Details:*\n` +
                      `• Name: ${order.customerName || "Devotee Customer"}\n` +
                      `• Phone: ${order.customerPhone || "N/A"}\n` +
                      `• Address: ${order.customerAddress || "N/A"}\n\n` +
                      `*Product Details:*\n` +
                      `${itemsText}\n\n` +
                      `──────────────────────\n` +
                      `*Total Paid:* *₹${order.finalTotal.toLocaleString("en-IN")}*\n` +
                      `──────────────────────\n\n` +
                      `Hello, I have completed the online payment for my order. Please confirm dispatch timeline. Thank you!`;

                    return (
                      <a
                        href={`https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 bg-[#25D366] text-white font-bold uppercase tracking-wider text-xs px-6 py-3.5 rounded-xl hover:brightness-110 transition-all shadow-md"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>Send Order Copy to Admin WhatsApp</span>
                      </a>
                    );
                  })()}
                  <button
                    onClick={() => {
                      setShowCheckoutModal(false);
                      closeCheckout();
                      setOrderSuccess(null);
                      setConfirmedOrder(null);
                      closeCart();
                    }}
                    className="w-full bg-[#c9a227] text-black font-black uppercase tracking-widest text-xs px-6 py-3 rounded-xl hover:brightness-110 transition-all"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#c9a227]/15 border border-[#c9a227]/30 flex items-center justify-center text-[#c9a227]">
                      🕉️
                    </div>
                    <div>
                      <h3 className="font-serif text-lg uppercase tracking-wider text-white">
                        Delivery & Checkout
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {totalItems} items · Total: ₹{finalTotal.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowCheckoutModal(false);
                      closeCheckout();
                    }}
                    className="p-2 text-zinc-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRazorpayCheckout();
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Rohith Lakshman"
                      className="w-full bg-black border border-black-deep/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#c9a227] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">
                        WhatsApp / Mobile Phone *
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full bg-black border border-black-deep/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#c9a227] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="For digital payment receipt"
                        className="w-full bg-black border border-black-deep/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#c9a227] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">
                      Delivery Address & Pincode *
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="House / Flat No, Street, Landmark, City, State, Pincode"
                      className="w-full bg-black border border-black-deep/10 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#c9a227] focus:outline-none resize-none"
                    />
                  </div>

                  {/* Payment Method Selector */}
                  <div className="space-y-2 pt-1">
                    <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">
                      Payment Method *
                    </label>
                    <div className="p-3.5 rounded-xl border border-[#c9a227] bg-[#c9a227]/10 text-white flex flex-col justify-between transition-all">
                      <div className="flex items-center justify-between w-full mb-1">
                        <span className="text-xs font-bold flex items-center gap-1.5 text-white">
                          <CreditCard className="h-3.5 w-3.5 text-[#c9a227]" />
                          Razorpay Secure Checkout
                        </span>
                        <span className="h-2 w-2 rounded-full bg-[#c9a227]" />
                      </div>
                      <span className="text-[11px] text-zinc-300 font-medium">
                        UPI , Credit card , Debit Card and Netbanking
                      </span>
                    </div>
                  </div>

                  {/* Estimated Delivery Window Preview */}
                  <div className="rounded-xl border border-[#c9a227]/30 bg-[#c9a227]/10 p-3.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <Truck className="h-4 w-4 text-[#c9a227] shrink-0" />
                      <div>
                        <p className="font-bold uppercase tracking-wider text-white">Estimated Delivery Window</p>
                        <p className="text-[11px] text-zinc-300 font-medium">{overallDeliveryEstimate.displayText}</p>
                      </div>
                    </div>
                    <span className="text-[10px] text-[#c9a227] font-bold uppercase tracking-wider bg-black/40 px-2 py-1 rounded shrink-0">
                      Pan-India
                    </span>
                  </div>

                  {/* Summary */}
                  <div className="rounded-2xl bg-white/[0.02] border border-white/5 p-4 space-y-1.5 text-xs text-zinc-400">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="text-white">₹{subtotal.toLocaleString("en-IN")}</span>
                    </div>
                    {appliedCoupon && (
                      <div className="flex justify-between text-green-400">
                        <span>Coupon ({appliedCoupon.code}):</span>
                        <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-sm text-white pt-1 border-t border-white/5">
                      <span>Total Payable:</span>
                      <span className="text-[#c9a227]">₹{finalTotal.toLocaleString("en-IN")}</span>
                    </div>
                    <p className="text-[11px] text-zinc-300 pt-1 flex items-center gap-1 font-medium">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#c9a227]" />
                      256-Bit SSL Secured by Razorpay. 100% Buyer Protection.
                    </p>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={orderSubmitting}
                      className="flex-1 bg-[#c9a227] text-black font-black uppercase tracking-widest text-xs py-3.5 rounded-xl hover:brightness-110 disabled:opacity-50 transition-all shadow-md shadow-[#c9a227]/20 flex items-center justify-center gap-2"
                    >
                      {orderSubmitting ? (
                        "Processing..."
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          Pay ₹{finalTotal.toLocaleString("en-IN")} with Razorpay
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCheckoutModal(false)}
                      className="px-5 py-3.5 border border-black-deep/10 rounded-xl text-zinc-400 hover:text-white text-xs font-bold uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
