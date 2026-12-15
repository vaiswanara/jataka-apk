use panchangam::astronomy::ayanamsha::AyanamshaMode;
use panchangam::vedic::advanced_panchanga::calculate_advanced_panchanga_data;
use panchangam::vedic::chakra::calculate_chakra_map;

#[test]
fn test_advanced_panchanga_schema_and_fixes() {
    // Same epoch JD as horo_response.json (October 1986), IST +5.5
    let jd = 2446709.2291663066;
    let lat = 17.3850;
    let lon = 78.4867;
    let alt = 505.0;
    let tz_offset = 5.5;

    let ap = calculate_advanced_panchanga_data(jd, lat, lon, alt, tz_offset, AyanamshaMode::Lahiri);
    let p = &ap.panchanga;

    assert!(p.sunset > p.sunrise, "Sunset must be after sunrise");
    assert!(p.nextday_sunrise > p.sunset, "Next sunrise must be after sunset");
    assert!(p.dinamana > 0.0 && p.ratrimana > 0.0);
    assert!(p.prev_new_moon_epoch < p.sunrise);
    assert!(p.next_new_moon_epoch > p.sunrise);

    // Verify all 7 muhurthas exist and dur1 is inside the actual day (not 5 days ahead!)
    assert_eq!(ap.muhurthas.len(), 7);
    let dur1 = &ap.muhurthas["dur1"];
    assert_eq!(dur1.item, "dur1");
    assert!(
        dur1.start_time >= p.sunrise && dur1.end_time <= p.sunset,
        "dur1 must lie inside sunrise..sunset"
    );

    // Verify sequences
    assert_eq!(ap.pancha_dasha_muhurtha.len(), 30);
    assert_eq!(ap.equal_hora_sequence.len(), 24);
    assert_eq!(ap.unequal_hora_sequence.len(), 24);
    assert!(!ap.tithi_with_end_times.is_empty());
    assert!(!ap.nakshatra_with_end_times.is_empty());
    assert!(!ap.yoga_with_end_times.is_empty());
    assert!(!ap.karana_with_end_times.is_empty());
    assert_eq!(ap.ascendant_changes.len(), 12);

    // Verify JSON key casing matches horo_response.json
    let json = serde_json::to_string(&ap).expect("JSON serialization failed");
    for key in [
        "\"tithiWithEndTimes\"",
        "\"nakshatraWithEndTimes\"",
        "\"yogaWithEndTimes\"",
        "\"karanaWithEndTimes\"",
        "\"ascendantChanges\"",
        "\"panchaDashaMuhurtha\"",
        "\"equalHoraSequence\"",
        "\"unequalHoraSequence\"",
        "\"sunrisePanchanga\"",
        "\"epochPanchanga\"",
        "\"isInAuspicious\"",
    ] {
        assert!(json.contains(key), "Missing key {key}");
    }

    // Verify combined payload serializes cleanly
    let chakra = calculate_chakra_map(jd, lat, lon, alt, AyanamshaMode::Lahiri)
        .expect("chakra should succeed");
    assert_eq!(chakra.len(), 20);
}
