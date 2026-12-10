export interface NaamaAkshara {
  en: string;
  dev: string;
  label: string;
}

type PadaSyllables = readonly [
  readonly [string, string],
  readonly [string, string],
  readonly [string, string],
  readonly [string, string],
];

// 27 Nakshatras (0 = Ashwini .. 26 = Revati) x 4 Padas [English, Devanagari]
const NAKSHATRA_NAAMA_AKSHARAS: readonly PadaSyllables[] = [
  [["Chu", "चु"], ["Che", "चे"], ["Cho", "चो"], ["La", "ला"]], // 0: Ashwini
  [["Lee", "ली"], ["Lu", "लू"], ["Le", "ले"], ["Lo", "लो"]], // 1: Bharani
  [["A", "अ"], ["Ee", "ई"], ["U", "उ"], ["E", "ए"]], // 2: Krittika
  [["O", "ओ"], ["Va", "वा"], ["Vi", "वी"], ["Vu", "वु"]], // 3: Rohini
  [["Ve", "वे"], ["Vo", "वो"], ["Ka", "का"], ["Ki", "की"]], // 4: Mrigashira
  [["Ku", "कु"], ["Gha", "घ"], ["Nga", "ङ"], ["Chha", "छ"]], // 5: Ardra
  [["Ke", "के"], ["Ko", "को"], ["Ha", "हा"], ["Hi", "ही"]], // 6: Punarvasu
  [["Hu", "हु"], ["He", "हे"], ["Ho", "हो"], ["Da", "डा"]], // 7: Pushya
  [["Di", "डी"], ["Du", "डू"], ["De", "डे"], ["Do", "डो"]], // 8: Ashlesha
  [["Ma", "मा"], ["Mi", "मी"], ["Mu", "मू"], ["Me", "मे"]], // 9: Magha
  [["Mo", "मो"], ["Ta", "टा"], ["Ti", "टी"], ["Tu", "टू"]], // 10: Purva Phalguni
  [["Te", "टे"], ["To", "टो"], ["Pa", "पा"], ["Pi", "पी"]], // 11: Uttara Phalguni
  [["Pu", "पू"], ["Sha", "ष"], ["Na", "ण"], ["Tha", "ठ"]], // 12: Hasta
  [["Pe", "पे"], ["Po", "पो"], ["Ra", "रा"], ["Ri", "री"]], // 13: Chitra
  [["Ru", "रू"], ["Re", "रे"], ["Ro", "रो"], ["Ta", "ता"]], // 14: Swati
  [["Ti", "ती"], ["Tu", "तू"], ["Te", "ते"], ["To", "तो"]], // 15: Vishakha
  [["Na", "ना"], ["Ni", "नी"], ["Nu", "नू"], ["Ne", "ने"]], // 16: Anuradha
  [["No", "नो"], ["Ya", "या"], ["Yi", "यी"], ["Yu", "यू"]], // 17: Jyeshtha
  [["Ye", "ये"], ["Yo", "यो"], ["Bha", "भा"], ["Bhi", "भी"]], // 18: Mula
  [["Bhu", "भू"], ["Dha", "धा"], ["Pha", "फा"], ["Dha", "ढा"]], // 19: Purva Ashadha
  [["Bhe", "भे"], ["Bho", "भो"], ["Ja", "जा"], ["Ji", "जी"]], // 20: Uttara Ashadha
  [["Khi", "खी"], ["Khu", "खू"], ["Khe", "खे"], ["Kho", "खो"]], // 21: Shravana
  [["Ga", "गा"], ["Gi", "गी"], ["Gu", "गू"], ["Ge", "गे"]], // 22: Dhanishta
  [["Go", "गो"], ["Sa", "सा"], ["Si", "सी"], ["Su", "सू"]], // 23: Shatabhisha
  [["Se", "से"], ["So", "सो"], ["Da", "दा"], ["Di", "दी"]], // 24: Purva Bhadrapada
  [["Du", "दू"], ["Tha", "थ"], ["Jha", "झ"], ["Nya", "ञ"]], // 25: Uttara Bhadrapada
  [["De", "दे"], ["Do", "दो"], ["Cha", "चा"], ["Chi", "ची"]], // 26: Revati
];

/**
 * Returns the Naama Nakshatra starting syllable (Avakahada Chakra) for a
 * 1-based Nakshatra index (1..27, matching BirthPanchanga.nakshatra.index)
 * and 1-based Pada (1..4).
 */
export function getNaamaAkshara(nakshatraIndex: number, pada: number): NaamaAkshara | null {
  const row = NAKSHATRA_NAAMA_AKSHARAS[nakshatraIndex - 1];
  if (!row) return null;
  const pair = row[pada - 1];
  if (!pair) return null;
  return {
    en: pair[0],
    dev: pair[1],
    label: `${pair[0]} | ${pair[1]}`,
  };
}
