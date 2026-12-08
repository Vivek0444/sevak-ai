const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = (phase) => ({
  // Static export: the whole site becomes plain HTML/JS in ./out, which the Android app
  // (Capacitor) bundles. All data is fetched from Supabase in the browser.
  output: 'export',
  // The dev server gets its own folder so `npm run build` / `build:apk` can run while
  // `npm run dev` is open without wiping the dev server's files (which broke every page's JS).
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
});
