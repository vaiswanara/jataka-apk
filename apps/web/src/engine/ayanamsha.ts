export type AyanamshaMode = 0 | 1 | 2 | 3 | 5 | 7 | 8 | 27;

export const AYANAMSHAS: ReadonlyArray<{ value: AyanamshaMode; label: string }> = [
  { value: 1, label: "Lahiri (Chitrapaksha)" },
  { value: 3, label: "Raman" },
  { value: 5, label: "Krishnamurti" },
  { value: 27, label: "True Chitrapaksha" },
  { value: 0, label: "Fagan-Bradley" },
  { value: 2, label: "De Luce" },
  { value: 7, label: "Yukteshwar" },
  { value: 8, label: "J.N. Bhasin" },
];
