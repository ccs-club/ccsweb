import type { Metadata } from "next";
import { Geist_Mono, Golos_Text } from "next/font/google";
import { LocaleProvider } from "./locale-provider";
import SmoothScroll from "@/components/motion/smooth-scroll";
import { PageTransitionListener } from "@/components/motion/transition-link";
import { dictionaries } from "./i18n";
import { SITE_URL } from "@/lib/site-config";
import "./globals.css";

const golosText = Golos_Text({
  variable: "--font-sans",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  // Variable, so the light display weights (450) render exactly.
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: dictionaries.en.meta.title,
  description: dictionaries.en.meta.description,
  openGraph: {
    type: "website",
    siteName: "CCS Club",
    title: dictionaries.en.meta.title,
    description: dictionaries.en.meta.description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: dictionaries.en.meta.title,
    description: dictionaries.en.meta.description,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${golosText.variable} ${geistMono.variable}`}
    >
      <body>
        <div className="background-wash" aria-hidden="true" />
        {/* Error and loading boundaries render outside each page's own
            provider, so the layout one is their locale fallback. */}
        <LocaleProvider>
          {children}
          <SmoothScroll />
          <PageTransitionListener />
        </LocaleProvider>
      </body>
    </html>
  );
}
