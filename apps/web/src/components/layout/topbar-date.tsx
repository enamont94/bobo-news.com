"use client";

import { useEffect, useState } from "react";

const formatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

export function TopbarDate() {
  const [dateLabel, setDateLabel] = useState(() => formatter.format(new Date()));

  useEffect(() => {
    const updateDate = () => setDateLabel(formatter.format(new Date()));

    updateDate();
    const intervalId = window.setInterval(updateDate, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  return <span suppressHydrationWarning>Paris, {dateLabel}</span>;
}
