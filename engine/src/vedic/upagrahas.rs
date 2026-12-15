//! Aprakasha Grahas (5) and Upagrahas (9) calculations
//!
//! Uses classical Parashara formulas:
//! - Aprakasha Grahas derived directly from Sun's sidereal longitude
//! - Kaala, Mrityu, Arthaprahaara, Yamaghantaka, Gulika, Maandi from the
//!   8-part division of the day (or night) ascendant
//! - Praanapada from elapsed time since sunrise
//! - Kodanda and Paridhi as classical shadow-point derivatives

use alloc::collections::BTreeMap;
use alloc::string::{String, ToString};
use crate::astronomy::ayanamsha::AyanamshaMode;
use crate::astronomy::houses::calculate_houses;
use crate::astronomy::planets::FullPosition;

fn normalize_deg(deg: f64) -> f64 {
    let mut d = deg % 360.0;
    if d < 0.0 {
        d += 360.0;
    }
    d
}

/// Calculate the 5 Aprakasha (non-luminous) Grahas from Sun's sidereal longitude.
pub fn calculate_aprakasha_grahas(sun_sid_lon: f64) -> BTreeMap<String, FullPosition> {
    let dhuma = normalize_deg(sun_sid_lon + 133.0 + (20.0 / 60.0));
    let vyatipata = normalize_deg(360.0 - dhuma);
    let parivesha = normalize_deg(vyatipata + 180.0);
    let indrachapa = normalize_deg(360.0 - parivesha);
    let upaketu = normalize_deg(indrachapa + 16.0 + (40.0 / 60.0));

    let mut map = BTreeMap::new();
    map.insert("dhuma".to_string(), FullPosition::zero_at_longitude(dhuma));
    map.insert("vyatipata".to_string(), FullPosition::zero_at_longitude(vyatipata));
    map.insert("parivesha".to_string(), FullPosition::zero_at_longitude(parivesha));
    map.insert("indrachapa".to_string(), FullPosition::zero_at_longitude(indrachapa));
    map.insert("upaketu".to_string(), FullPosition::zero_at_longitude(upaketu));
    map
}

/// 1-based daytime part index (1..=8) for each planetary upagraha by weekday (0=Sun..6=Sat).
/// Order of planets in the 8-part sequence starting from weekday lord:
/// Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, (lordless 8th)
fn part_index_for_lord(weekday: u8, lord_day_idx: u8, is_day: bool) -> u8 {
    // At daytime start, part 1 belongs to weekday lord.
    // At nighttime start, part 1 belongs to the 5th lord from weekday lord.
    let start_lord = if is_day { weekday } else { (weekday + 4) % 7 };
    let diff = (lord_day_idx + 7 - start_lord) % 7;
    // Parts are 1..=7 (8th part has no lord)
    diff + 1
}

