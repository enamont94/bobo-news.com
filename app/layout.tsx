import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const mediaTitle = "BoboNews - L'info. Plus rapide. Plus fiable. Plus intelligente.";
const mediaDescription = "Suivez l'actualite essentielle avec des articles clairs, rapides et enrichis par l'IA editoriale.";

export const metadata: Metadata = {
  title: {
    default: mediaTitle,
    template: "%s | BoboNews",
  },
  description: mediaDescription,
  metadataBase: new URL("https://bobonews.local"),
  openGraph: {
    title: mediaTitle,
    description: mediaDescription,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: mediaTitle,
    description: mediaDescription,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={inter.variable}>
        <a className="skip-link" href="#main-content">
          Aller au contenu principal
        </a>
        {children}
      </body>
    </html>
  );
}
