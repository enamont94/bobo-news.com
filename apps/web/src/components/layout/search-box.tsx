import { Search } from "lucide-react";

export function SearchBox() {
  return (
    <form action="/search" className="relative w-full max-w-80" role="search">
      <label className="sr-only" htmlFor="site-search">
        Rechercher
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        placeholder="Rechercher…"
        autoComplete="off"
        enterKeyHint="search"
        className="h-11 w-full border border-neutral-300 bg-neutral-50 pl-4 pr-10 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
      />
      <Search aria-hidden="true" className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-800" />
    </form>
  );
}
