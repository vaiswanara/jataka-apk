/**
 * Student Learning Progress & Zero-Login Local Storage Utilities for e-PATA
 * Complete privacy: 100% stored in client browser localStorage.
 */

const STORAGE_KEY = 'epata_student_progress_v1';
const UPDATE_EVENT_NAME = 'epata_progress_updated';

/**
 * Generates a unique key for a chapter scoped by language, subject, batch, and chapter code
 */
export function getChapterKey(chapter) {
  if (!chapter) return '';
  const lang = (chapter.language || chapter.lang || 'all').trim().toLowerCase();
  const sub = (chapter.subject || 'all').trim().toLowerCase();
  const batch = (chapter.batch || 'all').trim().toLowerCase();
  const code = String(chapter.chapter || chapter.chapterCode || chapter.id || '').trim().toLowerCase();
  return `${lang}__${sub}__${batch}__${code}`;
}

/**
 * Returns today's date in local 'YYYY-MM-DD' format
 */
export function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns yesterday's date in local 'YYYY-MM-DD' format
 */
export function getYesterdayDateStr() {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Default initial progress schema
 */
export function getDefaultProgress() {
  let defaultLang = 'telugu';
  try {
    const savedNotesLang = localStorage.getItem('epata_notes_pref_lang');
    const savedVideosLang = localStorage.getItem('epata_videos_pref_lang');
    if (savedNotesLang) defaultLang = savedNotesLang.toLowerCase();
    else if (savedVideosLang) defaultLang = savedVideosLang.toLowerCase();
  } catch {}

  return {
    version: 2,
    studentName: 'Learner',
    createdAt: new Date().toISOString(),
    completedChapters: {},
    lastRead: null,
    studyTimeSeconds: 0,
    streak: {
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: getTodayDateStr(),
      history: [getTodayDateStr()]
    },
    bookmarks: [],
    stream: {
      language: defaultLang,
      subjects: [], // empty means all available subjects in this language
      batches: []   // empty means all available batches in this language
    }
  };
}

/**
 * Reads student progress from LocalStorage
 */
export function getProgressData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = getDefaultProgress();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return getDefaultProgress();
    }
    const def = getDefaultProgress();
    return {
      ...def,
      ...parsed,
      completedChapters: parsed.completedChapters || {},
      streak: {
        ...def.streak,
        ...(parsed.streak || {})
      },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      stream: {
        ...def.stream,
        ...(parsed.stream || {})
      }
    };
  } catch (err) {
    console.warn('Failed to parse student progress from localStorage:', err);
    return getDefaultProgress();
  }
}

/**
 * Saves student progress to LocalStorage and notifies active subscribers
 */
export function saveProgressData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT_NAME, { detail: data }));
    }
    return true;
  } catch (err) {
    console.error('Failed to save student progress to localStorage:', err);
    return false;
  }
}

/**
 * Checks if a chapter is completed
 */
export function isChapterCompleted(chapter) {
  if (!chapter) return false;
  const key = getChapterKey(chapter);
  const data = getProgressData();
  return Boolean(data.completedChapters[key]);
}

/**
 * Toggles chapter completion status
 */
export function toggleChapterCompleted(chapter) {
  if (!chapter) return false;
  const key = getChapterKey(chapter);
  const data = getProgressData();
  const isCurrentlyDone = Boolean(data.completedChapters[key]);

  if (isCurrentlyDone) {
    delete data.completedChapters[key];
  } else {
    data.completedChapters[key] = {
      completedAt: new Date().toISOString(),
      chapterCode: chapter.chapter || chapter.id || '',
      title: chapter.title || chapter.chapter || 'Lesson',
      language: chapter.language || chapter.lang || '',
      subject: chapter.subject || '',
      batch: chapter.batch || ''
    };
  }

  // Also update daily streak when completing a lesson
  updateDailyStreak(data);
  saveProgressData(data);
  return !isCurrentlyDone;
}

/**
 * Records the last read chapter when opened by the student
 */
export function recordLastRead(chapter) {
  if (!chapter) return;
  const data = getProgressData();
  data.lastRead = {
    key: getChapterKey(chapter),
    chapterCode: chapter.chapter || chapter.id || '',
    title: chapter.title || chapter.chapter || 'Lesson',
    language: chapter.language || chapter.lang || '',
    subject: chapter.subject || '',
    batch: chapter.batch || '',
    docx_url: chapter.docx_url || '',
    external_url: chapter.external_url || '',
    timestamp: Date.now()
  };
  updateDailyStreak(data);
  saveProgressData(data);
}

/**
 * Adds elapsed reading time in seconds
 */
