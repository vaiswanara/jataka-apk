# e-Muhurtha

వేద జ్యోతిష్యం &amp; పంచాంగ సూట్ — **calculation engine** మరియు **frontend** వేరుగా
నిర్మించిన monorepo.

> High-precision Vedic astrology &amp; calendar suite. The astronomy engine is
> written in Rust, compiled to WebAssembly, and consumed by a React frontend.

## నిర్మాణం (Structure)

```
.
├── engine/          # Calculation engine (backend) — Rust → WebAssembly
│   ├── src/         #   astronomy, vedic, geo, muhurat modules
│   ├── lib/         #   built WASM artifacts (panchangam.js / .wasm / .d.ts)
│   ├── scripts/     #   build tooling (wasmbuild, npm bundle)
│   ├── tests/       #   Rust + Deno verification suites
│   └── examples/    #   runnable Deno examples
│
└── apps/
    └── web/         # e-Muhurtha interface — Muhurtha Analysis + Settings
```

## Engine (calculation logic)

A standalone, dependency-free calculation library. It is a **library, not a
server** — it runs wherever JavaScript runs (browser, Deno, Node).

Capabilities:

- **Daily Panchangam** (Udaya Tithi): Tithi, Nakshatra, Yoga, Karana, Vara with
  precise start/end times.
- **Astronomy**: Sidereal planetary positions, houses/cusps, ascendant, MC.
- **Divisional charts**: D1–D60 Varga positions.
- **Strength**: Shadbala, Ashtakavarga (Sarva / Prastara / reductions).
- **Jaimini**: Chara Karakas, Chara Dasha.
- **Muhurats**: Rahu Kalam, Yamaganda, Gulika, Brahma &amp; Abhijit Muhurta.
- **Dasha**: Vimshottari, Yogini.
- **Yogas &amp; Graha Yuddha** (planetary war).

Supported Ayanamshas: Lahiri, Raman, Krishnamurti, True Chitrapaksha,
Fagan-Bradley, De Luce, Yukteshwar, J.N. Bhasin.

### Engine commands

```bash
cd engine

deno task build          # build lib/panchangam.js + .wasm + .d.ts
deno task build:inline   # build lib/browser/ (self-contained inline WASM)
deno task build:npm      # build the NPM bundle in engine/npm/
deno task test           # run the Deno verification suite
deno task bench          # run benchmarks
```

Requirements: [Rust](https://www.rust-lang.org/) (stable), [Deno](https://deno.land/) (v2+).
Building WASM also needs the WASI SDK and `wasm-bindgen-cli`.

## Frontend (`apps/web`)

React + TypeScript + Vite. It imports the engine through a single typed wrapper
(`apps/web/src/engine/panchangam.ts`) that talks to the prebuilt browser bundle
at `engine/lib/browser/panchangam.js`.

```bash
npm install              # install frontend dependencies (repo root)
npm run web:dev          # start the dev server (http://localhost:5173)
npm run web:build        # type-check + production build → apps/web/dist
npm run web:preview      # preview the production build
```

## Acknowledgements & Credits

- **Calculation Engine:** The underlying calculation engine is adapted from [`fusionstrings/panchangam`](https://github.com/fusionstrings/panchangam), an open-source Rust/WASM library released under the MIT License.
- **Ephemeris:** High-precision planetary calculations are powered by the [Swiss Ephemeris](https://www.astro.com/swisseph/) by Astrodienst AG.

---

## License

This project is licensed under the [GNU General Public License v3.0 (GPL-3.0)](./LICENSE).

The calculation engine links with and embeds portions of the [Swiss Ephemeris](https://www.astro.com/swisseph/) by Astrodienst AG, licensed under the GNU General Public License (GPL).

---

## నిరాకరణ / Disclaimer

> **English:**
> **Astrological & Educational Research Disclaimer:**  
> This software is provided strictly for educational, informational, and astrological research purposes on an **"AS IS"** and **"AS AVAILABLE"** basis without warranty of any kind, either express or implied, including but not limited to the implied warranties of merchantability, fitness for a particular purpose, or accuracy of calculations.  
> 
> Astrological and Panchanga calculations involve diverse traditional calculation systems (Ayanamsha, sunrise definitions, local variations). Users and astrologers are strongly advised to independently verify all calculations and muhurtha timings before making any personal, spiritual, religious, or financial decisions. The author/contributors assume no liability or responsibility for any decisions made or actions taken based on this application.

> **తెలుగు (Telugu):**
> **జ్యోతిష్య పరిశోధన &amp; సమాచార నిరాకరణ:**  
> ఈ సాఫ్ట్‌వేర్ కేవలం విద్య, సమాచార మరియు జ్యోతిష్య పరిశోధన ప్రయోజనాల కోసం మాత్రమే **"యథాతథంగా" (AS-IS)** ఉచితంగా అందించబడుతోంది. గణనల కచ్చితత్వం లేదా ఫలితాలపై ఎటువంటి ప్రత్యక్ష లేదా పరోక్ష హామీలు ఉండవు.  
> 
> పంచాంగ, ముహూర్త నిర్ణయాలలో వివిధ ఆయనాంశాలు మరియు స్థానిక సిద్ధాంత భేదాలు ఉంటాయి. కాబట్టి వ్యక్తిగత, ధార్మిక లేదా ఇతర ముఖ్య నిర్ణయాలు తీసుకునే ముందు వినియోగదారులు అనుభవజ్ఞులైన పంచాంగకర్తలు/జ్యోతిష పండితులతో సరిచూసుకోవాల్సిందిగా సూచించడమైనది. ఈ అప్లికేషన్ ఆధారంగా తీసుకునే నిర్ణయాలు లేదా జరిగే పరిణామాలకు సృష్టికర్తలకు ఎటువంటి బాధ్యత ఉండదు.
