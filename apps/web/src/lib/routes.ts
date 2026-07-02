import type { CategorySlug } from "./types";

export const routes = {
  home: "/",
  search: "/search",
  category: (slug: CategorySlug) => `/${slug}`,
  article: (slug: string) => `/articles/${slug}`,
};
