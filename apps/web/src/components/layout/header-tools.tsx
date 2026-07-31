"use client";

import { Bell, Languages, Moon, Sun, UserRound } from "lucide-react";
import { useState } from "react";

export function HeaderTools() {
  const [dark, setDark] = useState(false);
  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("bobo-theme", next ? "dark" : "light");
    setDark(next);
  }
  return <div className="header-tools" aria-label="Outils du site"><button type="button" className="header-tool" aria-label="Changer de langue"> <Languages className="h-4 w-4" aria-hidden="true" /><span>FR</span></button><button type="button" className="header-tool" aria-label="Notifications"><Bell className="h-4 w-4" aria-hidden="true" /></button><button type="button" className="header-tool" aria-label={dark ? "Activer le thème clair" : "Activer le thème sombre"} onClick={toggleTheme}>{dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}</button><button type="button" className="header-tool" aria-label="Profil"><UserRound className="h-4 w-4" aria-hidden="true" /></button></div>;
}
