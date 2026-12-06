import { useState, type FormEvent, type RefObject } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { finderEventIncludesSecondPerson, type FinderEvent, type SunriseEvent } from "../lib/sunriseEventRules";

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  events: FinderEvent[];
  onAdd: (label: string, includeSecondPerson: boolean) => void;
  onUpdate: (events: FinderEvent[]) => void;
};

export default function FinderEventManager({ dialog, events, onAdd, onUpdate }: Props) {
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<SunriseEvent>();
  const [includeSecondPerson, setIncludeSecondPerson] = useState(false);
  const [error, setError] = useState("");

  function reset() {
    setLabel("");
    setEditing(undefined);
    setIncludeSecondPerson(false);
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = label.trim();
    if (!name) {
      setError("Enter an event name.");
      return;
    }
    if (events.some(({ id, label }) => id !== editing && label.toLowerCase() === name.toLowerCase())) {
      setError("An event with that name already exists.");
      return;
    }
    try {
      if (editing) onUpdate(events.map((item) => item.id === editing ? { ...item, label: name, includeSecondPerson } : item));
      else onAdd(name, includeSecondPerson);
      reset();
    } catch {
      setError("Could not save the event. Browser storage may be full or unavailable.");
    }
  }

  function update(next: FinderEvent[]) {
    try {
      onUpdate(next);
      setError("");
      return true;
    } catch {
      setError("Could not update the event list. Browser storage may be unavailable.");
      return false;
    }
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...events];
    const destination = index + direction;
    [next[index], next[destination]] = [next[destination], next[index]];
    update(next);
  }

  return <dialog ref={dialog} className="finder-condition-dialog finder-saved-dialog" aria-labelledby="finder-events-title"
    onClose={reset}>
    <div className="finder-condition-content">
      <h2 id="finder-events-title">Manage Event Types</h2>
      <form className="finder-save-current" onSubmit={submit}>
        <label>{editing ? "Edit event name" : "New event name"}
          <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={80} required />
        </label>
        <button type="submit">{editing ? "Save Changes" : "Add Event"}</button>
        {editing && <button type="button" onClick={reset}>Cancel</button>}
        <label className="finder-event-person-toggle">
          <input type="checkbox" checked={includeSecondPerson} onChange={(event) => setIncludeSecondPerson(event.target.checked)} />
          Show second person's birth details
        </label>
      </form>
      <p>New events copy the conditions from {events.find(({ id }) => id === "general")?.label ?? "General Date Search"}.</p>
      {error && <p role="alert" className="finder-error">{error}</p>}
      <ul className="finder-saved-list">
        {events.map(({ id, label: eventLabel, includeSecondPerson: useSecondPerson }, index) => <li key={id}>
          <div><strong>{eventLabel}</strong>{finderEventIncludesSecondPerson(id, useSecondPerson) && <span>Two people</span>}</div>
          <div className="finder-save-toolbar">
            <button type="button" aria-label={`Move ${eventLabel} up`} disabled={index === 0} onClick={() => move(index, -1)}>
              <ChevronUp size={16} aria-hidden="true" />
            </button>
            <button type="button" aria-label={`Move ${eventLabel} down`} disabled={index === events.length - 1} onClick={() => move(index, 1)}>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => {
              setEditing(id);
              setLabel(eventLabel);
              setIncludeSecondPerson(finderEventIncludesSecondPerson(id, useSecondPerson));
              setError("");
            }}>Edit</button>
            <button
              type="button"
              disabled={id === "preset" || events.length === 1}
              title={id === "preset" ? "Preset topic cannot be deleted" : undefined}
              onClick={() => {
                if (id === "preset") return;
                if (window.confirm(`Delete "${eventLabel}" from the event list? Saved searches will remain available.`)
                  && update(events.filter((item) => item.id !== id)) && editing === id) reset();
              }}
            >Delete</button>
          </div>
        </li>)}
      </ul>
    </div>
    <form method="dialog" className="finder-condition-footer"><button type="submit">Done</button></form>
  </dialog>;
}
