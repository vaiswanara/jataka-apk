import { Keyboard, X } from "lucide-react";
import "../styles/keyboardShortcuts.css";

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: "Navigation & Quick Jump",
    items: [
      { keys: ["Ctrl", "K"], desc: "Open Quick Command Palette (Cmd+K on Mac)" },
      { keys: ["Ctrl", "`"], desc: "Toggle AstroTerminal (CLI)" },
      { keys: ["F2"], desc: "Toggle AstroTerminal (CLI)" },
      { keys: ["?"], desc: "Open Keyboard Shortcuts Cheat Sheet" },
    ],
  },
  {
    title: "Inside Command Palette (Ctrl+K)",
    items: [
      { keys: ["↑", "↓"], desc: "Move selection up / down" },
      { keys: ["Enter"], desc: "Open selected page, profile, topic, or preset" },
      { keys: ["Esc"], desc: "Close Command Palette or modal" },
    ],
  },
];

export default function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="ksm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ksm-modal">
        <header className="ksm-header">
          <span className="ksm-title">
            <Keyboard size={18} aria-hidden="true" />
            <strong>Keyboard Shortcuts</strong>
          </span>
          <button
            type="button"
            className="ksm-close-btn"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ksm-body">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="ksm-group">
              <h3>{group.title}</h3>
              <ul className="ksm-list">
                {group.items.map((item) => (
                  <li key={item.desc} className="ksm-row">
                    <span className="ksm-desc">{item.desc}</span>
                    <span className="ksm-keys">
                      {item.keys.map((k, idx) => (
                        <span key={k}>
                          {idx > 0 && <span className="ksm-plus">+</span>}
                          <kbd>{k}</kbd>
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
