import { PageViewTracker } from "@/components/analytics/page-view-tracker";
import { BoboProdSponsor } from "@/components/ads/bobo-prod-sponsor";
import { MobileBottomNav } from "@/components/home/mobile-bottom-nav";
import { FlashInfoBar } from "@/components/layout/flash-info-bar";
import { LogoIntro } from "@/components/layout/logo-intro";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="public-shell flex min-h-screen flex-col">
      <LogoIntro />
      <PageViewTracker />
      <FlashInfoBar />
      <SiteHeader />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <BoboProdSponsor />
      <SiteFooter />
      <MobileBottomNav />
    </div>
  );
}
