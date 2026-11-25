import type { RefObject } from "react";

interface Props {
  dialog: RefObject<HTMLDialogElement | null>;
}

export default function JatakaAnalyzerHelp({ dialog }: Props) {
  return (
    <dialog
      ref={dialog}
      className="finder-condition-dialog ja-conditions-dialog ja-help-dialog"
      aria-labelledby="ja-help-title"
    >
      <div className="finder-condition-content">
        <h2 id="ja-help-title">Student Guide: How to Use Jataka Analyzer</h2>
        <p className="ja-help-intro">
          Jataka Analyzer is a structured study laboratory for astrology students. Instead of checking charts manually every time, you can encode classical Parashari, Ashtakavarga, Dasha, and Gochara rules, test them on any horoscope, and inspect exact <strong>PASS</strong> or <strong>FAIL</strong> explanations with planetary details.
        </p>

        <div className="ja-help-section">
          <h3>1. Step-by-Step Workflow</h3>
          <ol className="ja-help-list">
            <li>
              <strong>Select Horoscope &amp; Target Date:</strong> Choose a saved horoscope or enter birth details manually, then set a <em>Transit / Dasha Date</em> (use a past or future event date to verify timing rules).
            </li>
            <li>
              <strong>Organize by Topic &amp; Profile:</strong> Use <strong>Topic → + Manage</strong> to create subject areas (e.g., <em>General, Career, Marriage, Health, Longevity</em>) and <strong>Profile → + Manage</strong> to maintain separate rule sets. You can also export/import JSON backups from the Settings area.
            </li>
            <li>
              <strong>Build &amp; Edit Conditions:</strong> Click <strong>Inline Conditions</strong> to edit rules side-by-side with live results, or click <strong>Popup</strong> / the top-right <strong>Settings (Gear)</strong> icon for the full condition builder dialog.
            </li>
            <li>
              <strong>Switch Charts (<code>D1–D60</code> &amp; <code>T1</code>):</strong> Click the center <strong>Gear</strong> inside the chart to inspect Divisional Charts (such as <code>D9 Navamsha</code> or <code>D10 Dashamsha</code>) or <code>T1</code> Transit positions.
            </li>
            <li>
              <strong>Batch Compare &amp; Print:</strong> Click <strong>Batch Compare</strong> (Users icon) to test your active rules across <em>all</em> saved horoscopes at once and rank matching charts. Click <strong>Print</strong> (Printer icon) to generate a clean <code>D1 + D9</code> study sheet.
            </li>
          </ol>
        </div>

        <div className="ja-help-section">
          <h3>2. How Each Condition Category Helps Students</h3>
          <div className="ja-help-cards">
            <div className="ja-help-card">
              <h4>Panchanga at Birth Time</h4>
              <p>
                Check <strong>Tithi, Vara, Nakshatra, Yoga, Karana,</strong> and <strong>Tarabala</strong> at birth. Helpful for studying foundational birth qualities and comparing birth Nakshatra strengths across charts.
              </p>
            </div>

            <div className="ja-help-card">
              <h4>Bhava Rules (Placements, Drishti, Conjunction &amp; Avasthas)</h4>
              <p>
                Verify <strong>Bhava Shuddhi</strong>, planet &amp; bhava-lord placements, <strong>Drishti</strong> (aspects), <strong>Yuti</strong> (conjunctions), Rashi placements, and <strong>Avasthas</strong> (<em>Uchcha, Swakshetra, Neecha, Combust, Retrograde</em>). Ideal for testing combinations like <em>9th Lord in 10th</em> or <em>7th house afflictions</em>.
              </p>
            </div>

            <div className="ja-help-card">
              <h4>Special Conditions, Yogas &amp; D9 / Pushkara</h4>
              <p>
                Automatically detect <strong>Gajakesari, Budhaditya, Pancha Mahapurusha, Neecha Bhanga, Vargottama, Kartari, Kemadruma, Balarishta, Nakshatra Pada Dosha, Graha Yuddha</strong> (planetary war), and <strong>Pushkara Navamsha</strong>—so beginners never overlook subtle yogas or doshas.
              </p>
            </div>

            <div className="ja-help-card">
              <h4>Shadbala</h4>
              <p>
                Evaluate planetary strength thresholds (such as <strong>Lagna Lord Shadbala</strong> or minimum planet strength). Helps you judge whether a planet forming a yoga actually has enough Bala to deliver results.
              </p>
            </div>

            <div className="ja-help-card">
              <h4>Ashtakavarga (SAV, BAV &amp; Group Sums)</h4>
              <p>
                Test <strong>Sarvashtakavarga (SAV)</strong> bindus for all 12 houses (e.g., <code>SAV ≥ 28</code>), individual <strong>Bhinnashtakavarga (BAV)</strong> bindus for Sun–Saturn (including checking whether a <em>Neecha</em> planet gains high BAV bindus for mitigation), and <strong>Group Sums</strong> for <em>Kendra (4+7+10)</em>, <em>Trikona (1+5+9)</em>, and <em>Dusthana (6+8+12)</em>.
              </p>
            </div>

            <div className="ja-help-card">
              <h4>Vimshottari Dasha &amp; Gochara (Transit)</h4>
              <p>
                Check active <strong>Mahadasha / Antardasha / Pratyantardasha</strong> lords at the target date along with <strong>Guru / Shani Gochara, Sade Sati,</strong> and <strong>Double Transit</strong>. Great for verifying real life events against Dasha + Transit activation.
              </p>
            </div>

            <div className="ja-help-card ja-help-card-wide">
              <h4>Custom Conditions (Advanced Rule Builder)</h4>
              <p>
                Create your own rules across <code>D1–D60</code> &amp; <code>T1–T60</code> charts: <strong>Lord-to-Lord</strong> yogas, <strong>Parivartana</strong> (mutual exchange), <strong>Chandra Lagna</strong> rules, <strong>Dasha Lordship</strong> checks, and <strong>SAV House Comparisons</strong> (for example, comparing <em>6th House SAV vs 1st House SAV</em> to study disease vs immunity). Attach a <strong>Reference / Shloka note</strong> to every rule for your study records.
              </p>
            </div>
          </div>
        </div>

        <div className="ja-help-section">
          <h3>3. Practical Tips for Learning</h3>
          <ul className="ja-help-list">
            <li>
              <strong>Read Every PASS / FAIL Reason:</strong> Each result card displays the exact planets, houses, signs, or bindus checked—use this to understand <em>why</em> a rule passed or failed.
            </li>
            <li>
              <strong>Keep Topics Focused:</strong> Put 4–8 related rules in one Topic (e.g., <em>Career</em>) rather than mixing unrelated rules, so your match percentage stays meaningful.
            </li>
            <li>
              <strong>Test Across Multiple Charts:</strong> After writing a classical rule, run <strong>Batch Compare</strong> on 10+ known charts to see how consistently that rule applies in real life.
            </li>
          </ul>
        </div>
      </div>

      <div className="finder-condition-footer">
        <button type="button" className="finder-done-btn" onClick={() => dialog.current?.close()}>
          Got It
        </button>
      </div>
    </dialog>
  );
}
