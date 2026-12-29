"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MAX_LINE_QTY, useCartStore } from "@/store/useCartStore";
import { useCartPanel } from "@/store/useCartPanel";
import cartService from "@/services/cart.service";
import { getApiErrorMessage } from "@/lib/apiError";
import { lineKey, type CartItemResponse } from "@/types/api/cart.types";
import { DayloraIcon } from "../DayloraIcons";
import { ProductImage } from "../ProductImage";
import { usd } from "./catalog";
import { lineProblem, productHref } from "./DayloraCart";
import { toCard, type CardModel } from "./storefrontCards";

const PROBLEM_TEXT = {
  unavailable: "No longer available",
  out: "Out of stock",
  over: "Not enough in stock",
} as const;

/**
 * The slide-in cart (homepage redesign): the same server-priced cart as /cart,
 * to check and adjust without leaving the page. A native modal dialog, so
 * focus, Escape and the page behind it are handled by the browser.
 */
export function DayloraCartPanel() {
  const open = useCartPanel((s) => s.open);
  const hide = useCartPanel((s) => s.hide);
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    document.documentElement.classList.toggle("ec-cart-open", open);
    return () => document.documentElement.classList.remove("ec-cart-open");
  }, [open]);
  useEffect(() => hide(), [pathname, hide]);

  return (
    <dialog
      ref={ref}
      className="ec-cart"
      aria-labelledby="ecCartTitle"
      onClose={hide}
      onClick={(e) => {
        if (e.target === e.currentTarget) hide(); // the backdrop; the content covers the panel itself
      }}
    >
      {open && <PanelContent onClose={hide} />}
    </dialog>
  );
}

