import React from "react";
import type { CardModel } from "../shop/storefrontCards";
import { HomeProductCard, type AddToCart } from "./HomeProductCard";
import { HomeSectionHead } from "./HomeSectionHead";

interface HomeProductsProps {
  id: string;
  title: string;
  subtitle: string;
  viewAllHref: string;
  /** Undefined while loading. */
  products: CardModel[] | undefined;
  /** The catalog couldn't be read: say so and offer to try again. */
  failed: boolean;
  onRetry: () => void;
  /** "featured": five across; "new": six smaller cards with the "New" tag. */
  variant: "featured" | "new";
  dataNote?: string;
  onAdd: AddToCart;
}

/** Cards fetched for either rail; the featured one shows five on desktop and all six in the 2- and 3-column layouts. */
export const RAIL_SIZE = 6;

export function HomeProducts({ id, title, subtitle, viewAllHref, products, failed, onRetry, variant, dataNote, onAdd }: HomeProductsProps) {
  // Nothing to list is not worth a section; a failed request is.
  if (products?.length === 0) return null;
  return (
    <section id={id} data-note={dataNote} aria-busy={!products && !failed}>
      <HomeSectionHead title={title} subtitle={subtitle} href={viewAllHref} />
      {failed ? (
        <div className="ec-empty" role="status">
          <p>We couldn&apos;t load these products.</p>
          <button type="button" className="ec-btn" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <div className={`ec-rail is-${variant}`}>
          {products
            ? products.map((p) => <HomeProductCard key={p.id} product={p} onAdd={onAdd} isNew={variant === "new"} />)
            : Array.from({ length: RAIL_SIZE }, (_, i) => (
                <div key={i} className="ec-card is-skel" aria-hidden="true">
                  <div className="ec-card-img ec-sk" />
                  <div className="ec-card-body">
                    <span className="ec-sk" />
                    <span className="ec-sk" />
                    <span className="ec-sk" />
                    <span className="ec-sk" />
                  </div>
                </div>
              ))}
        </div>
      )}
    </section>
  );
}
