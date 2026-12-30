"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import { useSavedItems } from "@/hooks/useSavedItems";
import { DayloraIcon } from "./DayloraIcons";
import { BRAND_NAME } from "./dayloraData";
import { DayloraSearch } from "./DayloraSearch";
import { StoreLogo } from "./StoreLogo";
import { catalogHref, useStockedDepartments, type Department } from "./shop/departments";
import { useHasDeals } from "./shop/useHasDeals";

/** Departments with their own link in the desktop nav, when they have live products. */
const NAV_DEPARTMENTS = ["clothing", "footwear", "electronics", "home-kitchen", "beauty", "pet-care"];

/** Sections by gender (Women, Men) get a "Shop all {section}" link, as in the design. */
const hasSectionAll = (d: Department) => d.slug === "clothing" || d.slug === "footwear";

/** Up to three links under a department in the menu: its sections for Clothing and Footwear, its product types elsewhere. */
function menuLinks(d: Department): { t: string; href: string }[] {
  const links = hasSectionAll(d)
    ? d.sections.map((s) => ({ t: s.name, href: catalogHref({ dept: d.slug, g: s.slug }) }))
    : d.sections.flatMap((s) => s.types.map((t) => ({ t, href: catalogHref({ dept: d.slug, g: s.slug, type: t }) })));
  return links.slice(0, 3);
}

interface DayloraHeaderProps {
  cartCount: number;
  /** The departments drawer (a bottom sheet on phones). Owned by the shell so the app tab bar can open it too. */
  drawerOpen: boolean;
  /** Stable state setter (useState), so the listeners below can stay registered once. */
  setDrawerOpen: (open: boolean) => void;
  /** Opens the cart panel. On /cart itself the button stays a plain link. */
  onOpenCart: () => void;
}