function PanelContent({ onClose }: { onClose: () => void }) {
  const cart = useCartStore((s) => s.cart);
  const refresh = useCartStore((s) => s.refresh);
  const setQty = useCartStore((s) => s.setQty);
  const remove = useCartStore((s) => s.remove);
  const add = useCartStore((s) => s.add);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recs, setRecs] = useState<CardModel[]>([]);

  useEffect(() => {
    refresh().catch((e) => setError(getApiErrorMessage(e, "We couldn't load your cart. Please try again.")));
  }, [refresh]);

  const inCart = cart?.items.map((i) => i.productId).sort().join(",") ?? "";
  useEffect(() => {
    if (!inCart) return setRecs([]);
    let live = true;
    cartService
      .recommendations(inCart.split(","), 8)
      .then((res) => {
        // Only what one tap can add: products with a single variant.
        const cards = (res.data.data ?? []).map(toCard).filter((c) => c.variantCount === 1 && c.stockState !== "out");
        if (live) setRecs(cards.slice(0, 2));
      })
      .catch(() => live && setRecs([]));
    return () => {
      live = false;
    };
  }, [inCart]);

  /** One cart call at a time: each one re-prices the cart. */
  const run = async (call: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await call();
    } catch (e) {
      setError(getApiErrorMessage(e, "We couldn't update your cart. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const items = cart?.items ?? [];
  const blocked = items.some((i) => lineProblem(i) !== null);
  const discount = cart?.promo?.discount ?? cart?.discountTotal ?? 0;
  const total = (cart?.totalPrice ?? 0) - discount;

  return (
    <div className="ec-cart-in" aria-busy={busy}>
      <div className="ec-cart-head">
        <h2 id="ecCartTitle">Your Cart</h2>
        <button type="button" className="ec-cart-x" aria-label="Close cart" onClick={onClose}>
          <DayloraIcon name="ec-close" />
        </button>
      </div>

      {items.length > 0 && (
        <ShippingMeter
          subtotal={cart?.totalPrice ?? 0}
          threshold={cart?.freeShippingThreshold ?? null}
          promoFree={!!cart?.promo?.freeShipping}
        />
      )}
      {error && (
        <p className="ec-cart-error" role="alert">
          {error}
        </p>
      )}

      <div className="ec-cart-items">
        {cart && items.length === 0 && (
          <div className="ec-cart-empty">
            {/* eslint-disable-next-line @next/next/no-img-element -- static asset */}
            <img src="/home/logo.webp" alt="" width={260} height={147} />
            Your cart is empty.
          </div>
        )}
        {!cart && !error && <p className="ec-cart-empty">Loading your cart…</p>}
        {items.map((item) => (
          <Line
            key={lineKey(item)}
            item={item}
            busy={busy}
            onQty={(q) =>
              run(() => (q > 0 ? setQty(item.productId, q, item.designId) : remove(item.productId, item.designId)))
            }
          />
        ))}
        {recs.length > 0 && (
          <div className="ec-cart-more">
            <h3>Goes well with your cart</h3>
            {recs.map((p) => (
              <div key={p.id}>
                <span className="ec-cart-img">
                  <ProductImage src={p.image} icon={p.icon} sizes="64px" />
                </span>
                <Link href={p.href}>
                  {p.name}
                  <b>{usd(p.price)}</b>
                </Link>
                <button type="button" disabled={busy} aria-label={`Add ${p.name} to cart`} onClick={() => run(() => add(p.skuId, 1))}>
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {discount > 0 && cart?.promo && (
        <div className="ec-cart-offer">
          <span>{cart.promo.code}</span>
          <b>−{usd(discount)}</b>
        </div>
      )}
      <div className="ec-cart-total">
        <span>Total</span>
        <span>{usd(total)}</span>
      </div>
      {items.length > 0 && <p className="ec-cart-note">Shipping and tax are calculated at checkout.</p>}
      {items.length > 0 && (
        // Lines that can't be bought are sorted out on the cart page first (FR-ST-13).
        <Link href={blocked ? "/cart" : "/checkout"} className="ec-btn ec-cart-go" onClick={onClose}>
          {blocked ? "Review your cart" : "Go to checkout"} <DayloraIcon name="ec-arrow" />
        </Link>
      )}
      <div className="ec-cart-links">
        <button type="button" onClick={onClose}>
          Continue shopping
        </button>
        {items.length > 0 && (
          <Link href="/cart" onClick={onClose}>
            View full cart
          </Link>
        )}
      </div>
    </div>
  );
}

/** Progress to free standard shipping; like the server, it counts the subtotal before any promo discount. */
function ShippingMeter({ subtotal, threshold, promoFree }: { subtotal: number; threshold: number | null; promoFree: boolean }) {
  if (threshold == null && !promoFree) return null;
  const goal = Number(threshold ?? 0);
  const left = promoFree ? 0 : Math.max(0, goal - subtotal);
  return (
    <div className="ec-cart-ship">
      {left > 0 ? `Add ${usd(left)} more for free shipping` : "You’ve unlocked free shipping!"}
      <div aria-hidden="true">
        <i style={{ width: `${left > 0 ? (subtotal / goal) * 100 : 100}%` }} />
      </div>
    </div>
  );
}

function Line({ item, busy, onQty }: { item: CartItemResponse; busy: boolean; onQty: (q: number) => void }) {
  const problem = lineProblem(item);
  const variant = item.variantName || [item.color, item.size].filter(Boolean).join(" · ");
  return (
    <div className="ec-cart-line">
      <span className="ec-cart-img">
        <ProductImage src={item.primaryImageUrl} icon="box" sizes="80px" />
      </span>
      <div>
        <Link href={productHref(item)}>{item.productName}</Link>
        {variant && <small>{variant}</small>}
        {usd(item.unitPrice)}
        {problem && <small className="ec-cart-problem">{PROBLEM_TEXT[problem]}</small>}
      </div>
      <div className="ec-cart-qty">
        <button
          type="button"
          disabled={busy}
          aria-label={item.quantity > 1 ? `Remove one ${item.productName}` : `Remove ${item.productName} from cart`}
          onClick={() => onQty(item.quantity - 1)}
        >
          −
        </button>
        <span aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
        <button
          type="button"
          disabled={busy || item.quantity >= Math.min(MAX_LINE_QTY, item.stockQuantity)}
          aria-label={`Add one ${item.productName}`}
          onClick={() => onQty(item.quantity + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
