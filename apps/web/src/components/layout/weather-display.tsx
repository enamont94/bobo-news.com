"use client";

import { Cloud } from "lucide-react";
import { useEffect, useState } from "react";

type WeatherData = {
  temperature: number;
  condition: string;
};

export function WeatherDisplay() {
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    async function fetchWeather() {
      try {
        const res = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=48.8566&longitude=2.3522&current=temperature_2m,weather_code&timezone=auto",
        );
        if (!res.ok) return;
        const data = await res.json();
        const temp = Math.round(data.current.temperature_2m);
        const code = data.current.weather_code;
        setWeather({ temperature: temp, condition: getConditionLabel(code) });
      } catch {
        setWeather(null);
      }
    }

    fetchWeather();
  }, []);

  if (!weather) return null;

  return (
    <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 md:flex">
      <Cloud aria-hidden="true" className="h-5 w-5" />
      <span>{weather.temperature}°C</span>
    </div>
  );
}

function getConditionLabel(code: number): string {
  if (code === 0) return "Dégagé";
  if (code <= 3) return "Nuageux";
  if (code <= 48) return "Brouillard";
  if (code <= 57) return "Bruine";
  if (code <= 67) return "Pluie";
  if (code <= 77) return "Neige";
  if (code <= 82) return "Averses";
  if (code <= 86) return "Giboulées";
  return "Orage";
}
