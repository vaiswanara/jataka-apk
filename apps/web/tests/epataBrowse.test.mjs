import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});
after(() => server.close());

const { lessonPlayback, nextCourseLesson, selectLessons } = await server.ssrLoadModule("/src/lib/epataBrowse.ts");

const lesson = (id, playlist, fields = {}) => ({ id, playlist, title: id, videoId: id, status: "ON", ...fields });
const entry = (lastPosition, watched = false, updatedAt = 0) => ({ lastPosition, duration: 7200, watched, updatedAt });
const basic = lesson("KA01", "Fundamentals", { title: "Introduction to Jyotisha", pdfLink: "notes.pdf" });
const advanced = lesson("KA02", "Chart Reading", { title: "Jyotisha Case Study", docxUrl: "notes.docx" });
const practice = lesson("KA03", "Fundamentals");
const worksheet = lesson("KA04", "Fundamentals", { videoId: undefined, docxUrl: "worksheet.docx" });
const mdOnly = lesson("KA06", "Fundamentals", { videoId: undefined, markdownUrl: "https://example.test/notes/ka06.md" });
const inactive = lesson("KA05", "Fundamentals", { status: "OFF", pdfLink: "old.pdf" });
const lessons = [basic, advanced, practice, worksheet, mdOnly, inactive];
const selection = { playlist: "Fundamentals", scope: "course", filter: "all", query: "", progress: {}, bookmarks: {}, reverse: false };

test("search matches lesson codes and titles within the requested course scope", () => {
  assert.deepEqual(selectLessons(lessons, { ...selection, query: "jyotisha" }), [basic]);
  assert.deepEqual(selectLessons(lessons, { ...selection, scope: "all", query: "KA02 case study" }), [advanced]);
  assert.deepEqual(selectLessons(lessons, { ...selection, filter: "favorites", bookmarks: { KA02: true, KA05: true } }), [advanced]);
});

test("notes include PDF, DOCX, and Markdown, and unwatched contains playable lessons", () => {
  assert.deepEqual(selectLessons(lessons, { ...selection, scope: "all", filter: "notes" }), [basic, advanced, worksheet, mdOnly]);
  assert.deepEqual(selectLessons(lessons, { ...selection, filter: "unwatched", progress: { KA01: entry(7200, true) } }), [practice]);
});

test("playback actions use saved timestamps and restart completed lessons", () => {
  assert.deepEqual(lessonPlayback(), { label: "Start Lesson", start: 0, inProgress: false });
  assert.deepEqual(lessonPlayback(entry(92.9)), { label: "Continue · 1:32", start: 92, inProgress: true });
  assert.deepEqual(lessonPlayback(entry(3662)), { label: "Continue · 1:01:02", start: 3662, inProgress: true });
  assert.deepEqual(lessonPlayback(entry(6500, true)), { label: "Watch Again", start: 0, inProgress: false });
});

test("the course action resumes within the course and skips notes-only lessons", () => {
  const course = [worksheet, basic, practice, inactive];
  const progress = { KA01: entry(90, false, 1), KA03: entry(200, false, 2), KA02: entry(300, false, 3) };
  assert.equal(nextCourseLesson(course, progress, "KA02"), practice);
  assert.equal(nextCourseLesson(course, progress, "KA01"), basic);
  assert.equal(nextCourseLesson(course, { KA01: entry(7200, true) }, "KA01"), practice);
  assert.equal(nextCourseLesson(course, { KA01: entry(7200, true), KA03: entry(7200, true) }, "KA03"), practice);
  assert.equal(nextCourseLesson([worksheet, inactive], {}, ""), undefined);
});
