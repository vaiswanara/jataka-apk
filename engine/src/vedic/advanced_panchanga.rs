//! Advanced Panchanga response builder matching `horo_response.json` schema.
//!
//! Fixes the upstream anomalies present in the sample JSON:
//! - Computes true `moonrise` and `moonset` via Swiss Ephemeris (`Planet::Moon`)
//! - Keeps `dur1` (Durmuhurtha) inside the actual sunrise-to-sunset window with `item: "dur1"`
//! - Produces clean Julian Day transition arrays across the full Vedic day (`sunrise..nextdaySunrise`)

use alloc::collections::BTreeMap;
use alloc::format;
use alloc::string::{String, ToString};
use alloc::vec::Vec;
use serde::{Deserialize, Serialize};

use crate::astronomy::ayanamsha::{get_ayanamsha, tropical_to_sidereal, AyanamshaMode};
use crate::astronomy::houses::calculate_houses;
use crate::astronomy::planets::{moon_longitude, sun_longitude};
use crate::astronomy::solver::find_angle_crossing;
use crate::geo::sunrise_sunset::{
    calculate_moonrise_jd, calculate_moonset_jd, calculate_sunrise_jd, calculate_sunset_jd,
};
use crate::vedic::{karana, nakshatra, tithi, yoga};

const VARA_SHORT: [&str; 7] = ["ravi", "soma", "mangal", "budha", "guru", "shukra", "shani"];

const RASHI_NAMES: [&str; 12] = [
    "mesha", "vrishabha", "mithuna", "karka", "simha", "kanya",
    "tula", "vrischika", "dhanu", "makara", "kumbha", "meena",
];

const CHANDRA_MASA_NAMES: [&str; 12] = [
    "chaitra", "vaishakha", "jyeshtha", "ashadha", "shravana", "bhadrapada",
    "ashwina", "kartika", "margashirsha", "pausha", "magha", "phalguna",
];

const SAMVATSARA_NAMES: [&str; 60] = [
    "prabhava", "vibhava", "shukla", "pramoduta", "prajotpatti", "angirasa",
    "shrimukha", "bhava", "yuva", "dhatru", "ishvara", "bahudhanya",
    "pramadhi", "vikrama", "vrisha", "chitrabhanu", "svabhanu", "tarana",
    "parthiva", "vyaya", "sarvajit", "sarvadhari", "virodhi", "vikruti",
    "khara", "nandana", "vijaya", "jaya", "manmatha", "durmukhi",
    "hevilambi", "vilambi", "vikari", "sharvari", "plava", "shubhakrut",
    "shobhakrut", "krodhi", "vishvavasu", "parabhava", "plavanga", "kilaka",
    "saumya", "sadharana", "virodhikrut", "paridhavi", "pramadicha", "ananda",
    "rakshasa", "nala", "pingala", "kalayukti", "siddharthi", "raudri",
    "durmati", "dundubhi", "rudhirodgari", "raktakshi", "krodhana", "akshaya",
];

// Classical 30 Panchadasha Muhurtha lords (15 daytime + 15 nighttime)
const PANCHADASHA_LORDS: [&str; 30] = [
    "rudra", "ahi", "mitra", "pitri", "vasu",
    "varaha", "vishvedeva", "vidhi", "satamukhi", "puruhuta",
    "vahini", "naktankara", "varuna", "aryaman", "bhaga",
    "girisha", "ajapada", "ahirbudhnya", "pushan", "ashwin",
    "yama", "agni", "vidhatru", "chanda", "aditi",
    "jiva", "vishnu", "dyumadgdyuti", "brahma", "pavan",
];

// Indices (1-based) generally treated as inauspicious in the 30-muhurtha cycle
fn is_inauspicious_muhurtha(idx_1: u8) -> bool {
    matches!(idx_1, 1 | 2 | 4 | 11 | 12 | 15 | 21 | 22)
}

// Chaldean hora lord sequence starting from Sunday (Sun, Venus, Mercury, Moon, Saturn, Jupiter, Mars)
const HORA_SEQUENCE: [&str; 7] = [
    "surya", "shukra", "budha", "chandra", "shani", "guru", "mangal",
];

