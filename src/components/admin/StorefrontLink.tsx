import type { AdminProductRow } from "@/types/api/admin.types";
import { Icon } from "./ui";

export function StorefrontLink({ product }: { product: AdminProductRow }) {
  if (!product.storefrontSlug) return null;
  return (
    <a
      className="storefront-link"
      href={`/product/${encodeURIComponent(product.storefrontSlug)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View on Store: ${product.name} (opens in a new tab)`}
      onClick={(event) => event.stopPropagation()}
    >
      View on Store <Icon name="ext" size={14} />
    </a>
  );
}
