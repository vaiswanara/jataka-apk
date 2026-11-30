import { useEffect, useMemo, useRef, useState } from "react";
import { getGotraMap, scoreAndRankGotras, type GotraVariant } from "../lib/gotra";
import "../styles/gotraAutocomplete.css";

interface GotraAutocompleteProps {
  value: string;
  selectedId?: string;
  onChange: (text: string, gotraId?: string) => void;
  placeholder?: string;
  inputId?: string;
}

export default function GotraAutocomplete({
  value,
  selectedId,
  onChange,
  placeholder = "Search Gotram or Pravara Rishi...",
  inputId,
}: GotraAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const suggestions = useMemo(
    () => (open ? scoreAndRankGotras(value, 50) : []),
    [open, value],
  );

  const selectedVariant: GotraVariant | undefined = selectedId
    ? getGotraMap()[selectedId]
    : undefined;

  return (
    <div className="gotra-ac-wrap" ref={wrapRef}>
      <input
        id={inputId}
        type="text"
        className="gotra-ac-input"
        placeholder={placeholder}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value, undefined);
          setOpen(true);
        }}
      />
      {selectedVariant && selectedVariant.rishis.length > 0 && (
        <div className="gotra-ac-rishis-preview">
          {selectedVariant.rishis.join(" • ")}
        </div>
      )}
      {open && suggestions.length > 0 && (
        <div className="gotra-ac-dropdown">
          {suggestions.map((g) => (
            <div
              key={g.id}
              className="gotra-ac-item"
              onClick={() => {
                onChange(g.gotra, g.id);
                setOpen(false);
              }}
            >
              <div className="gotra-ac-item-head">
                <span>{g.gotra}</span>
              </div>
              {g.rishis.length > 0 && (
                <div className="gotra-ac-rishis">{g.rishis.join(" • ")}</div>
              )}
              {g.matchReason && (
                <div className="gotra-ac-item-meta">Matched: {g.matchReason}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