fn weekday_hora_offset(weekday: u8) -> usize {
    match weekday {
        0 => 0, // Sun
        1 => 3, // Moon
        2 => 6, // Mars
        3 => 2, // Mercury
        4 => 5, // Jupiter
        5 => 1, // Venus
        _ => 4, // Saturn
    }
}

fn normalize_deg(deg: f64) -> f64 {
    let mut d = deg % 360.0;
    if d < 0.0 {
        d += 360.0;
    }
    d
}

fn sidereal_sun(jd: f64, mode: AyanamshaMode) -> f64 {
    tropical_to_sidereal(sun_longitude(jd), get_ayanamsha(mode, jd))
}

fn sidereal_moon(jd: f64, mode: AyanamshaMode) -> f64 {
    tropical_to_sidereal(moon_longitude(jd), get_ayanamsha(mode, jd))
}

fn moon_sun_diff(jd: f64) -> f64 {
    normalize_deg(moon_longitude(jd) - sun_longitude(jd))
}

fn format_tithi_code(tithi_idx_1: u8) -> String {
    if tithi_idx_1 <= 15 {
        format!("s{}", tithi_idx_1)
    } else {
        format!("k{}", tithi_idx_1 - 15)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotPanchanga {
    pub jd: f64,
    pub vaara: String,
    pub tithi: String,
    pub nakshatra: String,
    pub pada: String,
    pub yoga: String,
    pub karana: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PanchangaSummary {
    pub jd: f64,
    pub tz_offset: f64,
    pub saka_samvat: String,
    pub kali_year: i32,
    pub ayana: String,
    pub ritu: String,
    pub surya_masa: String,
    pub chandra_masa: String,
    pub is_adhika_masa: bool,
    pub masa_adhipati: String,
    pub sunrise: f64,
    pub sunset: f64,
    pub moonrise: f64,
    pub moonset: f64,
    pub nextday_sunrise: f64,
    pub dinamana: f64,
    pub ratrimana: f64,
    pub prev_new_moon_epoch: f64,
    pub next_new_moon_epoch: f64,
    pub sunrise_panchanga: SnapshotPanchanga,
    pub epoch_panchanga: SnapshotPanchanga,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemEndTime {
    pub item: String,
    pub end_time: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MuhurthaWindow {
    pub item: String,
    pub start_time: f64,
    pub end_time: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PanchaDashaMuhurthaEntry {
    pub index: u8,
    pub is_in_auspicious: bool,
    pub startjd: f64,
    pub endjd: f64,
    pub lord: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HoraEntry {
    pub index: u8,
    pub startjd: f64,
    pub endjd: f64,
    pub lord: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdvancedPanchangaJson {
    pub panchanga: PanchangaSummary,
    pub tithi_with_end_times: Vec<ItemEndTime>,
    pub nakshatra_with_end_times: Vec<ItemEndTime>,
    pub yoga_with_end_times: Vec<ItemEndTime>,
    pub karana_with_end_times: Vec<ItemEndTime>,
    pub ascendant_changes: Vec<ItemEndTime>,
    pub muhurthas: BTreeMap<String, MuhurthaWindow>,
    pub pancha_dasha_muhurtha: Vec<PanchaDashaMuhurthaEntry>,
    pub equal_hora_sequence: Vec<HoraEntry>,
    pub unequal_hora_sequence: Vec<HoraEntry>,
}

fn snapshot_at(jd: f64, sunrise_jd: f64, mode: AyanamshaMode) -> SnapshotPanchanga {
    let eff_jd = if jd < sunrise_jd { jd - 1.0 } else { jd };
    let weekday = ((eff_jd + 1.5).floor() as i64).rem_euclid(7) as usize;
    let t = tithi::calculate_tithi(jd);
    let n = nakshatra::calculate_nakshatra(jd, mode);
    let y = yoga::calculate_yoga(jd, mode);
    let k = karana::calculate_karana(jd);

    SnapshotPanchanga {
        jd,
        vaara: VARA_SHORT[weekday].to_string(),
        tithi: format_tithi_code(t.index),
        nakshatra: n.name.to_lowercase().replace(' ', ""),
        pada: format!("p{}", n.pada),
        yoga: y.name.to_lowercase().replace(' ', ""),
        karana: k.name.to_lowercase().replace(' ', ""),
    }
}

fn find_new_moon_before(jd: f64) -> f64 {
    let diff = moon_sun_diff(jd);
    let approx_days_since = diff / 12.190749;
    let start = jd - approx_days_since - 2.0;
    let end = jd + 0.1;
    find_angle_crossing(moon_sun_diff, start, end, 0.0).unwrap_or(jd - approx_days_since)
}

fn find_new_moon_after(jd: f64) -> f64 {
    let diff = moon_sun_diff(jd);
    let approx_days_until = (360.0 - diff) / 12.190749;
    let start = jd + 0.01;
    let end = jd + approx_days_until + 2.0;
    find_angle_crossing(moon_sun_diff, start, end, 360.0).unwrap_or(jd + approx_days_until)
}

fn collect_tithis(sunrise_jd: f64, next_sunrise_jd: f64) -> Vec<ItemEndTime> {
    let mut out = Vec::new();
    let mut cur = sunrise_jd;
    for _ in 0..3 {
        let info = tithi::calculate_tithi(cur);
        let end = tithi::tithi_end_time(cur);
        out.push(ItemEndTime {
            item: format_tithi_code(info.index),
            end_time: end,
        });
        if end >= next_sunrise_jd || end <= cur {
            break;
        }
        cur = end + 1e-4;
    }
    out
}

fn collect_nakshatra_padas(
    sunrise_jd: f64,
    next_sunrise_jd: f64,
    mode: AyanamshaMode,
) -> Vec<ItemEndTime> {
    let mut out = Vec::new();
    let pada_span = 360.0 / 108.0; // 3°20' per pada
    let mut cur = sunrise_jd;
    for _ in 0..6 {
        let moon_sid = sidereal_moon(cur, mode);
        let abs_pada_0 = (moon_sid / pada_span).floor() as u32;
        let nak_idx = (abs_pada_0 / 4) + 1;
        let pada_idx = (abs_pada_0 % 4) + 1;
        let target = ((abs_pada_0 + 1) as f64) * pada_span;

        let end = find_angle_crossing(
            |t| sidereal_moon(t, mode),
            cur,
            cur + 0.6,
            target,
        )
        .unwrap_or(next_sunrise_jd);

        out.push(ItemEndTime {
            item: format!("{},{}", nak_idx, pada_idx),
            end_time: end,
        });
        if end >= next_sunrise_jd || end <= cur {
            break;
        }
        cur = end + 1e-4;
    }
    out
}

fn collect_yogas(sunrise_jd: f64, next_sunrise_jd: f64, mode: AyanamshaMode) -> Vec<ItemEndTime> {
    let mut out = Vec::new();
    let yoga_span = 360.0 / 27.0;
    let mut cur = sunrise_jd;
    for _ in 0..3 {
        let info = yoga::calculate_yoga(cur, mode);
        let target_angle = (info.index as f64) * yoga_span;
        let end = find_angle_crossing(
            |t| normalize_deg(sidereal_sun(t, mode) + sidereal_moon(t, mode)),
            cur,
            cur + 1.25,
            target_angle,
        )
        .unwrap_or(next_sunrise_jd);
        out.push(ItemEndTime {
            item: info.name.to_lowercase().replace(' ', ""),
            end_time: end,
        });
        if end >= next_sunrise_jd || end <= cur + 1e-4 {
            break;
        }
        cur = end + 1e-3;
    }
    out
}

fn collect_karanas(sunrise_jd: f64, next_sunrise_jd: f64) -> Vec<ItemEndTime> {
    let mut out = Vec::new();
    let mut cur = sunrise_jd;
    for _ in 0..4 {
        let info = karana::calculate_karana(cur);
        let end = karana::karana_end_time(cur);
        out.push(ItemEndTime {
            item: info.name.to_lowercase().replace(' ', ""),
            end_time: end,
        });
        if end >= next_sunrise_jd || end <= cur {
            break;
        }
        cur = end + 1e-4;
    }
    out
}

fn collect_ascendant_changes(
    sunrise_jd: f64,
    next_sunrise_jd: f64,
    lat: f64,
    lon: f64,
    mode: AyanamshaMode,
) -> Vec<ItemEndTime> {
    let mut out = Vec::new();
    let mut cur = sunrise_jd;
    let asc_fn = |t: f64| -> f64 {
        calculate_houses(t, lat, lon, 'E', Some(mode))
            .map(|h| normalize_deg(h.ascendant))
            .unwrap_or(0.0)
    };

    for _ in 0..12 {
        let cur_asc = asc_fn(cur);
        let r_idx = ((cur_asc / 30.0).floor() as usize) % 12;
        let target = ((r_idx + 1) as f64) * 30.0;
        let end = find_angle_crossing(asc_fn, cur, cur + 0.25, target)
            .unwrap_or(next_sunrise_jd);
        out.push(ItemEndTime {
            item: RASHI_NAMES[r_idx].to_string(),
            end_time: end,
        });
        if end >= next_sunrise_jd || end <= cur {
            break;
        }
        cur = end + 1e-4;
    }
    out
}

/// Build the complete `advancedPanchanga` object for a given JD, location, timezone offset (hours), and ayanamsha.
pub fn calculate_advanced_panchanga_data(
    jd: f64,
    lat: f64,
    lon: f64,
    altitude: f64,
    tz_offset: f64,
    ayan_mode: AyanamshaMode,
) -> AdvancedPanchangaJson {
    let local_day_start = (jd + tz_offset / 24.0 - 0.5).floor() + 0.5 - tz_offset / 24.0;
    let sunrise_jd = calculate_sunrise_jd(local_day_start, lat, lon, altitude)
        .unwrap_or(local_day_start + 0.25);
    let sunset_jd = calculate_sunset_jd(sunrise_jd, lat, lon, altitude)
        .unwrap_or(sunrise_jd + 0.5);
    let nextday_sunrise_jd = calculate_sunrise_jd(sunset_jd, lat, lon, altitude)
        .unwrap_or(sunrise_jd + 1.0);

    let moonrise_jd = calculate_moonrise_jd(local_day_start, lat, lon, altitude)
        .unwrap_or(sunrise_jd);
    let moonset_jd = calculate_moonset_jd(local_day_start, lat, lon, altitude)
        .unwrap_or(sunset_jd);

    let dinamana = sunset_jd - sunrise_jd;
    let ratrimana = nextday_sunrise_jd - sunset_jd;

    let prev_new_moon_epoch = find_new_moon_before(sunrise_jd);
    let next_new_moon_epoch = find_new_moon_after(sunrise_jd);

    // Solar / Lunar calendar metadata
    let sun_sid = sidereal_sun(sunrise_jd, ayan_mode);
    let surya_masa_idx = ((sun_sid / 30.0).floor() as usize) % 12;
    let surya_masa = RASHI_NAMES[surya_masa_idx].to_string();

    let sun_prev_nm = sidereal_sun(prev_new_moon_epoch, ayan_mode);
    let sun_next_nm = sidereal_sun(next_new_moon_epoch, ayan_mode);
    let prev_nm_sign = ((sun_prev_nm / 30.0).floor() as usize) % 12;
    let next_nm_sign = ((sun_next_nm / 30.0).floor() as usize) % 12;
    let is_adhika_masa = prev_nm_sign == next_nm_sign;
    let chandra_masa_idx = (prev_nm_sign + 1) % 12;
    let chandra_masa = CHANDRA_MASA_NAMES[chandra_masa_idx].to_string();

    // Approximate Gregorian year from JD for Kali / Saka Samvat
    let approx_greg_year = ((jd - 2451545.0) / 365.2425 + 2000.0).floor() as i32;
    let kali_year = approx_greg_year + 3101;
    let saka_year = approx_greg_year - 78;
    let samvat_idx = ((saka_year + 11) as i32).rem_euclid(60) as usize;
    let saka_samvat = SAMVATSARA_NAMES[samvat_idx].to_string();

    // Ayana & Ritu based on sidereal Sun sign
    let ayana = if (270.0..360.0).contains(&sun_sid) || (0.0..90.0).contains(&sun_sid) {
        "uttarayana"
    } else {
        "dakshinayana"
    }
    .to_string();

    let ritu = match surya_masa_idx {
        11 | 0 => "vasanta",
        1 | 2 => "grishma",
        3 | 4 => "varsha",
        5 | 6 => "sharad",
        7 | 8 => "hemanta",
        _ => "shishira",
    }
    .to_string();

    let weekday = ((sunrise_jd + 1.5).floor() as i64).rem_euclid(7) as u8;
    let masa_adhipati = VARA_SHORT[weekday as usize].to_string();

    let sunrise_panchanga = snapshot_at(sunrise_jd, sunrise_jd, ayan_mode);
    let epoch_panchanga = snapshot_at(jd, sunrise_jd, ayan_mode);

    let panchanga = PanchangaSummary {
        jd,
        tz_offset,
        saka_samvat,
        kali_year,
        ayana,
        ritu,
        surya_masa,
        chandra_masa,
        is_adhika_masa,
        masa_adhipati,
        sunrise: sunrise_jd,
        sunset: sunset_jd,
        moonrise: moonrise_jd,
        moonset: moonset_jd,
        nextday_sunrise: nextday_sunrise_jd,
        dinamana,
        ratrimana,
        prev_new_moon_epoch,
        next_new_moon_epoch,
        sunrise_panchanga,
        epoch_panchanga,
    };

    // Muhurthas (8-part day divisions + Brahma, Abhijit, Nishita, Durmuhurtha)
    let octad = dinamana / 8.0;
    let day_muhurtha_len = dinamana / 15.0;
    let night_muhurtha_len = ratrimana / 15.0;

    let rahu_part = [8u8, 2, 7, 5, 6, 4, 3][weekday as usize];
    let yama_part = [5u8, 4, 3, 2, 1, 7, 6][weekday as usize];
    let gulika_part = [7u8, 6, 5, 4, 3, 2, 1][weekday as usize];

    let mut muhurthas = BTreeMap::new();
    muhurthas.insert(
        "rahu".to_string(),
        MuhurthaWindow {
            item: "rahu".to_string(),
            start_time: sunrise_jd + (rahu_part as f64 - 1.0) * octad,
            end_time: sunrise_jd + (rahu_part as f64) * octad,
        },
    );
    muhurthas.insert(
        "yamaganda".to_string(),
        MuhurthaWindow {
            item: "yamaganda".to_string(),
            start_time: sunrise_jd + (yama_part as f64 - 1.0) * octad,
            end_time: sunrise_jd + (yama_part as f64) * octad,
        },
    );
    muhurthas.insert(
        "gulika".to_string(),
        MuhurthaWindow {
            item: "gulika".to_string(),
            start_time: sunrise_jd + (gulika_part as f64 - 1.0) * octad,
            end_time: sunrise_jd + (gulika_part as f64) * octad,
        },
    );
    muhurthas.insert(
        "abhijeet".to_string(),
        MuhurthaWindow {
            item: "abhijeet".to_string(),
            start_time: sunrise_jd + 7.0 * day_muhurtha_len,
            end_time: sunrise_jd + 8.0 * day_muhurtha_len,
        },
    );
    muhurthas.insert(
        "brahma".to_string(),
        MuhurthaWindow {
            item: "brahma".to_string(),
            start_time: sunrise_jd - (96.0 / 1440.0),
            end_time: sunrise_jd - (48.0 / 1440.0),
        },
    );
    muhurthas.insert(
        "nishita".to_string(),
        MuhurthaWindow {
            item: "nishita".to_string(),
            start_time: sunset_jd + 7.0 * night_muhurtha_len,
            end_time: sunset_jd + 8.0 * night_muhurtha_len,
        },
    );
    // Classical first daytime Durmuhurtha (1-based index per weekday, always inside sunrise..sunset)
    let dur1_part = [14u8, 9, 4, 8, 6, 4, 1][weekday as usize];
    muhurthas.insert(
        "dur1".to_string(),
        MuhurthaWindow {
            item: "dur1".to_string(),
            start_time: sunrise_jd + (dur1_part as f64 - 1.0) * day_muhurtha_len,
            end_time: sunrise_jd + (dur1_part as f64) * day_muhurtha_len,
        },
    );

    // 30 Panchadasha Muhurthas (15 day + 15 night)
    let mut pancha_dasha_muhurtha = Vec::with_capacity(30);
    for i in 0..15 {
        let idx = (i + 1) as u8;
        pancha_dasha_muhurtha.push(PanchaDashaMuhurthaEntry {
            index: idx,
            is_in_auspicious: is_inauspicious_muhurtha(idx),
            startjd: sunrise_jd + (i as f64) * day_muhurtha_len,
            endjd: sunrise_jd + ((i + 1) as f64) * day_muhurtha_len,
            lord: PANCHADASHA_LORDS[i].to_string(),
        });
    }
    for i in 0..15 {
        let idx = (i + 16) as u8;
        pancha_dasha_muhurtha.push(PanchaDashaMuhurthaEntry {
            index: idx,
            is_in_auspicious: is_inauspicious_muhurtha(idx),
            startjd: sunset_jd + (i as f64) * night_muhurtha_len,
            endjd: sunset_jd + ((i + 1) as f64) * night_muhurtha_len,
            lord: PANCHADASHA_LORDS[i + 15].to_string(),
        });
    }

    // 24 Equal & Unequal Horas
    let hora_offset = weekday_hora_offset(weekday);
    let total_day_len = nextday_sunrise_jd - sunrise_jd;
    let eq_hora_len = total_day_len / 24.0;
    let day_hora_len = dinamana / 12.0;
    let night_hora_len = ratrimana / 12.0;

    let mut equal_hora_sequence = Vec::with_capacity(24);
    let mut unequal_hora_sequence = Vec::with_capacity(24);
    for i in 0..24 {
        let lord = HORA_SEQUENCE[(hora_offset + i) % 7].to_string();
        equal_hora_sequence.push(HoraEntry {
            index: (i + 1) as u8,
            startjd: sunrise_jd + (i as f64) * eq_hora_len,
            endjd: sunrise_jd + ((i + 1) as f64) * eq_hora_len,
            lord: lord.clone(),
        });
        let (u_start, u_end) = if i < 12 {
            (
                sunrise_jd + (i as f64) * day_hora_len,
                sunrise_jd + ((i + 1) as f64) * day_hora_len,
            )
        } else {
            let ni = (i - 12) as f64;
            (
                sunset_jd + ni * night_hora_len,
                sunset_jd + (ni + 1.0) * night_hora_len,
            )
        };
        unequal_hora_sequence.push(HoraEntry {
            index: (i + 1) as u8,
            startjd: u_start,
            endjd: u_end,
            lord,
        });
    }

    AdvancedPanchangaJson {
        panchanga,
        tithi_with_end_times: collect_tithis(sunrise_jd, nextday_sunrise_jd),
        nakshatra_with_end_times: collect_nakshatra_padas(sunrise_jd, nextday_sunrise_jd, ayan_mode),
        yoga_with_end_times: collect_yogas(sunrise_jd, nextday_sunrise_jd, ayan_mode),
        karana_with_end_times: collect_karanas(sunrise_jd, nextday_sunrise_jd),
        ascendant_changes: collect_ascendant_changes(sunrise_jd, nextday_sunrise_jd, lat, lon, ayan_mode),
        muhurthas,
        pancha_dasha_muhurtha,
        equal_hora_sequence,
        unequal_hora_sequence,
    }
}
