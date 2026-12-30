"use client";

import React from "react";
import Link from "next/link";
import { BRAND_NAME } from "./dayloraData";
import { StoreLogo } from "./StoreLogo";
import { catalogHref } from "./shop/departments";
import { useHasDeals } from "./shop/useHasDeals";

interface FooterLink {
  t: string;
  href: string;
}

const DEALS_HREF = catalogHref({ deals: true });

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Shop",
    links: [
      { t: "All departments", href: catalogHref() },
      { t: "Today's deals", href: DEALS_HREF },
      { t: "New arrivals", href: catalogHref({ new: true }) },
      { t: "Best sellers", href: catalogHref({ sort: "pop" }) },
    ],
  },
  {
    title: "Help",
    links: [
      { t: "Track an order", href: "/track" },
      { t: "Shipping & returns", href: "/help?t=shipping" },
      { t: "Contact us", href: "/help?t=contact" },
    ],
  },
  {
    title: "Account",
    links: [
      { t: "Sign in", href: "/login" },
      { t: "Create account", href: "/login?mode=create" },
      { t: "Order history", href: "/account#orders" },
    ],
  },
  {
    title: "Company",
    links: [
      { t: "About us", href: "/about" },
      { t: "Sell with us", href: "/sell" },
      { t: "Seller sign in", href: "/merchant/login" },
      { t: "Careers", href: "/about#careers" },
      { t: "Press", href: "/about#press" },
    ],
  },
];

/** The methods the Stripe Payment Element accepts (NFR-07: we never see the card). */
const PAYMENT_METHODS = ["Visa", "Mastercard", "American Express", "Discover", "Apple Pay", "Google Pay"];

const LEGAL: FooterLink[] = [
  { t: "Privacy policy", href: "/help?t=privacy" },
  { t: "Terms & conditions", href: "/help?t=terms" },
  { t: "Accessibility", href: "/accessibility" },
  { t: "Do not sell or share my info", href: "/help?t=privacy#dns" },
];

export function DayloraFooter() {
  const hasDeals = useHasDeals() !== false;
  return (
    <footer className="ec-foot" data-note="FR-ST-01 · Footer">
      <div className="ec-w">
        <div className="ec-foot-grid">
          <div className="ec-foot-brand">
            <Link href="/" className="ec-logo" aria-label={`${BRAND_NAME} home`}>
              <StoreLogo />
            </Link>
            <p>One store for everyday needs, delivered across the US.</p>
          </div>
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2>{c.title}</h2>
              <ul>
                {c.links
                  .filter((l) => hasDeals || l.href !== DEALS_HREF)
                  .map((l) => (
                    <li key={l.t}>
                      <Link href={l.href}>{l.t}</Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
        <ul className="ec-pay" aria-label="Accepted payment methods">
          {PAYMENT_METHODS.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <div className="ec-foot-bottom">
          <span>
            © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
          </span>
          <nav aria-label="Legal">
            {LEGAL.map((l) => (
              <Link key={l.t} href={l.href}>
                {l.t}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
