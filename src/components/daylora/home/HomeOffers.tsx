"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import cartService from "@/services/cart.service";
import { useStoreConfigState } from "@/hooks/useStoreConfig";
import { usePageData } from "@/lib/pageCache";
import { getPromoCode, setPromoCode } from "@/lib/promo";
import { useAuthStore } from "@/store/useAuthStore";
import { useCartStore } from "@/store/useCartStore";
import type { PromoValidation } from "@/types/api/cart.types";
import { usd } from "../shop/catalog";
import { catalogHref } from "../shop/departments";
import { useHasDeals } from "../shop/useHasDeals";
import { searchProducts, toCard, type CardModel } from "../shop/storefrontCards";
import { ProductImage } from "../ProductImage";
import { HomeSectionHead } from "./HomeSectionHead";

/** The first-order code this section promotes. It is only shown while the server accepts it. */
const WELCOME_CODE = "WELCOME10";
const EASY_PICK_MAX = 25;

const sum = (list: CardModel[], price: (p: CardModel) => number) => list.reduce((n, p) => n + price(p), 0);

interface HomeOffersProps {
  /** Adds both products to the cart and opens it; resolves true when they went in. */
  onAddPair: (pair: CardModel[]) => Promise<boolean>;
  onMessage: (text: string) => void;
}

/**
 * Offers (FR-ST-01), each one backed by the store: two products that together
 * reach the free-shipping threshold, the welcome code, and products under $25.
 * An offer the store can't honour right now is left out.
 */