/** Sticky header, nav with the "All departments" menu, and the mobile drawer (FR-ST-01, FR-ST-02). */
export function DayloraHeader({ cartCount, drawerOpen, setDrawerOpen, onOpenCart }: DayloraHeaderProps) {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const saved = useSavedItems();
  const stocked = useStockedDepartments();
  const departments = stocked ?? [];
  const hasDeals = useHasDeals() !== false;
  const user = useAuthStore((s) => s.user);
  // Auth and cart live in localStorage: render the signed-out state until mounted to match the server HTML.
  const [mounted, setMounted] = useState(false);
  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState<string | null>(null);
  const [raised, setRaised] = useState(false);
  const [hidden, setHidden] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const deptRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMounted(true), []);

  const firstName = mounted && user ? user.fullName?.trim().split(/\s+/)[0] || null : null;
  const signedIn = mounted && !!user;
  const accountHref = signedIn ? "/account" : "/login";
  const navDepartments = NAV_DEPARTMENTS.flatMap((slug) => departments.find((d) => d.slug === slug) ?? []);
  const count = mounted ? cartCount : 0;
  const savedCount = mounted ? saved.ids.size : 0;

  // On the homepage the header steps aside while reading down and returns on the way up.
  // Other pages have filters and summaries that stick right below it, so there it stays put.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setRaised(y > 40);
      if (Math.abs(y - last) <= 6) return;
      setHidden(onHome && y > last && y > 260 && !headerRef.current?.contains(document.activeElement));
      last = y;
    };
    setHidden(false);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [onHome]);

  // Close menus on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDeptMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setDrawerOpen]);

  // Close the department menu on an outside click.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (deptRef.current && !deptRef.current.contains(e.target as Node)) setDeptMenuOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Navigating closes everything.
  useEffect(() => {
    setDeptMenuOpen(false);
    setDrawerOpen(false);
  }, [pathname, setDrawerOpen]);

  // The drawer locks page scroll through a class on <html>, and takes focus.
  useEffect(() => {
    document.documentElement.classList.toggle("drawer-open", drawerOpen);
    if (drawerOpen) closeBtnRef.current?.focus();
    return () => document.documentElement.classList.remove("drawer-open");
  }, [drawerOpen]);

  const closeAll = () => {
    setDeptMenuOpen(false);
    setDrawerOpen(false);
  };

  return (
    <>
      <header
        ref={headerRef}
        className={`ec-header${raised ? " is-raised" : ""}${hidden ? " is-hidden" : ""}`}
        onFocus={() => setHidden(false)}
        data-note="FR-ST-01 · Header"
      >
        <div className="ec-w ec-header-row">
          <button
            className="ec-icon-btn ec-menu-btn"
            aria-label="Open menu"
            aria-controls="drawer"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <DayloraIcon name="ec-menu" />
          </button>

          <Link href="/" className="ec-logo" aria-label={`${BRAND_NAME} home`}>
            <StoreLogo />
          </Link>

          <DayloraSearch id="q1" className="ec-search" placeholder="Search products, brands and categories..." />

          <div className="ec-actions">
            <Link
              href={accountHref}
              className="ec-icon-btn"
              aria-label={signedIn ? "Your account" : "Sign in or view your account"}
              data-account
            >
              <DayloraIcon name="ec-user" />
              <span className="ec-label">{firstName ? `Hi, ${firstName}` : signedIn ? "Account" : "Sign in"}</span>
            </Link>
            <Link
              href={signedIn ? "/account#saved" : "/login"}
              className="ec-icon-btn"
              aria-label={`Saved items, ${savedCount}`}
            >
              <span className="ec-icon-wrap">
                <DayloraIcon name="ec-heart" />
                {savedCount > 0 && <span className="ec-badge">{savedCount}</span>}
              </span>
              <span className="ec-label is-extra">Wishlist</span>
            </Link>
            <Link
              href="/cart"
              className="ec-icon-btn"
              aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
              onClick={(e) => {
                if (pathname === "/cart" || e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                onOpenCart();
              }}
            >
              <span className="ec-icon-wrap">
                <DayloraIcon name="ec-cart" />
                <span className="ec-badge" aria-live="polite">
                  {count}
                </span>
              </span>
              <span className="ec-label is-extra">Cart</span>
            </Link>
          </div>
        </div>

        <nav className={`ec-w ec-nav${stocked && navDepartments.length < 4 ? " is-short" : ""}`} aria-label="Main" data-note="FR-ST-01 · Navigation">
          <div className="ec-dd" ref={deptRef}>
            <button
              disabled={stocked?.length === 0} aria-expanded={deptMenuOpen} aria-controls="deptMenu" onClick={() => setDeptMenuOpen(!deptMenuOpen)}>
              All departments
              <DayloraIcon name="ec-chev" className="icon ec-chev" />
            </button>
            <ul className="ec-mega" id="deptMenu" hidden={!deptMenuOpen}>
              {departments.map((d) => {
                const links = menuLinks(d);
                return (
                  <li key={d.slug}>
                    <Link href={catalogHref({ dept: d.slug })} className="ec-mega-dept" onClick={closeAll}>
                      {d.name}
                    </Link>
                    {links.length > 0 && (
                      <span>
                        {links.map((l, i) => (
                          <React.Fragment key={l.href}>
                            {i > 0 && ", "}
                            <Link href={l.href} onClick={closeAll}>
                              {l.t}
                            </Link>
                          </React.Fragment>
                        ))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <button className="ec-nav-all" aria-controls="drawer" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
            All departments
          </button>
          {hasDeals && (
            <Link href={catalogHref({ deals: true })} className="ec-nav-deals">
              <DayloraIcon name="ec-tag" />
              Today&apos;s deals
            </Link>
          )}
          <Link href={catalogHref({ new: true })}>New arrivals</Link>
          {!stocked && NAV_DEPARTMENTS.map((slug) => <span key={slug} className="ec-sk ec-nav-sk" aria-hidden="true" />)}
          {navDepartments.map((d) => (
            <Link key={d.slug} href={catalogHref({ dept: d.slug })} className="ec-nav-dept">
              {d.shortName}
            </Link>
          ))}
          <Link href="/sell" className="ec-nav-sell" aria-current={pathname === "/sell" ? "page" : undefined}>
            <DayloraIcon name="ec-store" />
            Sell with us
          </Link>
        </nav>
      </header>

      {/* Mobile drawer */}
      <div className="backdrop" id="backdrop" onClick={() => setDrawerOpen(false)} />
      <aside className="drawer" id="drawer" aria-label="Menu" aria-hidden={!drawerOpen}>
        <div className="drawer-head">
          <Link href={accountHref} onClick={closeAll}>
            <DayloraIcon name="user" />
            {firstName ? `Hi, ${firstName}` : signedIn ? "Your account" : "Sign in / Create account"}
          </Link>
          <button className="icon-btn" id="closeBtn" aria-label="Close menu" ref={closeBtnRef} onClick={() => setDrawerOpen(false)}>
            <DayloraIcon name="close" />
          </button>
        </div>
        <div className="drawer-body">
          <h3 className="t-eyebrow">Shop by department</h3>
          <div id="drawerList">
            {hasDeals && (
              <Link href={catalogHref({ deals: true })} className="deals-link" onClick={closeAll}>
                <DayloraIcon name="tag" />
                Deals
              </Link>
            )}
            {departments.map((d) => {
              const expanded = drawerExpanded === d.slug;
              const panelId = `drp-${d.slug}`;
              return (
                <React.Fragment key={d.slug}>
                  <button
                    className="dr-sub"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => setDrawerExpanded(expanded ? null : d.slug)}
                  >
                    <DayloraIcon name={d.icon} />
                    {d.name}
                    <DayloraIcon name="chev" className="icon chev" />
                  </button>
                  <div className="dr-panel" id={panelId}>
                    <Link href={catalogHref({ dept: d.slug })} className="dm-all" style={{ marginTop: 8 }} onClick={closeAll}>
                      Shop all {d.name.toLowerCase()}
                    </Link>
                    {d.sections.map((s) => (
                      <React.Fragment key={s.slug}>
                        <h4>{s.name}</h4>
                        {hasSectionAll(d) && (
                          <Link href={catalogHref({ dept: d.slug, g: s.slug })} className="dm-all" onClick={closeAll}>
                            Shop all {s.name.toLowerCase()}
                          </Link>
                        )}
                        {s.types.map((t) => (
                          <Link key={t} href={catalogHref({ dept: d.slug, g: s.slug, type: t })} onClick={closeAll}>
                            {t}
                          </Link>
                        ))}
                      </React.Fragment>
                    ))}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          <h3 className="t-eyebrow">Help</h3>
          <Link href="/track" onClick={closeAll}>
            Orders &amp; tracking
          </Link>
          <Link href="/help?t=shipping" onClick={closeAll}>
            Shipping &amp; returns
          </Link>
          <Link href="/help?t=contact" onClick={closeAll}>
            Contact us
          </Link>
          <h3 className="t-eyebrow">Business</h3>
          <Link href="/sell" onClick={closeAll}>
            <DayloraIcon name="store" />
            Sell on {BRAND_NAME}
          </Link>
        </div>
      </aside>
    </>
  );
}
