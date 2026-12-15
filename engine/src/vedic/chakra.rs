//! Chakra (20 Divisional Charts) response builder matching `horo_response.json` schema.
//!
//! Fixes the upstream anomalies present in the sample JSON:
//! - Preserves true `latitudeSpeed` and `distanceSpeed` across all vargas
//! - Uses proper Parashara varga calculations (no naive `lon * N % 360` Rahu-Ketu collapse)
//! - Always produces complete, consistent 12-house `cuspToRashi` and `rashiToCusp` mappings
//! - Ensures `cuspToDisplayable` matches `displayableToRashi` and `rashiToCusp` exactly

use alloc::collections::BTreeMap;
use alloc::string::{String, ToString};
use alloc::vec::Vec;
use serde::{Deserialize, Serialize};
use swiss_eph::safe::{self, GeoPos, Planet, RiseTransFlags};

use crate::astronomy::ayanamsha::{get_ayanamsha, AyanamshaMode};
use crate::astronomy::houses::calculate_houses;
use crate::astronomy::planets::{calc_sidereal_full_position, FullPosition};
use crate::swe_bindings;
use crate::vedic::upagrahas::{calculate_aprakasha_grahas, calculate_upagrahas};
use crate::vedic::vargas::{calculate_varga_position, VargaConfig, VargaType};

const RASHI_NAMES: [&str; 12] = [
    "mesha",
    "vrishabha",
    "mithuna",
    "karka",
    "simha",
    "kanya",
    "tula",
    "vrischika",
    "dhanu",
    "makara",
    "kumbha",
    "meena",
];

const CUSP_NAMES: [&str; 12] = [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
];