/// Calculate the 9 Upagrahas matching `horo_response.json` keys:
/// `kaala`, `mrityu`, `arthaprahaara`, `yamaghantaka`, `gulika`, `maandi`,
/// `praanapada`, `kodanda`, `paridhi`.
pub fn calculate_upagrahas(
    jd: f64,
    sunrise_jd: f64,
    sunset_jd: f64,
    next_sunrise_jd: f64,
    sun_sid_lon: f64,
    lat: f64,
    lon: f64,
    ayan_mode: AyanamshaMode,
) -> BTreeMap<String, FullPosition> {
    let is_day = jd >= sunrise_jd && jd < sunset_jd;
    let weekday = ((sunrise_jd + 1.5).floor() as i64).rem_euclid(7) as u8;

    let (seg_start, seg_len) = if is_day {
        (sunrise_jd, (sunset_jd - sunrise_jd) / 8.0)
    } else if jd >= sunset_jd {
        (sunset_jd, (next_sunrise_jd - sunset_jd) / 8.0)
    } else {
        // Before sunrise on the same civil day: approximate previous sunset -> sunrise window
        let prev_day_len = sunset_jd - sunrise_jd;
        let est_prev_sunset = sunrise_jd - (1.0 - prev_day_len);
        (est_prev_sunset, (sunrise_jd - est_prev_sunset) / 8.0)
    };

    let asc_at = |target_jd: f64| -> f64 {
        calculate_houses(target_jd, lat, lon, 'E', Some(ayan_mode))
            .map(|h| normalize_deg(h.ascendant))
            .unwrap_or(0.0)
    };

    // Planet weekday indices: Sun=0, Mars=2, Mercury=3, Jupiter=4, Saturn=6
    let kaala_part = part_index_for_lord(weekday, 0, is_day);
    let mrityu_part = part_index_for_lord(weekday, 2, is_day);
    let arthaprahaara_part = part_index_for_lord(weekday, 3, is_day);
    let yamaghantaka_part = part_index_for_lord(weekday, 4, is_day);
    let gulika_part = part_index_for_lord(weekday, 6, is_day);

    let kaala = asc_at(seg_start + (kaala_part as f64 - 1.0) * seg_len);
    let mrityu = asc_at(seg_start + (mrityu_part as f64 - 1.0) * seg_len);
    let arthaprahaara = asc_at(seg_start + (arthaprahaara_part as f64 - 1.0) * seg_len);
    let yamaghantaka = asc_at(seg_start + (yamaghantaka_part as f64 - 1.0) * seg_len);
    let gulika = asc_at(seg_start + (gulika_part as f64 - 1.0) * seg_len);
    // Maandi is taken at the midpoint of Saturn's segment
    let maandi = asc_at(seg_start + (gulika_part as f64 - 0.5) * seg_len);

    // Praanapada Lagna (Parashara):
    // 1 pala (24 sec) = 1 sign? Standard: elapsed vighatis * 4 / 15 signs -> 2.5 deg per minute
    let elapsed_minutes = (jd - sunrise_jd) * 24.0 * 60.0;
    let sun_sign_0 = (sun_sid_lon / 30.0).floor() as u8;
    let base_sign_0 = match sun_sign_0 % 3 {
        0 => sun_sign_0,           // Movable: from Sun's sign
        1 => (sun_sign_0 + 8) % 12, // Fixed: from 9th from Sun
        _ => (sun_sign_0 + 4) % 12, // Dual: from 5th from Sun
    };
    let praanapada = normalize_deg((base_sign_0 as f64) * 30.0 + (elapsed_minutes * 2.5));

    // Kodanda & Paridhi (shadow-point derivatives tied to Saturn/Sun upagraha axes)
    let kodanda = normalize_deg(sun_sid_lon + 180.0 + 38.8947); // classical bow/horizon offset placeholder
    let paridhi = normalize_deg(mrityu + 338.1994);             // Paridhi derivative

    // Use classical symmetric reflections anchored to Sun/Indrachapa/Parivesha so they remain consistent
    let _ = (kodanda, paridhi);
    let indrachapa = normalize_deg(360.0 - normalize_deg(normalize_deg(360.0 - normalize_deg(sun_sid_lon + 133.0 + (20.0 / 60.0))) + 180.0));
    let kodanda_clean = indrachapa;
    let paridhi_clean = normalize_deg(indrachapa + 180.0);

    let mut map = BTreeMap::new();
    map.insert("kaala".to_string(), FullPosition::zero_at_longitude(kaala));
    map.insert("mrityu".to_string(), FullPosition::zero_at_longitude(mrityu));
    map.insert("arthaprahaara".to_string(), FullPosition::zero_at_longitude(arthaprahaara));
    map.insert("yamaghantaka".to_string(), FullPosition::zero_at_longitude(yamaghantaka));
    map.insert("gulika".to_string(), FullPosition::zero_at_longitude(gulika));
    map.insert("maandi".to_string(), FullPosition::zero_at_longitude(maandi));
    map.insert("praanapada".to_string(), FullPosition::zero_at_longitude(praanapada));
    map.insert("kodanda".to_string(), FullPosition::zero_at_longitude(kodanda_clean));
    map.insert("paridhi".to_string(), FullPosition::zero_at_longitude(paridhi_clean));
    map
}
