import { CalendarDays, History, PartyPopper } from "lucide-react";
import { getEphemeride } from "@/lib/ephemeride";

/**
 * Encart « Éphéméride » de l'accueil : la date du jour (heure de Paris), le saint
 * et les fêtes ou journées mondiales du jour, et un fait historique.
 * Rendu côté serveur : la page d'accueil est dynamique, l'encart suit donc la date.
 */
export function EphemerideCard() {
  const { dateLabel, saint, celebrations, fact, dayOfYear, daysLeft } = getEphemeride();

  return (
    <section className="ephemeride" aria-labelledby="ephemeride-title">
      <div className="ephemeride__date">
        <p className="ephemeride__eyebrow"><CalendarDays aria-hidden="true" /> Éphéméride</p>
        <h2 id="ephemeride-title">
          Aujourd’hui, nous sommes le <span>{dateLabel}</span>
        </h2>
        <p className="ephemeride__count">
          {dayOfYear}<sup>e</sup> jour de l’année · {daysLeft === 0 ? "dernier jour de l’année" : `encore ${daysLeft} jour${daysLeft > 1 ? "s" : ""} avant la fin de l’année`}
        </p>
      </div>

      <div className="ephemeride__block">
        <p className="ephemeride__label"><PartyPopper aria-hidden="true" /> On fête</p>
        <p className="ephemeride__saint">{saint}</p>
        {celebrations.length ? (
          <ul className="ephemeride__celebrations">
            {celebrations.map((label) => <li key={label}>{label}</li>)}
          </ul>
        ) : null}
      </div>

      <div className="ephemeride__block">
        <p className="ephemeride__label"><History aria-hidden="true" /> Ce jour-là</p>
        <p className="ephemeride__fact">
          <strong>{fact.yearLabel}</strong> — {fact.text}
        </p>
        {fact.yearsAgo > 0 ? <p className="ephemeride__ago">Il y a {fact.yearsAgo} an{fact.yearsAgo > 1 ? "s" : ""}</p> : null}
      </div>
    </section>
  );
}
