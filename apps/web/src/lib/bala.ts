export const NAKSHATRAS = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
export const PADAS = [1, 2, 3, 4];
const TARA_NAMES = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"];

export type BalaPerson = { nakshatra: string; pada: number | "" };
export const emptyBalaPerson = (): BalaPerson => ({ nakshatra: "", pada: "" });

export function calculatePersonBala(person: BalaPerson, currentNakshatra: number, currentMoonSign: number) {
  if (!person.nakshatra || !person.pada) return null;
  const birthNakshatra = NAKSHATRAS.indexOf(person.nakshatra);
  if (birthNakshatra < 0) return null;
  const birthSign = Math.floor((birthNakshatra * 4 + person.pada - 1) / 9);
  const taraNumber = ((currentNakshatra - birthNakshatra + 26) % 27) + 1;
  const taraIndex = (taraNumber - 1) % 9;
  const chandraNumber = ((currentMoonSign - birthSign + 12) % 12) + 1;
  const chandraGood = [1, 3, 6, 7, 10, 11].includes(chandraNumber);
  return { taraNumber, taraName: TARA_NAMES[taraIndex], taraGood: [1, 3, 5, 7, 8].includes(taraIndex), chandraNumber, chandraGood };
}

export type PersonBalaResult = NonNullable<ReturnType<typeof calculatePersonBala>>;