export function addStudyTime(seconds = 0) {
  if (seconds <= 0) return;
  const data = getProgressData();
  data.studyTimeSeconds = (data.studyTimeSeconds || 0) + Math.round(seconds);
  updateDailyStreak(data);
  saveProgressData(data);
}

/**
 * Updates daily study streak
 */
export function updateDailyStreak(existingData = null) {
  const data = existingData || getProgressData();
  const today = getTodayDateStr();
  const yesterday = getYesterdayDateStr();
  const streak = data.streak || { currentStreak: 0, longestStreak: 0, lastActiveDate: '', history: [] };

  if (streak.lastActiveDate === today) {
    // Already tracked for today
    return data;
  }

  if (streak.lastActiveDate === yesterday) {
    // Consecutive day study
    streak.currentStreak = (streak.currentStreak || 0) + 1;
  } else if (!streak.lastActiveDate) {
    // First day
    streak.currentStreak = 1;
  } else {
    // Missed one or more days, reset to 1
    streak.currentStreak = 1;
  }

  streak.longestStreak = Math.max(streak.longestStreak || 0, streak.currentStreak);
  streak.lastActiveDate = today;

  if (!Array.isArray(streak.history)) {
    streak.history = [];
  }
  if (!streak.history.includes(today)) {
    streak.history.push(today);
  }
  // Keep up to last 90 days history
  if (streak.history.length > 90) {
    streak.history = streak.history.slice(-90);
  }

  data.streak = streak;
  if (!existingData) {
    saveProgressData(data);
  }
  return data;
}

/**
 * Adds a bookmark or quick note
 */
export function addBookmark(chapter, note = '') {
  if (!chapter) return null;
  const data = getProgressData();
  const newBookmark = {
    id: 'bm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    chapterKey: getChapterKey(chapter),
    chapterCode: chapter.chapter || chapter.id || '',
    title: chapter.title || chapter.chapter || 'Study Note',
    language: chapter.language || chapter.lang || '',
    subject: chapter.subject || '',
    batch: chapter.batch || '',
    note: (note || '').trim(),
    createdAt: new Date().toISOString()
  };

  data.bookmarks = [newBookmark, ...(data.bookmarks || [])];
  saveProgressData(data);
  return newBookmark;
}

/**
 * Removes a bookmark by ID
 */
export function removeBookmark(bookmarkId) {
  const data = getProgressData();
  data.bookmarks = (data.bookmarks || []).filter(b => b.id !== bookmarkId);
  saveProgressData(data);
}

/**
 * Formats study time in seconds into readable hours and minutes (e.g. 3h 45m or 25m)
 */
export function formatStudyTime(totalSeconds = 0) {
  if (!totalSeconds || totalSeconds < 60) {
    return '0m';
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

/**
 * Exports student progress as a downloadable JSON backup file
 */
export function exportProgressBackup() {
  const data = getProgressData();
  const today = getTodayDateStr();
  const exportPayload = {
    appName: 'e-PATA Study Reader',
    exportType: 'student_learning_backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: data
  };

  const jsonStr = JSON.stringify(exportPayload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `my_epata_study_backup_${today}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Validates and imports student progress from a JSON string or parsed object
 */
export function importProgressBackup(content) {
  try {
    let parsed = content;
    if (typeof content === 'string') {
      parsed = JSON.parse(content);
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid backup file format.');
    }

    // Support both wrapped exportPayload and direct data object
    const incomingData = parsed.data || parsed;
    if (!incomingData || typeof incomingData !== 'object') {
      throw new Error('No valid study progress data found in file.');
    }

    const def = getDefaultProgress();
    const merged = {
      ...def,
      ...incomingData,
      completedChapters: incomingData.completedChapters || {},
      streak: {
        ...def.streak,
        ...(incomingData.streak || {})
      },
      bookmarks: Array.isArray(incomingData.bookmarks) ? incomingData.bookmarks : [],
      stream: {
        ...def.stream,
        ...(incomingData.stream || {})
      }
    };

    saveProgressData(merged);
    return { success: true, message: 'Study progress restored successfully!' };
  } catch (err) {
    return { success: false, message: err.message || 'Failed to import backup file.' };
  }
}

/**
 * Gets student learning stream configuration (language, subjects, batches)
 */
export function getStudentStream() {
  const data = getProgressData();
  return data.stream || getDefaultProgress().stream;
}

/**
 * Updates student learning stream configuration and notifies listeners
 */
export function saveStudentStream(streamUpdate) {
  const data = getProgressData();
  data.stream = {
    ...(data.stream || getDefaultProgress().stream),
    ...streamUpdate
  };
  saveProgressData(data);
  return data.stream;
}

/**
 * Resets all progress to initial defaults
 */
export function resetAllProgress() {
  const def = getDefaultProgress();
  saveProgressData(def);
  return def;
}
