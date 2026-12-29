import React from "react";
import Link from "next/link";
import { DayloraIcon } from "../DayloraIcons";

interface HomeSectionHeadProps {
  title: string;
  subtitle: string;
  /** Leave out when there is no fuller listing to open. */
  href?: string;
  linkText?: string;
}

/** Section title, one supporting line, and a link to the full listing. */
export function HomeSectionHead({ title, subtitle, href, linkText = "View all" }: HomeSectionHeadProps) {
  return (
    <div className="ec-sh">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {href && (
        <Link href={href}>
          <span>
            {linkText}
            {linkText === "View all" && <span className="sr-only"> {title.toLowerCase()}</span>}
          </span>
          <DayloraIcon name="ec-arrow" />
        </Link>
      )}
    </div>
  );
}
