import type { CategorySlug } from "./types";

export const routes = {
  home: "/",
  actualites: "/actualites",
  search: "/search",
  category: (slug: CategorySlug) => `/${slug}`,
  article: (slug: string) => `/articles/${slug}`,
};
