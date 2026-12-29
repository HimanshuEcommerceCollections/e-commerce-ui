"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usd } from "../shop/catalog";
import type { CardModel } from "../shop/storefrontCards";
import { CardRating } from "../DayloraRating";
import { SaveHeart } from "../DayloraSaveHeart";
import { ProductImage } from "../ProductImage";

/** Resolves true when the item went into the cart. */
export type AddToCart = (p: CardModel) => Promise<boolean>;

/**
 * The card's call to action (FR-ST-13): out of stock is disabled, products
 * with several variants go to the PDP to choose, single-SKU products add
 * straight to the cart.
 */
function CardAction({ product, onAdd }: { product: CardModel; onAdd: AddToCart }) {
  const [state, setState] = useState<"idle" | "adding" | "added">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  if (product.stockState === "out") {
    return (
      <button className="ec-btn ec-add" disabled aria-label={`${product.name} is out of stock`}>
        Out of stock
      </button>
    );
  }
  if (product.variantCount > 1) {
    return (
      <Link href={product.href} className="ec-btn ec-add is-choice" aria-label={`${product.chooseLabel} for ${product.name}`}>
        {product.chooseLabel}
      </Link>
    );
  }
  const add = async () => {
    if (state !== "idle") return;
    setState("adding");
    if (!(await onAdd(product))) {
      setState("idle");
      return;
    }
    setState("added");
    timer.current = setTimeout(() => setState("idle"), 1500);
  };
  return (
    <button
      className={`ec-btn ec-add${state === "added" ? " is-added" : ""}`}
      onClick={add}
      aria-busy={state === "adding"}
      aria-label={`Add ${product.name} to cart`}
    >
      {state === "added" ? "Added ✓" : state === "adding" ? "Adding…" : "Add to cart"}
    </button>
  );
}

interface HomeProductCardProps {
  product: CardModel;
  onAdd: AddToCart;
  /** New arrivals: the "New" tag and the stock line. */
  isNew?: boolean;
}

/** Homepage product card: photo, name, variant, price, action and the saved-items heart. */
export function HomeProductCard({ product, onAdd, isNew = false }: HomeProductCardProps) {
  const showStock = isNew || product.stockState !== "in";
  return (
    <article className="ec-card">
      {isNew ? (
        <span className="ec-tag is-new">New</span>
      ) : (
        product.savePct > 0 && <span className="ec-tag">{product.savePct}% off</span>
      )}
      <SaveHeart productId={product.skuId} name={product.name} className="ec-heart" />
      <Link href={product.href} className="ec-card-img" aria-hidden="true" tabIndex={-1}>
        <ProductImage src={product.image} icon={product.icon} sizes="(min-width:1024px) 20vw, (min-width:768px) 32vw, 48vw" />
      </Link>
      <div className="ec-card-body">
        <h3>
          <Link href={product.href}>{product.name}</Link>
        </h3>
        <div className="ec-card-variant">{product.variant}</div>
        <CardRating avg={product.ratingAvg} count={product.ratingCount} />
        <div className="ec-price">
          {product.maxPrice > product.price && <small>From </small>}
          {usd(product.price)}
          {product.was && (
            <s>
              <span className="sr-only">was </span>
              {usd(product.was)}
            </s>
          )}
        </div>
        {showStock && <div className={`ec-stock is-${product.stockState}`}>{product.stockLabel}</div>}
        <CardAction product={product} onAdd={onAdd} />
      </div>
    </article>
  );
}
