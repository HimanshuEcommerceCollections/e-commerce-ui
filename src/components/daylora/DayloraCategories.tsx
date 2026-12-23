"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DayloraIcon } from "./DayloraIcons";
import { catalogHref, type Department } from "./shop/departments";

/**
 * Shop by department (FR-ST-01/02): the departments with live products, in one
 * row that swipes when they don't all fit. Null while they load.
 */
export function DayloraCategories({ departments }: { departments: Department[] | null }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ prev: false, next: false });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setMore({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, departments]);

  const move = (dir: 1 | -1) => {
    const el = row.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  if (departments?.length === 0) return null;
  return (
    <section className="section" data-note="FR-ST-01/02 · Shop by category">
      <div className="daylora-container">
        <div className="section-head">
          <h2 className="t-h2">Shop by department</h2>
          <Link href="/catalog" className="link">
            View all <DayloraIcon name="arrow" />
          </Link>
        </div>
        <div className="cat-row">
          {more.prev && (
            <button type="button" className="cat-nav prev" aria-label="Previous departments" onClick={() => move(-1)}>
              <DayloraIcon name="arrow" />
            </button>
          )}
          <div className="cat-grid" id="catGrid" ref={row} onScroll={measure}>
            {departments
              ? departments.map((d) => (
                  <Link key={d.slug} href={catalogHref({ dept: d.slug })} className="cat">
                    <span className="cat-img">
                      <DayloraIcon name={d.icon} />
                    </span>
                    {d.name}
                  </Link>
                ))
              : Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className="cat" aria-hidden="true">
                    <span className="cat-img" />
                    &nbsp;
                  </span>
                ))}
          </div>
          {more.next && (
            <button type="button" className="cat-nav next" aria-label="More departments" onClick={() => move(1)}>
              <DayloraIcon name="arrow" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
