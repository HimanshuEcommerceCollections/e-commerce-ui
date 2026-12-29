"use client";

import React from "react";
import Link from "next/link";
import { useStoreConfigState } from "@/hooks/useStoreConfig";
import { DayloraIcon } from "../DayloraIcons";
import { shippingPromise } from "../dayloraData";

/** Service promises, each linked to its policy; shipping and returns follow the store settings (FR-ST-06). */
export function HomeServices() {
  const { config, loading } = useStoreConfigState();
  const ship = config ? shippingPromise(config.freeShippingThreshold) : null;
  const items: { icon: string; title: string; text: string | null; href: string }[] = [
    {
      icon: "ec-shipping",
      title: ship ? "Free shipping" : "Shipping",
      text: loading ? null : ship ? `Tracked, ${ship.short}` : "Rates and delivery times",
      href: "/help?t=shipping",
    },
    {
      icon: "ec-returns",
      title: "Free returns",
      text: loading ? null : config ? `Within ${config.returnWindowDays} days of delivery` : "See the returns policy",
      href: "/help?t=returns",
    },
    { icon: "ec-secure", title: "Secure checkout", text: "Encrypted payments", href: "/help?t=faq" },
    { icon: "ec-help", title: "Need help?", text: "We reply within 1 business day", href: "/help?t=contact" },
  ];
  return (
    <section aria-label="Why shop with us" data-note="FR-ST-01 · Trust & service information">
      <ul className="ec-svc">
        {items.map((i) => (
          <li key={i.icon}>
            <Link href={i.href}>
              <DayloraIcon name={i.icon} />
              <span>
                <b>{i.title}</b>
                {i.text ? <span>{i.text}</span> : <span className="ec-sk" aria-hidden="true" />}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
