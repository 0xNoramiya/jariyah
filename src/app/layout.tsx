import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_Arabic, IBM_Plex_Serif, Noto_Naskh_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import OfflineSupport from "@/components/offline-support";
import SiteFooter from "@/components/site-footer";
import { dirOf, localeOf } from "@/lib/constants";
import "./globals.css";

const sans = IBM_Plex_Sans({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500"],
});

const serif = IBM_Plex_Serif({
  display: "swap",
  style: ["normal", "italic"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-serif",
  weight: ["400"],
});

// The Arabic faces load when Arabic text is on the page, so readers of the
// Latin-script languages do not download them up front.
const arabicUi = IBM_Plex_Sans_Arabic({
  display: "swap",
  preload: false,
  subsets: ["arabic"],
  variable: "--font-arabic-ui",
  weight: ["400", "500"],
});

const naskh = Noto_Naskh_Arabic({
  display: "swap",
  preload: false,
  subsets: ["arabic"],
  variable: "--font-naskh",
  weight: ["400"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return {
    description: t("lead"),
    metadataBase: process.env.APP_BASE_URL ? new URL(process.env.APP_BASE_URL) : undefined,
    title: { default: "Jariyah", template: "%s · Jariyah" },
  };
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  initialScale: 1,
  // Android resizes the page when the keyboard opens, so a sheet's button stays in reach.
  interactiveWidget: "resizes-content",
  // Without this the safe-area insets used by the reader's bar and the sheets are always zero.
  viewportFit: "cover",
  width: "device-width",
  themeColor: [
    { color: "#F7F3EA", media: "(prefers-color-scheme: light)" },
    { color: "#14191B", media: "(prefers-color-scheme: dark)" },
  ],
};

const LARGE_TEXT_SCRIPT = `try{if(localStorage.getItem("jariyah.large")==="1")document.documentElement.dataset.large="true"}catch(e){}`;

// WebMCP: where the browser gives pages a way to offer tools to an assistant,
// load the bridge that offers this app's read-only ones. Other browsers fetch nothing.
const WEBMCP_SCRIPT = `try{if(document.modelContext||navigator.modelContext){var s=document.createElement("script");s.src="/api/mcp?webmcp-script";s.defer=true;document.head.appendChild(s)}}catch(e){}`;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = localeOf(await getLocale());

  return (
    <html dir={dirOf(locale)} lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LARGE_TEXT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: WEBMCP_SCRIPT }} />
        <link crossOrigin="anonymous" href="https://verses.quran.foundation" rel="preconnect" />
      </head>
      <body className={`${sans.variable} ${serif.variable} ${arabicUi.variable} ${naskh.variable} min-h-dvh`}>
        <NextIntlClientProvider>
          <div className="flex min-h-dvh flex-col">
            <div className="flex-1">{children}</div>
            <SiteFooter />
            <OfflineSupport />
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
