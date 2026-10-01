"use client";

export function ManageCookiesButton() {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent("bobo-open-cookie-preferences"));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="text-left text-sm text-neutral-400 hover:text-white"
    >
      Gérer les cookies
    </button>
  );
}
