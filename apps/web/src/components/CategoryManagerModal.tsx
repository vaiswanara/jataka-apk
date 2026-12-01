import { useEffect, useState } from "react";
import "./CategoryManagerModal.css";

export interface CategoryManagerItem {
  value: string;
  label: string;
  icon: string;
  color: string;
}

interface CategoryManagerModalProps {
  isOpen: boolean;
  title: string;
  items: CategoryManagerItem[];
  protectedValue: string;
  protectedValues?: string[];
  protectedLabel?: string;
  onClose: () => void;
  onSave: (nextItems: CategoryManagerItem[], deletedValues: string[]) => void;
  onResetDefaults?: () => CategoryManagerItem[];
}

const EMOJI_PRESETS = ["🏷️", "⭐", "💍", "📞", "🔮", "✅", "📌", "💼", "🎓", "🤝", "⏸️", "✖️"];

function slugifyCategory(label: string, existingValues: Set<string>): string {
  const base =
    label
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "custom";
  if (!existingValues.has(base)) return base;
  let idx = 2;
  while (existingValues.has(`${base}_${idx}`)) idx++;
  return `${base}_${idx}`;
}

export default function CategoryManagerModal({
  isOpen,
  title,
  items,
  protectedValue,
  protectedValues,
  protectedLabel,
  onClose,
  onSave,
  onResetDefaults,
}: CategoryManagerModalProps) {
  const protectedSet = new Set([protectedValue, ...(protectedValues ?? [])]);
  const [draft, setDraft] = useState<CategoryManagerItem[]>([]);
  const [deletedValues, setDeletedValues] = useState<string[]>([]);
  const [newIcon, setNewIcon] = useState("🏷️");
  const [newLabel, setNewLabel] = useState("");
  const [newColor, setNewColor] = useState("#2563eb");

  useEffect(() => {
    if (isOpen) {
      setDraft(items.map((item) => ({ ...item })));
      setDeletedValues([]);
      setNewIcon("🏷️");
      setNewLabel("");
      setNewColor("#2563eb");
    }
  }, [isOpen, items]);

  if (!isOpen) return null;

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.length) return;
    const next = [...draft];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setDraft(next);
  };

  const updateItem = (index: number, patch: Partial<CategoryManagerItem>) => {
    setDraft((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  const deleteItem = (index: number) => {
    const target = draft[index];
    if (!target || protectedSet.has(target.value)) return;
    setDeletedValues((prev) => [...prev, target.value]);
    setDraft((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddNew = () => {
    const label = newLabel.trim();
    if (!label) return;
    const existing = new Set(draft.map((d) => d.value));
    const value = slugifyCategory(label, existing);
    setDraft((prev) => [
      ...prev,
      {
        value,
        label,
        icon: newIcon.trim() || "🏷️",
        color: newColor || "#2563eb",
      },
    ]);
    setNewLabel("");
  };

  const handleReset = () => {
    if (!onResetDefaults) return;
    const defaults = onResetDefaults();
    const defaultSet = new Set(defaults.map((d) => d.value));
    const removed = items
      .filter((i) => !defaultSet.has(i.value))
      .map((i) => i.value);
    setDraft(defaults.map((d) => ({ ...d })));
    setDeletedValues(removed);
  };

  const handleSave = () => {
    const cleaned = draft
      .map((item) => ({
        ...item,
        label: item.label.trim() || item.value,
        icon: item.icon.trim() || "🏷️",
      }))
      .filter((item) => item.label.length > 0);
    onSave(cleaned, deletedValues);
    onClose();
  };

  return (
    <div
      className="catmgr-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="catmgr-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="catmgr-header">
          <h3>🏷️ {title}</h3>
          <button type="button" className="catmgr-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="catmgr-body">
          <div className="catmgr-list">
            {draft.map((item, idx) => {
              const isProtected = protectedSet.has(item.value);
              return (
                <div key={item.value} className="catmgr-row">
                  <div className="catmgr-order-btns">
                    <button
                      type="button"
                      className="catmgr-order-btn"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      aria-label={`Move ${item.label} up`}
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className="catmgr-order-btn"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === draft.length - 1}
                      title="Move down"
                      aria-label={`Move ${item.label} down`}
                    >
                      ▼
                    </button>
                  </div>
                  <input
                    type="text"
                    className="catmgr-icon-input"
                    value={item.icon}
                    onChange={(e) => updateItem(idx, { icon: e.target.value })}
                    aria-label={`${item.label} icon`}
                    maxLength={4}
                  />
                  <input
                    type="text"
                    className="catmgr-label-input"
                    value={item.label}
                    onChange={(e) => updateItem(idx, { label: e.target.value })}
                    aria-label={`${item.label} name`}
                  />
                  <input
                    type="color"
                    className="catmgr-color-input"
                    value={item.color}
                    onChange={(e) => updateItem(idx, { color: e.target.value })}
                    aria-label={`${item.label} color`}
                  />
                  <button
                    type="button"
                    className="catmgr-delete-btn"
                    onClick={() => deleteItem(idx)}
                    disabled={isProtected}
                    title={
                      isProtected
                        ? `${item.label} is a required system category and cannot be deleted`
                        : `Delete ${item.label}`
                    }
                    aria-label={`Delete ${item.label}`}
                  >
                    🗑️
                  </button>
                </div>
              );
            })}
          </div>

          <div className="catmgr-add-box">
            <div className="catmgr-add-title">+ Add New Category</div>
            <div className="catmgr-add-row">
              <input
                type="text"
                className="catmgr-icon-input"
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
                aria-label="New category icon"
                maxLength={4}
              />
              <input
                type="text"
                className="catmgr-label-input"
                placeholder="Category name..."
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddNew();
                  }
                }}
                aria-label="New category name"
              />
              <input
                type="color"
                className="catmgr-color-input"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                aria-label="New category color"
              />
              <button
                type="button"
                className="catmgr-add-btn"
                onClick={handleAddNew}
                disabled={!newLabel.trim()}
              >
                + Add
              </button>
            </div>
            <div className="catmgr-emoji-picks">
              {EMOJI_PRESETS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="catmgr-emoji-chip"
                  onClick={() => setNewIcon(emoji)}
                  title={`Use ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <p className="catmgr-note">
            Deleting a category automatically moves any items in it to{" "}
            <strong>{protectedLabel || protectedValue}</strong>.
          </p>
        </div>

        <footer className="catmgr-footer">
          {onResetDefaults && (
            <button type="button" className="catmgr-btn" onClick={handleReset}>
              Reset Defaults
            </button>
          )}
          <div className="catmgr-footer-right">
            <button type="button" className="catmgr-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="catmgr-btn catmgr-btn-primary" onClick={handleSave}>
              Save Changes
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
