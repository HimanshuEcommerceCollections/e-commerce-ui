"use client";
import { usePageData } from "@/lib/pageCache";
import { searchProducts } from "./storefrontCards";

/**
 * Whether anything is on sale now, so "Today's deals" never leads to an empty
 * page. Undefined until known; true when it can't be checked.
 */
export function useHasDeals(): boolean | undefined {
  const { data, failed } = usePageData("has-deals", () =>
    searchProducts({ onSale: 1, inStock: 1, pageSize: 1 }).then((r) => r.total > 0),
  );
  return failed ? true : data;
}
