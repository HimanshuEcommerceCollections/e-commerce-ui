"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useCartStore } from "@/store/useCartStore";
import { useCartPanel } from "@/store/useCartPanel";
import { getApiErrorMessage } from "@/lib/apiError";
import { track } from "@/lib/analytics";
import { usePageData } from "@/lib/pageCache";
import { DayloraReviews } from "./DayloraReviews";
import { HomeDepartments } from "./home/HomeDepartments";
import { HomeEmptyStore } from "./home/HomeEmptyStore";
import { HomeHero } from "./home/HomeHero";
import { HomeOffers } from "./home/HomeOffers";
import type { AddToCart } from "./home/HomeProductCard";
import { HomeProducts, RAIL_SIZE } from "./home/HomeProducts";
import { HomeSellBanner } from "./home/HomeSellBanner";
import { HomeServices } from "./home/HomeServices";
import { catalogHref, useStockedDepartments } from "./shop/departments";
import { NEW_ARRIVALS, searchProducts, toCard, type CardModel } from "./shop/storefrontCards";

/**
 * Staff-flagged products, best sellers first, topped up with the store's best
 * sellers when too few are flagged (CONTRACT A1).
 */
async function loadFeatured(): Promise<CardModel[]> {
  const flagged = await searchProducts({ featured: 1, inStock: 1, sort: "pop", pageSize: RAIL_SIZE });
  if (flagged.items.length >= RAIL_SIZE) return flagged.items.map(toCard);
  const top = await searchProducts({
    inStock: 1,
    sort: "pop",
    pageSize: RAIL_SIZE,
    exclude: flagged.items.map((p) => p.parentId),
  });
  return [...flagged.items, ...top.items].slice(0, RAIL_SIZE).map(toCard);
}

/** The same rule as /catalog?new=1. */
const loadFresh = (): Promise<CardModel[]> =>
  searchProducts({ ...NEW_ARRIVALS, pageSize: RAIL_SIZE }).then((r) => r.items.map(toCard));

/** Homepage content (FR-ST-01); the shell (header, nav, footer) comes from the storefront layout. */
export function DayloraHomePage() {
  const departments = useStockedDepartments();
  const addToCart = useCartStore((s) => s.add);
  const showCart = useCartPanel((s) => s.show);
  const featured = usePageData("home-featured", loadFeatured);
  const fresh = usePageData("home-new", loadFresh);
  // Featured falls back to anything in stock, so both being empty means there is nothing to sell.
  const storeEmpty = featured.data?.length === 0 && fresh.data?.length === 0;
  const [toast, setToast] = useState<{ text: string; viewCart: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const showToast = useCallback((text: string, viewCart = false) => {
    setToast({ text, viewCart });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  /** Single-SKU cards add straight to the cart, for guests and customers alike (FR-ST-09). */
  const onAdd: AddToCart = useCallback(
    async (p) => {
      try {
        await addToCart(p.skuId, 1);
        track("ADD_TO_CART", { productId: p.skuId, value: p.price, currency: "USD", properties: { source: "home" } });
        showToast("Added to cart", true);
        return true;
      } catch (e) {
        showToast(getApiErrorMessage(e, "We couldn't add that to your cart. Please try again."));
        return false;
      }
    },
    [addToCart, showToast],
  );

  const onAddPair = useCallback(
    async (pair: CardModel[]) => {
      for (const p of pair) if (!(await onAdd(p))) return false;
      setToast(null);
      showCart();
      return true;
    },
    [onAdd, showCart],
  );

  return (
    <main id="main" className="home">
      {/* Fills the first screen on desktop, so the departments start on the next one */}
      <div className="ec-first">
        <HomeHero storeEmpty={storeEmpty} />
        <div className="ec-w">
          <HomeServices />
        </div>
      </div>
      <div className="ec-w">
        {storeEmpty ? (
          <HomeEmptyStore />
        ) : (
          <>
            <HomeDepartments departments={departments} />
            <HomeOffers onAddPair={onAddPair} onMessage={showToast} />
            <HomeProducts
              id="featured"
              title="Featured products"
              subtitle="Picks from across the store"
              viewAllHref={catalogHref({ sort: "pop" })}
              products={featured.data}
              failed={featured.failed}
              onRetry={featured.retry}
              variant="featured"
              dataNote="FR-ST-01 · Featured products"
              onAdd={onAdd}
            />
            <HomeProducts
              id="new"
              title="New arrivals"
              subtitle="Added in the last 30 days"
              viewAllHref={catalogHref({ new: true })}
              products={fresh.data}
              failed={fresh.failed}
              onRetry={fresh.retry}
              variant="new"
              dataNote="FR-ST-01 · New arrivals"
              onAdd={onAdd}
            />
          </>
        )}
        {/* Only once there are published reviews */}
        <DayloraReviews />
        <HomeSellBanner />
      </div>

      <div className={`ec-toast${toast ? " is-on" : ""}`} role="status" aria-live="polite">
        <span>{toast?.text}</span>
        {toast?.viewCart && (
          <button
            type="button"
            onClick={() => {
              setToast(null);
              showCart();
            }}
          >
            View cart
          </button>
        )}
      </div>
    </main>
  );
}
