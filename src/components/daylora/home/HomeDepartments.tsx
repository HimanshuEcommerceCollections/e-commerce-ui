"use client";

import React from "react";
import Link from "next/link";
import { DayloraIcon } from "../DayloraIcons";
import { catalogHref, type Department } from "../shop/departments";
import { HomeSectionHead } from "./HomeSectionHead";

/** Tile art per department (design); a department without art shows its icon. */
const ART: Record<string, { src: string; w: number; h: number; bg: string }> = {
  footwear: { src: "/home/dept-footwear.webp", w: 300, h: 187, bg: "#eaf1f8" },
  electronics: { src: "/home/dept-electronics.webp", w: 229, h: 242, bg: "#e8f1fe" },
  "home-kitchen": { src: "/home/dept-home-kitchen.webp", w: 289, h: 218, bg: "#f3efec" },
  beauty: { src: "/home/dept-beauty.webp", w: 184, h: 212, bg: "#feecee" },
  "books-stationery": { src: "/home/dept-books-stationery.svg", w: 300, h: 260, bg: "#eef0fb" },
  "toys-kids": { src: "/home/dept-toys-kids.svg", w: 300, h: 230, bg: "#fff5da" },
  "sports-fitness": { src: "/home/dept-sports-fitness.webp", w: 124, h: 300, bg: "#e6f5f3" },
  lifestyle: { src: "/home/dept-lifestyle.webp", w: 290, h: 300, bg: "#f6ede6" },
  "pet-care": { src: "/home/dept-pet-care.svg", w: 300, h: 210, bg: "#e3f4f1" },
};

/** Two rows of five on desktop: nine departments and the "all products" tile. */
const MAX_TILES = 9;
const MAX_CHIPS = 13;

/** "1,000+": the live product count, rounded down; null while it is unknown or too small to boast about. */
function roundedCount(n: number): string | null {
  if (n < 100) return null;
  const step = n >= 1000 ? 1000 : 100;
  return `${(Math.floor(n / step) * step).toLocaleString("en-US")}+`;
}

/** The biggest product types of each department in turn, so no single department fills the row. */
function popularTypes(departments: Department[]) {
  const ranked = departments.map((d) =>
    d.sections
      .flatMap((s) =>
        s.types.map((t, i) => ({ t, n: s.typeCounts[i] ?? 0, href: catalogHref({ dept: d.slug, g: s.slug, type: t }) })),
      )
      .sort((x, y) => y.n - x.n),
  );
  const longest = Math.max(0, ...ranked.map((r) => r.length));
  return Array.from({ length: longest }, (_, i) => ranked.flatMap((r) => r[i] ?? []))
    .flat()
    .filter((x, i, all) => all.findIndex((y) => y.t === x.t) === i)
    .slice(0, MAX_CHIPS);
}

/** "Jackets & coats, jeans, dresses and more": the department's biggest live product types. */
function typesLine(d: Department | undefined): string {
  const top = (d?.sections ?? [])
    .flatMap((s) => s.types.map((t, i) => ({ t, n: s.typeCounts[i] ?? 0 })))
    .sort((a, b) => b.n - a.n)
    .map((x) => x.t.toLowerCase())
    .filter((t, i, all) => all.indexOf(t) === i)
    .slice(0, 4);
  if (top.length < 2) return "Browse the full range";
  const line = `${top.join(", ")} and more`;
  return line[0].toUpperCase() + line.slice(1);
}

/** Shop by department (FR-ST-01/02): only departments with live products. Null while they load. */
export function HomeDepartments({ departments }: { departments: Department[] | null }) {
  if (departments?.length === 0) return null;
  const clothing = departments?.find((d) => d.slug === "clothing");
  // Departments with art come first, so one without never pushes a finished tile out of the grid.
  const tiles = departments
    ?.filter((d) => d !== clothing)
    .sort((a, b) => Number(b.slug in ART) - Number(a.slug in ART))
    .slice(0, MAX_TILES);
  const count = roundedCount((departments ?? []).reduce((n, d) => n + d.productCount, 0));
  const chips = departments ? popularTypes(departments) : [];
  // The last tile takes the rest of its row, whatever the number of departments.
  const n = tiles?.length ?? MAX_TILES;
  const span = { "--span-d": 5 - (n % 5), "--span-m": 2 - (n % 2) } as React.CSSProperties;

  return (
    <section aria-busy={!departments} data-note="FR-ST-01/02 · Shop by category">
      <HomeSectionHead
        title="Shop by department"
        subtitle={count ? `${count} products, one store` : "Everything in one store"}
        href="/catalog"
      />
      <div className={`ec-bento${departments && !clothing ? " no-lead" : ""}`}>
        {(clothing || !departments) && (
          <Link href={catalogHref({ dept: "clothing" })} className="ec-lead">
            <div>
              <b>Clothing</b>
              {departments ? <span>{typesLine(clothing)}</span> : <span className="ec-sk is-dark" aria-hidden="true" />}
              <em>
                Shop clothing <DayloraIcon name="ec-arrow" />
              </em>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- static asset, already sized */}
            <img src="/home/clothing-dress.webp" alt="" width={213} height={300} loading="lazy" decoding="async" className="ec-lead-1" />
            {/* eslint-disable-next-line @next/next/no-img-element -- static asset, already sized */}
            <img src="/home/clothing-shirt.webp" alt="" width={296} height={300} loading="lazy" decoding="async" className="ec-lead-2" />
          </Link>
        )}
        <div className="ec-dep">
          {tiles
            ? tiles.map((d) => {
                const art = ART[d.slug];
                return (
                  <Link key={d.slug} href={catalogHref({ dept: d.slug })} style={{ "--c": art?.bg ?? "#eef7f2" } as React.CSSProperties}>
                    <span className="ec-dep-art">
                      {art ? (
                        // eslint-disable-next-line @next/next/no-img-element -- static asset, already sized
                        <img src={art.src} alt="" width={art.w} height={art.h} loading="lazy" decoding="async" />
                      ) : (
                        <DayloraIcon name={d.icon} />
                      )}
                    </span>
                    <span className="ec-dep-name">
                      <span>
                        {d.name} <DayloraIcon name="ec-arrow" />
                      </span>
                    </span>
                  </Link>
                );
              })
            : Array.from({ length: MAX_TILES }, (_, i) => (
                <span key={i} className="ec-dep-skel" aria-hidden="true">
                  <span className="ec-sk" />
                  <span className="ec-sk" />
                </span>
              ))}
          <Link href="/catalog" className="ec-dep-all" style={span}>
            {count && <b>{count}</b>}
            <span>
              See all products <DayloraIcon name="ec-arrow" />
            </span>
          </Link>
        </div>
      </div>
      {(chips.length > 0 || !departments) && (
        <nav className="ec-chips" aria-label="Product types">
          <b>Browse</b>
          {!departments && Array.from({ length: MAX_CHIPS }, (_, i) => <span key={i} className="ec-sk" aria-hidden="true" />)}
          {chips.map((c) => (
            <Link key={c.href} href={c.href}>
              {c.t}
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}
