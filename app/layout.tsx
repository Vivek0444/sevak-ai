import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { BottomNav } from '@/components/BottomNav';
import { NativeShell } from '@/components/NativeShell';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'SEVAK — Transparent Governance Platform',
  description:
    'Report civic issues, track them in real time, and see exactly what your Nagar Sevak is doing about it.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#003580',
};

// Runs before the page draws: marks the Android app (Capacitor serves it from https://localhost)
// so CSS can hide website-only parts such as the footer without a flash.
const markNativeApp = `if ((window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) || (location.protocol === 'https:' && location.hostname === 'localhost')) document.documentElement.classList.add('native');`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: markNativeApp }} />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <div className="relative mx-auto min-h-screen w-full max-w-[480px] bg-bg shadow-[0_0_48px_rgba(0,20,60,0.14)]">
          {children}
          <BottomNav />
          <NativeShell />
        </div>
      </body>
    </html>
  );
}
