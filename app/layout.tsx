import type { Metadata } from "next";
import { IBM_Plex_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plex",
  weight: ["400", "500", "600", "700"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-serif",
  weight: "400",
  style: ["normal", "italic"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://bobo-news.com";

export const metadata: Metadata = {
  title: {
    default: "Bobo News — L'actualité essentielle",
    template: "%s | Bobo News",
  },
  description:
    "Média numérique français premium. Tech, IA, Business, Politique, Science et Culture — sourcé, vérifié, lisible.",
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    shortcut: "/favicon.ico",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "Bobo News — L'actualité essentielle",
    description: "Média numérique français premium. Tech, IA, Business, Politique, Science et Culture.",
    type: "website",
    locale: "fr_FR",
    siteName: "Bobo News",
    images: [{ url: "/web-app-manifest-512x512.png", width: 512, height: 512, alt: "Bobo News" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bobo News — L'actualité essentielle",
    description: "Média numérique français premium.",
    images: ["/web-app-manifest-512x512.png"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${plexSans.variable} ${instrumentSerif.variable}`}>
      <body className="font-sans antialiased">
        <a
          className="fixed top-3 left-3 z-[200] -translate-y-20 rounded-full bg-[#0F172A] px-4 py-2 text-sm font-bold text-white transition focus:translate-y-0"
          href="#main-content"
        >
          Aller au contenu principal
        </a>
        {children}
      </body>
    </html>
  );
}
