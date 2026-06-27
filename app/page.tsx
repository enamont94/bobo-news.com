import {
  ArticleRail,
  BottomNavigation,
  BreakingNews,
  CategoryShowcase,
  EditorialFooter,
  HeroNews,
  LatestNewsGrid,
  MagazineSection,
  MediaNavbar,
  Newsletter,
  PodcastSection,
  VideoSection,
} from "@/components/news-home";
import { getHomepageEditorialFromGoogleNews } from "@/lib/editorial-service";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function HomePage() {
  const editorial = await getHomepageEditorialFromGoogleNews();

  if (!editorial.hero) {
    return (
      <div className="media-page">
        <MediaNavbar />
        <main className="media-shell media-empty-state" id="main-content">
          <h1>Bobo News</h1>
          <p>La redaction prepare les prochains articles. Revenez dans quelques minutes.</p>
        </main>
        <EditorialFooter />
        <BottomNavigation />
      </div>
    );
  }

  return (
    <div className="media-page">
      <MediaNavbar />
      <main className="ed-main" id="main-content">
        <HeroNews article={editorial.hero} secondary={editorial.secondary} />
        <BreakingNews items={editorial.breaking} />
        <ArticleRail kicker="Top Stories" title="Les sujets qui comptent" articles={editorial.trending} />
        <LatestNewsGrid articles={editorial.latest} />
        <CategoryShowcase categories={editorial.categories} />
        <MagazineSection kicker="Selection" title="Editor's Picks" articles={editorial.editorsPicks} />
        <VideoSection articles={editorial.videos} />
        <PodcastSection />
        <Newsletter />
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </div>
  );
}
