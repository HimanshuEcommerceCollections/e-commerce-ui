import type { Metadata } from "next";
import { DayloraHomePage } from "@/components/daylora/DayloraHomePage";

export const metadata: Metadata = {
  title: "Ecommerce Collections — Everything you need, every day",
  description:
    "Everyday essentials — clothing, electronics, home, beauty and more — at prices that make sense. Free shipping on orders $35+ and free 30-day returns.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return <DayloraHomePage />;
}
