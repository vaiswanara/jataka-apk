import type { BookmarksMap, Lesson, WatchProgressItem, WatchProgressMap } from "./epata";

export type LessonFilter = "all" | "favorites" | "notes" | "unwatched" | "completed";
export type LessonScope = "course" | "all";

interface LessonSelection {
  playlist: string;
  query: string;
  scope: LessonScope;
  filter: LessonFilter;
  progress: WatchProgressMap;
  bookmarks: BookmarksMap;
  reverse: boolean;
}

export function selectLessons(lessons: Lesson[], selection: LessonSelection) {
  const { playlist, query, scope, filter, progress, bookmarks, reverse } = selection;
  const terms = query.normalize("NFC").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = lessons.filter((lesson) => {
    if (lesson.status !== "ON") return false;
    if (filter !== "favorites" && scope === "course" && lesson.playlist !== playlist) return false;

    const { videoId, pdfLink, docxUrl, markdownUrl, resources } = lesson;
    const watched = videoId ? Boolean(progress[videoId]?.watched) : false;
    if (filter === "favorites" && (!videoId || !bookmarks[videoId])) return false;
    const hasNotesResource = Array.isArray(resources) && resources.some(
      (r) => (r.type === "pdf" || r.type === "docx" || r.type === "markdown") && Boolean(r.url?.trim())
    );
    if (filter === "notes" && !pdfLink?.trim() && !docxUrl?.trim() && !markdownUrl?.trim() && !hasNotesResource) return false;
    if (filter === "completed" && !watched) return false;
    if (filter === "unwatched" && (!videoId || watched)) return false;

    const searchable = `${lesson.title} ${lesson.id} ${lesson.playlist}`.normalize("NFC").toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
  return reverse ? results.reverse() : results;
}

export function lessonPlayback(progress?: WatchProgressItem) {
  if (progress?.watched) return { label: "Watch Again", start: 0, inProgress: false };
  const time = progress?.lastPosition ?? 0;
  if (!Number.isFinite(time) || time < 1) return { label: "Start Lesson", start: 0, inProgress: false };
  const start = Math.floor(time);
  const hours = Math.floor(start / 3600);
  const minutes = Math.floor(start / 60) % 60;
  const seconds = String(start % 60).padStart(2, "0");
  const offset = hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
  return { label: `Continue · ${offset}`, start, inProgress: true };
}

export function nextCourseLesson(course: Lesson[], progress: WatchProgressMap, lastLessonId: string) {
  const playable = course.filter((lesson) => lesson.status === "ON" && lesson.videoId);
  const last = playable.find((lesson) => lesson.id === lastLessonId)
    ?? playable.find((lesson) => lesson.videoId === lastLessonId);
  const progressFor = (lesson: Lesson) => lesson.videoId ? progress[lesson.videoId] : undefined;
  if (last && lessonPlayback(progressFor(last)).inProgress) return last;

  let recent: Lesson | undefined;
  for (const lesson of playable) {
    const entry = progressFor(lesson);
    if (lessonPlayback(entry).inProgress && (!recent || (entry?.updatedAt ?? 0) > (progressFor(recent)?.updatedAt ?? 0))) {
      recent = lesson;
    }
  }
  return recent ?? playable.find((lesson) => !progressFor(lesson)?.watched) ?? last ?? playable[0];
}
