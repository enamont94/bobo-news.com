export type WikimediaImageResult = {
  url: string;
  sourceUrl: string;
  artist: string;
  license: string;
  licenseUrl: string;
  title: string;
  description: string;
};

export async function searchWikimediaCommons(query: string, limit = 5): Promise<WikimediaImageResult[]> {
  const endpoint = new URL("https://commons.wikimedia.org/w/api.php");
  endpoint.searchParams.set("action", "query");
  endpoint.searchParams.set("generator", "search");
  endpoint.searchParams.set("gsrsearch", `filetype:bitmap ${query}`);
  endpoint.searchParams.set("gsrnamespace", "6");
  endpoint.searchParams.set("gsrlimit", String(limit));
  endpoint.searchParams.set("prop", "imageinfo");
  endpoint.searchParams.set("iiprop", "url|extmetadata");
  endpoint.searchParams.set("format", "json");

  try {
    const res = await fetch(endpoint.toString(), {
      headers: { "User-Agent": "BoboNews/1.0 (https://bobo-news.com)" }
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.query?.pages) return [];

    const results: WikimediaImageResult[] = [];
    for (const pageId of Object.keys(data.query.pages)) {
      const page = data.query.pages[pageId];
      if (!page.imageinfo || !page.imageinfo[0]) continue;
      const info = page.imageinfo[0];
      const meta = info.extmetadata || {};
      
      results.push({
        url: info.url,
        sourceUrl: info.descriptionurl,
        artist: meta.Artist?.value?.replace(/<[^>]+>/g, "") || meta.Credit?.value?.replace(/<[^>]+>/g, "") || "Unknown",
        license: meta.LicenseShortName?.value || meta.UsageTerms?.value || "Unknown",
        licenseUrl: meta.LicenseUrl?.value || info.descriptionurl,
        title: meta.ObjectName?.value?.replace(/<[^>]+>/g, "") || page.title,
        description: meta.ImageDescription?.value?.replace(/<[^>]+>/g, "") || "",
      });
    }
    return results;
  } catch (error) {
    console.error("Wikimedia search failed:", error);
    return [];
  }
}

