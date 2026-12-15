use panchangam::astronomy::ayanamsha::AyanamshaMode;
use panchangam::vedic::chakra::calculate_chakra_map;

#[test]
fn test_chakra_schema_and_consistency() {
    // Same epoch JD as horo_response.json (October 1986), Hyderabad approx coords
    let jd = 2446709.2291663066;
    let lat = 17.3850;
    let lon = 78.4867;
    let alt = 505.0;

    let chakra = calculate_chakra_map(jd, lat, lon, alt, AyanamshaMode::Lahiri)
        .expect("calculate_chakra_map should succeed");

    let expected_vargas = [
        "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "d10",
        "d11", "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60",
    ];
    assert_eq!(chakra.len(), 20, "Must contain all 20 vargas");

    for vk in expected_vargas {
        let chart = chakra.get(vk).expect("Missing varga");
        assert_eq!(chart.varga, vk);
        assert_eq!(chart.graha_positions.len(), 7);
        assert_eq!(chart.chaya_graha_positions.len(), 2);
        assert_eq!(chart.aprakasha_graha_positions.len(), 5);
        assert_eq!(chart.upagraha_positions.len(), 9);
        assert_eq!(chart.extended_graha_positions.len(), 3);
        assert_eq!(chart.house_cusps.cusps.len(), 12);
        assert_eq!(chart.cusp_to_rashi.len(), 12, "{vk}: must have 12 cusps");
        assert_eq!(chart.rashi_to_cusp.len(), 12, "{vk}: must have 12 rashis");
        assert_eq!(chart.displayable_to_rashi.len(), 26, "{vk}: must have 26 bodies");

        // Verify cuspToRashi <-> rashiToCusp exact bijection
        for (c, r) in &chart.cusp_to_rashi {
            assert_eq!(chart.rashi_to_cusp.get(r).map(|s| s.as_str()), Some(c.as_str()));
        }

        // Verify true distanceSpeed is preserved (not copied from distance)
        let surya = &chart.graha_positions["surya"];
        assert!(
            (surya.distance_speed - surya.distance).abs() > 0.1,
            "{vk}: surya distanceSpeed should not equal distance"
        );
    }

    // Verify D1 Rahu-Ketu are exactly 180 deg apart
    let d1 = &chakra["d1"];
    let rahu_lon = d1.chaya_graha_positions["rahu"].longitude;
    let ketu_lon = d1.chaya_graha_positions["ketu"].longitude;
    let diff = (ketu_lon - rahu_lon + 360.0) % 360.0;
    assert!((diff - 180.0).abs() < 1e-6, "D1 Rahu-Ketu must be 180 deg apart, got {diff}");

    // Verify D1 Aprakasha formulas
    let sun_lon = d1.graha_positions["surya"].longitude;
    let dhuma = d1.aprakasha_graha_positions["dhuma"].longitude;
    let expected_dhuma = (sun_lon + 133.0 + 20.0 / 60.0) % 360.0;
    assert!((dhuma - expected_dhuma).abs() < 1e-6);

    // Ensure serialization to JSON works cleanly with camelCase keys
    let json = serde_json::to_string(&chakra).expect("JSON serialization failed");
    assert!(json.contains("\"grahaPositions\""));
    assert!(json.contains("\"cuspToDisplayable\""));
    assert!(json.contains("\"aprakashaGrahaPositions\""));
    assert!(json.contains("\"upagrahaPositions\""));
    assert!(json.contains("\"extendedGrahaPositions\""));
}
