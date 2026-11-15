# e-JATAKA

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
├── apps/
│   └── web/         # Frontend — React + TypeScript + Vite
│
└── legacy/          # పాత సంస్కరణ (old vanilla-JS frontend + Tauri desktop)
                     # — reference కోసం మాత్రమే, కొత్త అప్లికేషన్ ఇది వాడదు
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

## License

MIT
