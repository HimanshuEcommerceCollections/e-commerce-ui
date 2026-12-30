import { RESIZABLE_IMAGE_HOSTS } from "./src/lib/imageHosts.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Every image, width and re-check is a billed transformation on Vercel. Supplier photos don't
    // change at the same URL, so keep each result for 30 days.
    minimumCacheTTL: 2592000,
    // 128: thumbnails. 384 and 640: product cards at 1x and on high-density screens.
    // 1200: the print designer's mockups (PersonalizeDesigner), which need this exact width.
    imageSizes: [128, 384],
    deviceSizes: [640, 1200],
    // Allow the designer to render these supplier photos on a same-origin canvas.
    remotePatterns: [
      { protocol: "https", hostname: "i1.ooshirts.com", port: "", pathname: "/images/lab_shirts/*", search: "" },
      // Supplier product photos, resized for the storefront cards.
      ...RESIZABLE_IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname })),
    ],
  },
};

export default nextConfig;
