/** Remonté à chaque navigation : rejoue l'animation d'entrée de la page. */
export default function Template({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="page-enter">{children}</div>;
}
