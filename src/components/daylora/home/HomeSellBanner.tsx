import React from "react";
import Link from "next/link";
import { BRAND_NAME } from "../dayloraData";
import { DayloraIcon } from "../DayloraIcons";

/** Invitation for sellers, above the footer. */
export function HomeSellBanner() {
  return (
    <section className="ec-sell">
      <div>
        <h2>Sell on {BRAND_NAME}</h2>
        <p>Have products to list? Businesses and suppliers can apply to sell with us.</p>
      </div>
      <Link href="/sell">
        Apply to sell <DayloraIcon name="ec-arrow" />
      </Link>
      {/* eslint-disable-next-line @next/next/no-img-element -- static asset, already sized */}
      <img src="/home/sell-gift.webp" alt="" width={480} height={216} loading="lazy" decoding="async" />
    </section>
  );
}
