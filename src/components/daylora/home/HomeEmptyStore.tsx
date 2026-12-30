import React from "react";
import Link from "next/link";
import { DayloraIcon } from "../DayloraIcons";

/** Stands in for the product sections while the store has nothing to sell. */
export function HomeEmptyStore() {
  return (
    <section className="ec-nostock" aria-labelledby="ecNoStock">
      <span className="ec-nostock-art" aria-hidden="true">
        <DayloraIcon name="ec-cart" />
      </span>
      <h2 id="ecNoStock">New products are on the way</h2>
      <p>There is nothing to buy right now. Please check back soon. If you have already ordered, you can still follow it here.</p>
      <div>
        <Link href="/track" className="ec-btn">
          Track an order
        </Link>
        <Link href="/help?t=contact" className="ec-btn ec-nostock-alt">
          Contact us
        </Link>
      </div>
    </section>
  );
}
