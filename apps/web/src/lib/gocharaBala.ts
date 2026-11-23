export function getGuruBala(houseFromMoon: number) {
  if ([2, 5, 7, 9, 11].includes(houseFromMoon)) return "Stable";
  if (houseFromMoon === 1 || houseFromMoon === 10) return "Partial";
  return "Not indicated";
}

export function getShaniBala(houseFromMoon: number) {
  if ([12, 1, 2].includes(houseFromMoon)) return "Sade Sati";
  if (houseFromMoon === 8) return "Ashtama Shani";
  if (houseFromMoon === 4) return "Ardhashtama Shani";
  if ([3, 6, 11].includes(houseFromMoon)) return "Favourable";
  if ([5, 7, 9, 10].includes(houseFromMoon)) return "Neutral";
  return "None of the listed conditions";
}
