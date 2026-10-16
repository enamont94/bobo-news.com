import type { CategorySlug } from "./types";

export const routes = {
  home: "/",
  actualites: "/actualites",
  search: "/search",
  podcasts: "/podcasts",
  category: (slug: CategorySlug) => `/${slug}`,
  article: (slug: string) => `/articles/${slug}`,
};
