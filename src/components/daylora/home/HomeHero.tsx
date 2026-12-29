import React from "react";
import Link from "next/link";
import { DayloraIcon } from "../DayloraIcons";
import { catalogHref } from "../shop/departments";
import { useHasDeals } from "../shop/useHasDeals";

/** Hero (FR-ST-01): one message, one primary CTA. The photo is the page's largest paint, so it loads first. */
export function HomeHero({ storeEmpty = false }: { storeEmpty?: boolean }) {
  const hasDeals = useHasDeals() !== false;
  return (
    <section className="ec-hero" aria-label="Welcome" data-note="FR-ST-01 · Hero banner">
      <div className="ec-hero-copy">
        <p className="ec-hero-eye">Shop smarter. Live better.</p>
        <h1>
          Everything you need, <em>every day.</em>
        </h1>
        <p>Everyday essentials at prices that make sense.</p>
        {/* With nothing to sell, the message below the hero takes over */}
        {!storeEmpty && (
          <div className="ec-hero-ctas">
            <Link href="/catalog" className="ec-btn">
              Start shopping <DayloraIcon name="ec-arrow" />
            </Link>
            <Link
              href={catalogHref(hasDeals ? { deals: true } : { new: true })}
              className="ec-hero-link"
              onClick={(e) => {
                // The offers are on this page whenever the store has any.
                const offers = document.getElementById(hasDeals ? "deals" : "new");
                if (!offers) return;
                e.preventDefault();
                offers.scrollIntoView();
              }}
            >
              {hasDeals ? "See today's deals" : "See new arrivals"}
            </Link>
          </div>
        )}
      </div>
      <div className="ec-hero-scene">
        <picture>
          <source
            media="(max-width:1023px)"
            srcSet="/home/hero-mobile-600.webp 600w, /home/hero-mobile-900.webp 900w"
            sizes="(min-width:768px) 52vw, 100vw"
            width={900}
            height={442}
          />
          {/* The background runs on past the products on every side, to fill wide and tall windows */}
          <img src="/home/hero-wide.webp" alt="" width={4248} height={1152} fetchPriority="high" />
        </picture>
        <p className="ec-hero-say">
          Better choices.
          <br />
          Brighter you.
        </p>
      </div>
    </section>
  );
}