export function HomeOffers({ onAddPair, onMessage }: HomeOffersProps) {
  const pair = useShipsFreePair();
  const promo = useWelcomePromo();
  const picks = useEasyPicks();
  const hasDeals = useHasDeals() !== false;

  // A card counts while it loads, so the layout settles once.
  const shown = [pair, promo, picks].filter((o) => o !== null).length;
  if (shown === 0) return null;

  return (
    <section id="deals" data-note="FR-ST-01 · Offers">
      <HomeSectionHead
        title="Offers for you"
        subtitle="More value on things you already need"
        href={hasDeals ? catalogHref({ deals: true }) : undefined}
        linkText="Today's deals"
      />
      <div className={`ec-offers has-${shown}`}>
        {pair === undefined ? <OfferSkeleton kind="is-pair" /> : pair && <PairOffer pair={pair} onAdd={onAddPair} />}
        {promo === undefined ? <OfferSkeleton kind="is-promo" /> : promo && <PromoOffer promo={promo} onMessage={onMessage} />}
        {picks === undefined ? (
          <OfferSkeleton kind="is-picks" />
        ) : (
          picks && (
            <div className="ec-offer is-picks">
              <span className="ec-chip">Easy picks</span>
              <h3>Finds under ${EASY_PICK_MAX}</h3>
              <ul>
                {picks.map((p) => (
                  <li key={p.id}>
                    <Link href={p.href}>
                      <span className="ec-pick-img">
                        <ProductImage src={p.image} icon={p.icon} sizes="64px" />
                      </span>
                      <span>
                        <span className="ec-pick-name">{p.name}</span>
                        <b>
                          {p.maxPrice > p.price && "From "}
                          {usd(p.price)}
                        </b>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )
        )}
      </div>
    </section>
  );
}

function OfferSkeleton({ kind }: { kind: "is-pair" | "is-promo" | "is-picks" }) {
  return (
    <div className={`ec-offer is-skel ${kind}`} aria-hidden="true">
      <span className="ec-sk" />
      <span className="ec-sk" />
      <span className="ec-sk" />
      <span className="ec-sk" />
    </div>
  );
}

function PairOffer({ pair, onAdd }: { pair: CardModel[]; onAdd: HomeOffersProps["onAddPair"] }) {
  const [busy, setBusy] = useState(false);
  const total = sum(pair, (p) => p.price);
  const was = sum(pair, (p) => p.was ?? p.price);
  return (
    <div className="ec-offer is-pair">
      <span className="ec-chip">Better together</span>
      <h3>Buy both, get free shipping</h3>
      <p>{pair.map((p) => p.name).join(" + ")}</p>
      <div className="ec-offer-price">
        <b>{usd(total)}</b>
        {was > total && (
          <s>
            <span className="sr-only">was </span>
            {usd(was)}
          </s>
        )}
      </div>
      <button
        className="ec-btn"
        aria-busy={busy}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onAdd(pair);
          setBusy(false);
        }}
      >
        {busy ? "Adding…" : "Add both to cart"}
      </button>
      <div className="ec-pair">
        {pair.map((p, i) => (
          <React.Fragment key={p.id}>
            {i > 0 && <i aria-hidden="true">+</i>}
            <Link href={p.href} aria-label={p.name}>
              <ProductImage src={p.image} icon={p.icon} sizes="128px" />
            </Link>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function PromoOffer({ promo, onMessage }: { promo: PromoValidation; onMessage: HomeOffersProps["onMessage"] }) {
  const refresh = useCartStore((s) => s.refresh);
  const [applied, setApplied] = useState(() => getPromoCode() === promo.code);
  const toggle = () => {
    const next = !applied;
    setPromoCode(next ? promo.code : null);
    setApplied(next);
    // Re-prices what's in the cart; with an empty one the code waits for the first item.
    refresh().catch(() => undefined);
    onMessage(next ? `${promo.code} will be used at checkout` : `${promo.code} removed`);
  };
  return (
    <div className="ec-offer is-promo">
      <span className="ec-chip">New here?</span>
      <h3>{promo.description}</h3>
      <p>
        Use code <b>{promo.code}</b>
      </p>
      <button className="ec-btn" aria-pressed={applied} onClick={toggle}>
        {applied ? "Code applied ✓" : "Apply code"}
      </button>
    </div>
  );
}

/** The first two products that belong together: same section, else same department, else simply the first two. */
function matchingPair(list: CardModel[]): CardModel[] | null {
  for (const key of ["sectionSlug", "departmentSlug"] as const) {
    for (const [i, first] of Array.from(list.entries())) {
      const second = list.slice(i + 1).find((p) => p[key] && p[key] === first[key]);
      if (second) return [first, second];
    }
  }
  return list.length > 1 ? list.slice(0, 2) : null;
}

/** Undefined while loading, null when there is nothing to offer. */
type Offer<T> = T | null | undefined;

/**
 * Two popular single-variant products that ship free together but not alone:
 * each costs between half the free-shipping threshold and just under it.
 */
function useShipsFreePair(): Offer<CardModel[]> {
  const { config, loading } = useStoreConfigState();
  const threshold = Number(config?.freeShippingThreshold ?? 0);
  const { data, failed } = usePageData(threshold > 0 ? `home-pair-${threshold}` : null, () =>
    searchProducts({
      inStock: 1,
      priceMin: Math.ceil((threshold / 2) * 100) / 100,
      priceMax: threshold - 0.01,
      sort: "pop",
      pageSize: 24,
    }).then((r) => ({ pair: matchingPair(r.items.map(toCard).filter((p) => p.variantCount === 1 && p.image)) })),
  );
  if (failed || (!loading && threshold <= 0)) return null;
  return data?.pair;
}

function useEasyPicks(): Offer<CardModel[]> {
  const { data, failed } = usePageData("home-picks", () =>
    searchProducts({ inStock: 1, priceMax: EASY_PICK_MAX - 0.01, sort: "pop", pageSize: 2 }).then((r) => r.items.map(toCard)),
  );
  return failed || data?.length === 0 ? null : data;
}

/** The welcome code as the server describes it; null when it doesn't apply (switched off, or not a first order). */
function useWelcomePromo(): Offer<PromoValidation> {
  const [promo, setPromo] = useState<PromoValidation | null | undefined>(undefined);
  const email = useAuthStore((s) => (s.user?.role === "ROLE_CUSTOMER" ? s.user.email : undefined));
  useEffect(() => {
    let live = true;
    cartService
      .validatePromo(WELCOME_CODE, [], email)
      .then((res) => live && setPromo(res.data.data ?? null))
      .catch(() => live && setPromo(null));
    return () => {
      live = false;
    };
  }, [email]);
  return promo;
}
