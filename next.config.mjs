/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Allow the designer to render these supplier photos on a same-origin canvas.
    remotePatterns: [
      { protocol: "https", hostname: "i1.ooshirts.com", port: "", pathname: "/images/lab_shirts/*", search: "" },
    ],
  },
};

export default nextConfig;
