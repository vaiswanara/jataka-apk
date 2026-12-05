export const NAKSHATRAS = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
export const PADAS = [1, 2, 3, 4];
export const TARA_NAMES = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"];
export const NAIDHANA_TARA = 7;
export const FAVORABLE_TARAS = [2, 4, 6, 8, 9];
export const FAVORABLE_CHANDRA_POSITIONS = [1, 3, 6, 7, 10, 11];
export const FAVORABLE_GURU_POSITIONS = [2, 5, 7, 9, 11];

export function positionFromBirthRashi(rashi: number, birthRashi: number) {
  return ((rashi - birthRashi + 12) % 12) + 1;
}

export type BalaPerson = { nakshatra: string; pada: number | ""; lagna?: number | "" };
export const emptyBalaPerson = (): BalaPerson => ({ nakshatra: "", pada: "", lagna: "" });

export function calculatePersonBala(person: BalaPerson, currentNakshatra: number, currentMoonSign: number) {
  if (!person.nakshatra || !person.pada) return null;
  const birthNakshatra = NAKSHATRAS.indexOf(person.nakshatra);
  if (birthNakshatra < 0) return null;
  const birthSign = Math.floor((birthNakshatra * 4 + person.pada - 1) / 9);
  const taraNumber = ((currentNakshatra - birthNakshatra + 26) % 27) + 1;
  const taraIndex = (taraNumber - 1) % 9;
  const chandraNumber = positionFromBirthRashi(currentMoonSign, birthSign);
  const chandraGood = FAVORABLE_CHANDRA_POSITIONS.includes(chandraNumber);
  return { birthSign, taraNumber, taraName: TARA_NAMES[taraIndex], taraGood: FAVORABLE_TARAS.includes(taraIndex + 1), chandraNumber, chandraGood };
}

export type PersonBalaResult = NonNullable<ReturnType<typeof calculatePersonBala>>;
