---
description: Automatically log all code changes with date and timestamp to CHANGELOG.md (latest on top).
trigger: always_on
---

# Automatic Changelog Rule

Whenever you add a feature, modify existing code, or fix a bug in this repository:
1. Update `CHANGELOG.md` in the repository root (`d:\CODE\CODEX Plus\e-Jataka 3.0\CHANGELOG.md`).
2. Always add new entries **at the top** under the corresponding `## YYYY-MM-DD` date heading (create a new date heading at the top if it's a new day).
3. Include the local timestamp (`HH:MM IST`), category (`[Added]`, `[Modified]`, or `[Fixed]`), a short title, the affected file path(s), and a concise 1–2 line summary of what changed.
