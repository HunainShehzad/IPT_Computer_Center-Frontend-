/** @type {import('next').NextConfig} */
const nextConfig = {
  // ── Local Network HMR / WebSocket fix ────────────────────────────────────
  //
  // When Next.js dev server is accessed from another device on the same Wi-Fi
  // (e.g. http://192.168.2.147:3000), the browser sends requests from a
  // different origin than localhost. By default Next.js blocks these
  // cross-origin requests to dev-only assets (including the HMR WebSocket at
  // /_next/webpack-hmr), producing:
  //
  //   WebSocket connection failed: ws://192.168.x.x:3000/_next/webpack-hmr
  //
  // `allowedDevOrigins` tells Next.js to accept WebSocket upgrades and
  // dev-asset requests from the listed origins. This is the official Next.js
  // config option for exactly this use case (introduced in Next.js 15+).
  //
  // Reference: https://nextjs.org/docs/pages/api-reference/config/next-config-js/allowedDevOrigins
  allowedDevOrigins: [
    "192.168.2.147",          // bare hostname — covers ws:// and http://
    "http://192.168.2.147:3000",
    "https://192.168.2.147:3000",
  ],
};

export default nextConfig;
