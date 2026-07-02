import type { Dossier } from "@/lib/types";

export const dossiers: Dossier[] = [
  {
    id: "dos-001",
    title: "Immigration en France",
    description: "Décryptages, chiffres et témoignages sur un sujet au coeur du débat.",
    category: "france",
  },
  {
    id: "dos-002",
    title: "Pouvoir d'achat",
    description: "Salaires, prix, consommation : où en sont les Français ?",
    category: "france",
  },
  {
    id: "dos-003",
    title: "Transition écologique",
    description: "Energies, transports, agriculture : les défis de demain.",
    category: "science",
  },
  {
    id: "dos-004",
    title: "Grandes affaires judiciaires",
    description: "Retour sur les procès et affaires qui ont marqué la France.",
    category: "politique",
  },
];
