import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { Bebas_Neue, Geist, Geist_Mono } from "next/font/google";
import { ProgressSync } from "@/components/auth/progress-sync";
import { HeaderFallback, HeaderSession } from "@/components/layout/header-actions";
import { SiteChrome } from "@/components/layout/site-chrome";
import { SiteFooter } from "@/components/layout/site-footer";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "HackLynx",
    template: "%s · HackLynx",
  },
  description:
    "Identify skill gaps, practice the work of a cybersecurity role, and demonstrate those abilities.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full overflow-x-clip antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col overflow-x-clip bg-background font-sans text-foreground">
        <SiteChrome
          header={
            <header className="sticky top-0 z-40 border-b border-line bg-surface">
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
              >
                Skip to content
              </a>
              <Suspense fallback={<HeaderFallback />}>
                <HeaderSession />
              </Suspense>
            </header>
          }
          footer={<SiteFooter />}
        >
          {children}
          <ProgressSync />
        </SiteChrome>
        <Analytics />
      </body>
    </html>
  );
}
