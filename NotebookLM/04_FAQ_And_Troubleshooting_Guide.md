# e-Jataka & e-PATA — FAQ & Troubleshooting Guide

> **Purpose of this document:** Answers to common student and practitioner questions, custom rule syntax fixes, backup/sync workflows, and AI study tips.

---

## 1. Custom Condition Syntax — Common Mistakes & Fixes

1. **Lowercase `and` / `or` failing:**
   * **Wrong:** `Gu in H1 and Sk in H7`
   * **Fix:** Use **uppercase** `AND` / `OR` (or `&&` / `||`), e.g., `Gu in H1 AND Sk in H7`.
2. **Dignity / Exaltation on Rahu or Ketu:**
   * **Issue:** Checking `Ra is Exalted` or `Ke is Own`.
   * **Reason:** Dignity states (`Own`, `Exalted`, `Debilitated`, `Combust`, `Retrograde`) apply to the 7 classical planets (Sun through Saturn), excluding Rahu and Ketu.
3. **Mixing Natal & Transit without Dot Notation:**
   * **Wrong:** `Gu in H5` (checks Natal D1 Jupiter in Natal 5th house, not Transit).
   * **Fix:** Use `T.Gu in N.H5` (Transit D1 Jupiter in Natal 5th house) or `T1.Gu from D9.Ch in H5`.
4. **Missing Chart Prefix on Subsequent `OR` Clauses:**
   * **Tip:** If the first `OR` atom has a prefix (`D9: Gu in H1 OR Sk in H1`), the following `OR` atoms inherit `D9`. For `AND`, specify the prefix on each clause if needed (e.g., `D9: Gu in H1 AND D9: Sk in H7`).

---

## 2. Horoscope & Calculation Settings

* **How do I change Ayanamsha?**
  * Go to **Settings** → **Ayanamsha** and choose `Lahiri (Chitrapaksha)`, `Raman`, `Krishnamurti`, `True Chitrapaksha`, etc.
* **My birth city is not listed — what do I do?**
  * On the **Jataka** page, use the **Map Location** selector to pick exact latitude, longitude, and timezone, or save a custom city.
* **How do I compare two different dates or transits quickly?**
  * Switch to **Transit** mode on the **Jataka** page, or open **Dasha & Gochara Lab**, or use `what 2026-12-07` / `timeline 5` in **SSH Terminal**.

---

## 3. Backup, Restore & Google Drive Sync

* **How do I move my saved profiles and lesson progress to another device (Phone ↔ Laptop)?**
  * **Option 1 (Manual):** Go to **Settings** → **Master Backup & Restore** → **Export Master Backup** (`.json`), transfer the file to the other device, and click **Import Master Backup**.
  * **Option 2 (Automatic Cloud Sync):** Go to **Settings** → **Google Drive Sync** → **Connect Google Drive**. Both devices signed into the same Google account will sync saved profiles, custom rules, and lesson watch progress.
* **Does Master Backup include my NotebookLM links?**
  * Lesson NotebookLM links (`notebookUrl`), PDFs, and DOCX notes are maintained centrally by the teacher in `lessons.json` and load automatically whenever you are online.

---

## 4. Studying with NotebookLM (`AI Copy` + `Lessons`)

* **Step-by-Step: Analyze a Real Horoscope Using Class Teachings**
  1. Open **Jataka** and cast the horoscope you want to study.
  2. Click **`✨ AI Copy`** in the top bar (copies Lagna, Birth Time, Place, Ayanamsha, Panchanga, D1 & D9 positions, and active Vimshottari Dasha).
  3. Open the relevant topic's **NotebookLM** from the **Lessons** page (`✨` icon on any lesson card).
  4. Paste the copied chart summary into NotebookLM and ask your question (in **Telugu**, **Kannada**, or **English**).
* **Step-by-Step: Revise a Recorded Class**
  1. Open **Lessons** and click **`▶ Watch`** on a lesson.
  2. Scroll down inside the video player modal to see **4 one-click Study Prompts** (*Key Rules Summary*, *Horoscope Examples*, *5-Question Quiz*, *Common Mistakes*).
  3. Click any prompt to copy it, open NotebookLM, and paste it.
