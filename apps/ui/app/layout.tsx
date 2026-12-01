import { RecheckTracker } from "@/components/learn/recheck-tracker";
import { ImportJobTracker } from "@/components/admin/import-job-tracker";
import { ExamImportTracker } from "@/components/admin/exam-import-tracker";
import { TranscriptTracker } from "@/components/transcript-tracker";
import { MaziiSyncTracker } from "@/components/admin/mazii-sync-tracker";
import { ExampleJobTracker } from "@/components/learn/example-job-tracker";
import type { Metadata } from "next";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ClientIpv4Reporter } from "@/components/client-ipv4-reporter";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { themeInitScript } from "@/components/theme-toggle";
import { siteConfig } from "./site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/**
 * Default (site-wide) metadata. Per-page overrides live on each public page.
 * `metadataBase`/canonical are only meaningful once the production domain is
 * decided, so they stay unset here (spec §17.3).
 */
export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name} — Học tiếng Nhật`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.defaultDescription,
  applicationName: siteConfig.applicationName,
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: siteConfig.locale,
    title: `${siteConfig.name} — Học tiếng Nhật`,
    description: siteConfig.defaultDescription,
    // No canonical/OG base URL until the production domain is chosen.
  },
  robots: {
    index: true,
    follow: true,
  },
  // Installed to the iOS home screen (Safari → "Thêm vào MH chính"), the app
  // opens full-screen. The manifest (app/manifest.ts) covers Android/Chrome.
  appleWebApp: {
    capable: true,
    title: siteConfig.name,
    statusBarStyle: "default",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Status-bar color; kept in sync with the light/dark theme by themeInitScript + ThemeToggle. */}
        <meta name="theme-color" content="#ffffff" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* PWA manifest with cookies, so it passes ngrok's warning page (app/app.webmanifest/route.ts). */}
        <link rel="manifest" href="/app.webmanifest" crossOrigin="use-credentials" />
      </head>
      {/* suppressHydrationWarning: extensions (e.g. Grammarly) inject attributes into <body> before hydration. */}
      <body suppressHydrationWarning className="flex min-h-full flex-col bg-[var(--background)] font-sans text-[var(--foreground)]">
        <SiteHeader />
        <main className="flex flex-1 flex-col">{children}</main>
        <ClientIpv4Reporter />
        <ServiceWorkerRegister />
        {/* The dock lets clicks through; only the cards / minimized pills catch them. */}
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2">
          <ImportJobTracker />
          <ExamImportTracker />
          <MaziiSyncTracker />
          <RecheckTracker />
          <ExampleJobTracker />
          <TranscriptTracker />
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
