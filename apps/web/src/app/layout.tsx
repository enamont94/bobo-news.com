import type { Metadata, Viewport } from "next";
import { getLiveSocialAccounts } from "@/services/social.service";
import { Geist, Geist_Mono } from "next/font/google";
import { CookieBanner } from "@/components/consent/cookie-banner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_NAME = "Bobo News";
const SITE_TAGLINE = "Le média pour tous";
const SITE_DESCRIPTION = "L'actualité essentielle, fiable et indépendante.";
const SITE_URL = "https://bobo-news.com";

// viewport-fit=cover : nécessaire pour env(safe-area-inset-*) (encoche, barre d'accueil iOS).
// Le zoom n'est jamais bloqué (accessibilité).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    template: `%s – ${SITE_NAME}`,
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  alternates: { types: { "application/rss+xml": [{ url: "/rss.xml", title: "Bobo News — derniers articles" }] } },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/partage/image?title=L%E2%80%99actualit%C3%A9%2C%20en%20clair",
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: ["/partage/image?title=L%E2%80%99actualit%C3%A9%2C%20en%20clair"],
  },
  icons: {
    icon: "/logo-mark.png",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const socialAccounts = await getLiveSocialAccounts();
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-white text-neutral-950">
        {children}
        <CookieBanner />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: SITE_NAME,
              description: SITE_DESCRIPTION,
              url: SITE_URL,
              logo: `${SITE_URL}/logo-mark.png`,
              ...(socialAccounts.length ? { sameAs: socialAccounts.map((account) => account.url) } : {}),
              contactPoint: {
                "@type": "ContactPoint",
                email: "contact@bobo-news.com",
                contactType: "customer service",
                availableLanguage: "French",
              },
              address: {
                "@type": "PostalAddress",
                addressLocality: "Paris",
                addressCountry: "FR",
              },
            }),
          }}
        />
      </body>
    </html>
  );
}
