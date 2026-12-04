import { useState, type FormEvent, type RefObject } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { AnalyzerTopic } from "../lib/jatakaAnalyzer";

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  topics: AnalyzerTopic[];
  onAdd: (label: string) => void;
  onUpdate: (topics: AnalyzerTopic[]) => void;
};

export default function AnalyzerTopicManager({ dialog, topics, onAdd, onUpdate }: Props) {
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState("");

  function reset() {
    setLabel("");
    setEditing(undefined);
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = label.trim();
    if (!name) {
      setError("Enter a topic name.");
      return;
    }
    if (topics.some(({ id, label: tLabel }) => id !== editing && tLabel.toLowerCase() === name.toLowerCase())) {
      setError("A topic with that name already exists.");
      return;
    }
    try {
      if (editing) onUpdate(topics.map((item) => item.id === editing ? { ...item, label: name } : item));
      else onAdd(name);
      reset();
    } catch {
      setError("Could not save the topic. Browser storage may be full or unavailable.");
    }
  }

  function update(next: AnalyzerTopic[]) {
    try {
      onUpdate(next);
      setError("");
      return true;
    } catch {
      setError("Could not update the topic list. Browser storage may be unavailable.");
      return false;
    }
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...topics];
    const destination = index + direction;
    [next[index], next[destination]] = [next[destination], next[index]];
    update(next);
  }

  return (
    <dialog
      ref={dialog}
      className="finder-condition-dialog finder-saved-dialog"
      aria-labelledby="analyzer-topics-title"
      onClose={reset}
    >
      <div className="finder-condition-content">
        <h2 id="analyzer-topics-title">Manage Topics</h2>
        <form className="finder-save-current" onSubmit={submit}>
          <label>
            {editing ? "Edit topic name" : "New topic name"}
            <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={80} required />
          </label>
          <button type="submit">{editing ? "Save Changes" : "Add Topic"}</button>
          {editing && <button type="button" onClick={reset}>Cancel</button>}
        </form>
        <p>New topics copy the conditions from {topics.find(({ id }) => id === "general")?.label ?? "General"}.</p>
        {error && <p role="alert" className="finder-error">{error}</p>}
        <ul className="finder-saved-list">
          {topics.map(({ id, label: topicLabel }, index) => (
            <li key={id}>
              <div><strong>{topicLabel}</strong></div>
              <div className="finder-save-toolbar">
                <button
                  type="button"
                  aria-label={`Move ${topicLabel} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ChevronUp size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${topicLabel} down`}
                  disabled={index === topics.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(id);
                    setLabel(topicLabel);
                    setError("");
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={id === "preset" || topics.length === 1}
                  title={id === "preset" ? "Preset topic cannot be deleted" : undefined}
                  onClick={() => {
                    if (id === "preset") return;
                    if (window.confirm(`Delete "${topicLabel}" from the topic list?`)
                      && update(topics.filter((item) => item.id !== id)) && editing === id) reset();
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <form method="dialog" className="finder-condition-footer">
        <button type="submit">Done</button>
      </form>
    </dialog>
  );
}
