import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { JourneyProvider } from "@/components/journey/journey-provider";
import { HeaderFallback, HeaderSession } from "@/components/layout/header-actions";
import { SiteFooter } from "@/components/layout/site-footer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CyberDrill",
    template: "%s · CyberDrill",
  },
  description:
    "Identify skill gaps, practice the work of a cybersecurity role, and demonstrate those abilities.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full overflow-x-clip scheme-light antialiased`}
    >
      <body className="flex min-h-full flex-col overflow-x-clip bg-background font-sans text-foreground">
        <JourneyProvider>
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
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            {children}
          </main>
          <SiteFooter />
        </JourneyProvider>
      </body>
    </html>
  );
}
