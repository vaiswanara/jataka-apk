import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { getChangelogGroups, type ChangelogCategory } from "../lib/changelog";
import { APP_DISPLAY_NAME } from "../lib/appVersion";
import { BUILD_INFO } from "../lib/buildInfo";
import "../styles/whatsNewModal.css";

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type CategoryFilter = "All" | "Added" | "Modified" | "Fixed";

const CATEGORY_LABELS: Record<ChangelogCategory, string> = {
  Added: "New",
  Modified: "Improved",
  Fixed: "Fixed",
  Other: "Update",
};

export default function WhatsNewModal({ isOpen, onClose }: WhatsNewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState<CategoryFilter>("All");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const groups = useMemo(() => getChangelogGroups(), []);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups
      .map((group) => ({
        ...group,
        entries: group.entries.filter((entry) => {
          if (filter !== "All" && entry.category !== filter) return false;
          if (!q) return true;
          return (
            entry.title.toLowerCase().includes(q) ||
            entry.summary.toLowerCase().includes(q) ||
            group.displayDate.toLowerCase().includes(q) ||
            group.date.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((group) => group.entries.length > 0);
  }, [groups, filter, query]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="whats-new-dialog"
      aria-labelledby="whats-new-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="whats-new-shell">
        <header className="whats-new-header">
          <div className="whats-new-title-row">
            <div className="whats-new-title-wrap">
              <span className="whats-new-icon" aria-hidden="true">
                <Sparkles size={18} />
              </span>
              <div>
                <h2 id="whats-new-title">What&apos;s New in {APP_DISPLAY_NAME}</h2>
                <p className="whats-new-subtitle">
                  Build #{BUILD_INFO.build} ({BUILD_INFO.commit}) &middot; Recent features &amp; improvements
                </p>
              </div>
            </div>
            <button
              type="button"
              className="whats-new-close-btn"
              onClick={onClose}
              aria-label="Close What's New"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="whats-new-controls">
            <div className="whats-new-chips" role="group" aria-label="Filter updates by category">
              {(["All", "Added", "Modified", "Fixed"] as CategoryFilter[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`whats-new-chip ${filter === item ? "active" : ""}`}
                  onClick={() => setFilter(item)}
                >
                  {item === "All" ? "All" : CATEGORY_LABELS[item]}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="whats-new-search"
              placeholder="Search updates..."
              aria-label="Search updates"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </header>

        <div className="whats-new-body">
          {filteredGroups.length === 0 ? (
            <p className="whats-new-empty">No updates match your current filter.</p>
          ) : (
            filteredGroups.map((group) => (
              <section key={group.date} className="whats-new-day-group" aria-label={group.displayDate}>
                <h3 className="whats-new-date-heading">
                  <span>{group.displayDate}</span>
                  <span className="whats-new-date-count">{group.entries.length}</span>
                </h3>
                <ul className="whats-new-entry-list">
                  {group.entries.map((entry) => (
                    <li key={entry.id} className="whats-new-entry">
                      <div className="whats-new-entry-meta">
                        <span className={`whats-new-badge badge-${entry.category.toLowerCase()}`}>
                          {CATEGORY_LABELS[entry.category]}
                        </span>
                        {entry.time && <time className="whats-new-time">{entry.time}</time>}
                      </div>
                      <h4 className="whats-new-entry-title">{entry.title}</h4>
                      {entry.summary && <p className="whats-new-entry-summary">{entry.summary}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </dialog>
  );
}