const ALL_VARGAS: [(&str, VargaType); 20] = [
    ("d1", VargaType::D1),
    ("d2", VargaType::D2),
    ("d3", VargaType::D3),
    ("d4", VargaType::D4),
    ("d5", VargaType::D5),
    ("d6", VargaType::D6),
    ("d7", VargaType::D7),
    ("d8", VargaType::D8),
    ("d9", VargaType::D9),
    ("d10", VargaType::D10),
    ("d11", VargaType::D11),
    ("d12", VargaType::D12),
    ("d16", VargaType::D16),
    ("d20", VargaType::D20),
    ("d24", VargaType::D24),
    ("d27", VargaType::D27),
    ("d30", VargaType::D30),
    ("d40", VargaType::D40),
    ("d45", VargaType::D45),
    ("d60", VargaType::D60),
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HouseCuspsJson {
    pub cusps: Vec<f64>,
    pub ascendant: f64,
    pub midheaven: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VargaChartJson {
    pub varga: String,
    pub graha_positions: BTreeMap<String, FullPosition>,
    pub chaya_graha_positions: BTreeMap<String, FullPosition>,
    pub aprakasha_graha_positions: BTreeMap<String, FullPosition>,
    pub upagraha_positions: BTreeMap<String, FullPosition>,
    pub extended_graha_positions: BTreeMap<String, FullPosition>,
    pub house_cusps: HouseCuspsJson,
    pub cusp_to_rashi: BTreeMap<String, String>,
    pub rashi_to_cusp: BTreeMap<String, String>,
    pub displayable_to_rashi: BTreeMap<String, String>,
    pub cusp_to_displayable: BTreeMap<String, Vec<String>>,
}

fn normalize_deg(deg: f64) -> f64 {
    let mut d = deg % 360.0;
    if d < 0.0 {
        d += 360.0;
    }
    d
}

fn rashi_idx(lon_deg: f64) -> usize {
    ((normalize_deg(lon_deg) / 30.0).floor() as usize) % 12
}

fn project_group(
    base: &BTreeMap<String, FullPosition>,
    varga: VargaType,
    config: &VargaConfig,
) -> BTreeMap<String, FullPosition> {
    let mut out = BTreeMap::new();
    for (name, pos) in base {
        let vp = calculate_varga_position(pos.longitude, varga, config);
        out.insert(
            name.clone(),
            FullPosition {
                longitude: normalize_deg(vp.full_longitude),
                latitude: pos.latitude,
                distance: pos.distance,
                longitude_speed: pos.longitude_speed,
                latitude_speed: pos.latitude_speed,
                distance_speed: pos.distance_speed,
            },
        );
    }
    out
}

fn sunrise_sunset_window(jd: f64, lat: f64, lon: f64, alt: f64) -> (f64, f64, f64) {
    let geopos = GeoPos {
        longitude: lon,
        latitude: lat,
        altitude: alt,
    };
    let day_start = (jd - 0.5).floor() + 0.5; // UT midnight of jd
    let rise_flags = RiseTransFlags::new().with_rise();
    let set_flags = RiseTransFlags::new().with_set();

    let sunrise_jd = safe::rise_trans(day_start, Planet::Sun, None, geopos, rise_flags)
        .unwrap_or(day_start + 0.25);
    let sunset_jd = safe::rise_trans(sunrise_jd, Planet::Sun, None, geopos, set_flags)
        .unwrap_or(sunrise_jd + 0.5);
    let next_sunrise_jd = safe::rise_trans(sunset_jd, Planet::Sun, None, geopos, rise_flags)
        .unwrap_or(sunrise_jd + 1.0);

    (sunrise_jd, sunset_jd, next_sunrise_jd)
}

/// Build the full 20-varga `chakra` map for a given Julian Day, location, and ayanamsha.
pub fn calculate_chakra_map(
    jd: f64,
    lat: f64,
    lon: f64,
    altitude: f64,
    ayan_mode: AyanamshaMode,
) -> Result<BTreeMap<String, VargaChartJson>, String> {
    let ayan_val = get_ayanamsha(ayan_mode, jd);
    let config = VargaConfig::new();

    // Base D1 houses (Equal houses starting at Ascendant, matching horo_response.json)
    let h_d1 = calculate_houses(jd, lat, lon, 'E', Some(ayan_mode))
        .map_err(|_| "Failed to calculate houses".to_string())?;
    let asc_d1 = normalize_deg(h_d1.ascendant);
    let mc_d1 = normalize_deg(h_d1.mc);

    // Core 7 Grahas (full 6-component state)
    let core_specs = [
        ("surya", swe_bindings::SE_SUN as i32),
        ("chandra", swe_bindings::SE_MOON as i32),
        ("mangal", swe_bindings::SE_MARS as i32),
        ("budha", swe_bindings::SE_MERCURY as i32),
        ("guru", swe_bindings::SE_JUPITER as i32),
        ("shukra", swe_bindings::SE_VENUS as i32),
        ("shani", swe_bindings::SE_SATURN as i32),
    ];
    let mut base_grahas = BTreeMap::new();
    for (name, ipl) in core_specs {
        base_grahas.insert(name.to_string(), calc_sidereal_full_position(jd, ipl, ayan_val));
    }
    let sun_sid_lon = base_grahas["surya"].longitude;

    // Chaya Grahas (Mean Rahu + Ketu = Rahu + 180)
    let rahu = calc_sidereal_full_position(jd, swe_bindings::SE_MEAN_NODE as i32, ayan_val);
    let ketu = FullPosition {
        longitude: normalize_deg(rahu.longitude + 180.0),
        latitude: -rahu.latitude,
        distance: rahu.distance,
        longitude_speed: rahu.longitude_speed,
        latitude_speed: -rahu.latitude_speed,
        distance_speed: rahu.distance_speed,
    };
    let mut base_chaya = BTreeMap::new();
    base_chaya.insert("rahu".to_string(), rahu);
    base_chaya.insert("ketu".to_string(), ketu);

    // Extended (outer) planets
    let ext_specs = [
        ("uranus", swe_bindings::SE_URANUS as i32),
        ("neptune", swe_bindings::SE_NEPTUNE as i32),
        ("pluto", swe_bindings::SE_PLUTO as i32),
    ];
    let mut base_extended = BTreeMap::new();
    for (name, ipl) in ext_specs {
        base_extended.insert(name.to_string(), calc_sidereal_full_position(jd, ipl, ayan_val));
    }

    // Aprakasha (5) and Upagrahas (9)
    let base_aprakasha = calculate_aprakasha_grahas(sun_sid_lon);
    let (sunrise_jd, sunset_jd, next_sunrise_jd) = sunrise_sunset_window(jd, lat, lon, altitude);
    let base_upagrahas = calculate_upagrahas(
        jd,
        sunrise_jd,
        sunset_jd,
        next_sunrise_jd,
        sun_sid_lon,
        lat,
        lon,
        ayan_mode,
    );

    let mut chakra = BTreeMap::new();

    for (varga_key, varga_type) in ALL_VARGAS {
        let graha_positions = project_group(&base_grahas, varga_type, &config);
        let chaya_graha_positions = project_group(&base_chaya, varga_type, &config);
        let aprakasha_graha_positions = project_group(&base_aprakasha, varga_type, &config);
        let upagraha_positions = project_group(&base_upagrahas, varga_type, &config);
        let extended_graha_positions = project_group(&base_extended, varga_type, &config);

        let asc_v = normalize_deg(calculate_varga_position(asc_d1, varga_type, &config).full_longitude);
        let mc_v = normalize_deg(calculate_varga_position(mc_d1, varga_type, &config).full_longitude);
        let cusps: Vec<f64> = (0..12).map(|i| normalize_deg(asc_v + (i as f64) * 30.0)).collect();

        // Consistent 1-to-1 Whole-Sign mapping anchored at the varga Ascendant rashi
        let asc_rashi = rashi_idx(asc_v);
        let mut cusp_to_rashi = BTreeMap::new();
        let mut rashi_to_cusp = BTreeMap::new();
        for i in 0..12 {
            let r_name = RASHI_NAMES[(asc_rashi + i) % 12].to_string();
            let c_name = CUSP_NAMES[i].to_string();
            cusp_to_rashi.insert(c_name.clone(), r_name.clone());
            rashi_to_cusp.insert(r_name, c_name);
        }

        let mut displayable_to_rashi = BTreeMap::new();
        let mut cusp_to_displayable: BTreeMap<String, Vec<String>> = BTreeMap::new();

        let all_groups = [
            &graha_positions,
            &chaya_graha_positions,
            &extended_graha_positions,
            &aprakasha_graha_positions,
            &upagraha_positions,
        ];
        for grp in all_groups {
            for (name, pos) in grp {
                let r_name = RASHI_NAMES[rashi_idx(pos.longitude)];
                let c_name = &rashi_to_cusp[r_name];
                displayable_to_rashi.insert(name.clone(), r_name.to_string());
                cusp_to_displayable
                    .entry(c_name.clone())
                    .or_default()
                    .push(name.clone());
            }
        }

        chakra.insert(
            varga_key.to_string(),
            VargaChartJson {
                varga: varga_key.to_string(),
                graha_positions,
                chaya_graha_positions,
                aprakasha_graha_positions,
                upagraha_positions,
                extended_graha_positions,
                house_cusps: HouseCuspsJson {
                    cusps,
                    ascendant: asc_v,
                    midheaven: mc_v,
                },
                cusp_to_rashi,
                rashi_to_cusp,
                displayable_to_rashi,
                cusp_to_displayable,
            },
        );
    }

    Ok(chakra)
}
