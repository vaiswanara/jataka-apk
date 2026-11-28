# e-Jataka Standalone CMD / Terminal CLI

This folder is **completely standalone** and does not modify the main web app.

## 1. Run from Windows CMD

From this `cli/` folder:
```bat
ejataka "PAC between L5 and L10"
ejataka "when gurubalam --from 2026-11-27 --to 2031-11-27"
ejataka "if (Gu is Combust) then \"Astangata\" else \"Clear\""
```

Or launch **Interactive Mode** (`astro>` prompt):
```bat
ejataka
```

## 2. Use Anywhere in Windows CMD

Option A — Add `d:\CODE\CODEX Plus\e-Jataka 3.0\cli` to your Windows **PATH**, then run `ejataka` from any folder.

Option B — Run `npm link` inside the `cli/` folder:
```bat
cd cli
npm link
```
Then `ejataka` works globally in any CMD or PowerShell window!

## 3. Ad-hoc Birth Details & Importing Profiles

```bat
ejataka "PAC between L5 and L10" --dob 1982-02-16 --time 12:15 --city hyderabad
ejataka --import path\to\exported-profiles.json
```

Local CLI data (`profiles`, `saved rules`) is stored in `%USERPROFILE%\.ejataka\store.json`.
