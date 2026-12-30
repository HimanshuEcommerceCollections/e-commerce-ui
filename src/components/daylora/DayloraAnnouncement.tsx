"use client";

import React from "react";
import Link from "next/link";
import { useStoreConfigState } from "@/hooks/useStoreConfig";
import { DayloraIcon } from "./DayloraIcons";
import { shippingPromise } from "./dayloraData";

/** Shipping and returns promise from the store settings, so it never contradicts checkout (FR-ST-06). */
export function DayloraAnnouncementBar() {
  const { config, loading } = useStoreConfigState();
  const ship = config ? shippingPromise(config.freeShippingThreshold) : null;
  return (
    <div className="ec-top">
      <div className="ec-w">
        <Link href="/sell" className="ec-top-sell">
          <DayloraIcon name="ec-store-solid" className="ec-top-truck" />
          Sell with us
        </Link>
        {config ? (
          <Link href="/help?t=shipping" className="ec-top-msg">
            <DayloraIcon name="ec-truck-solid" className="ec-top-truck" />
            {ship && (
              <>
                <span>Free shipping {ship.short}</span>
                <span aria-hidden="true">|</span>
              </>
            )}
            <span>Free {config.returnWindowDays}-day returns</span>
          </Link>
        ) : !loading ? (
          <Link href="/help?t=shipping" className="ec-top-msg">
            Shipping &amp; returns
          </Link>
        ) : (
          <span className="ec-sk ec-top-sk" aria-hidden="true" />
        )}
        <div className="ec-top-links">
          <Link href="/track">Track Order</Link>
          <span aria-hidden="true">|</span>
          <Link href="/help?t=contact">Help</Link>
        </div>
      </div>
    </div>
  );
}
