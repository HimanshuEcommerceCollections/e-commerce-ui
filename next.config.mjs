import { RESIZABLE_IMAGE_HOSTS } from "./src/lib/imageHosts.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Allow the designer to render these supplier photos on a same-origin canvas.
    remotePatterns: [
      { protocol: "https", hostname: "i1.ooshirts.com", port: "", pathname: "/images/lab_shirts/*", search: "" },
      // Supplier product photos, resized for the storefront cards.
      ...RESIZABLE_IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname })),
    ],
  },
};

export default nextConfig;
