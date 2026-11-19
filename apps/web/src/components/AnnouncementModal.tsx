import { type BroadcastMessage } from "../lib/messages";
import "../styles/messages.css";

interface AnnouncementModalProps {
  message: BroadcastMessage | null;
  onClose: () => void;
  onNavigateToMessages: () => void;
}

export default function AnnouncementModal({
  message,
  onClose,
  onNavigateToMessages,
}: AnnouncementModalProps) {
  if (!message) return null;

  const isUrgent = message.priority === "urgent";

  return (
    <div
      className="announcement-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-dialog-title"
    >
      <div className="announcement-modal">
        <div className="announcement-modal-header">
          <div className="announcement-header-info">
            <div className="announcement-badge-row">
              <span className={`announcement-badge ${isUrgent ? "urgent" : ""}`}>
                {isUrgent ? "Urgent Notice" : "Teacher Announcement"}
              </span>
              <span className="announcement-date">{message.date}</span>
            </div>
            <h2 id="announcement-dialog-title" className="announcement-title">
              {message.title}
            </h2>
          </div>
          <button
            type="button"
            className="announcement-close-btn"
            onClick={onClose}
            aria-label="Close Announcement"
          >
            ✕
          </button>
        </div>

        <div className="announcement-body">
          {message.message}
          {message.link && (
            <div style={{ marginTop: "12px" }}>
              <a
                href={message.link}
                target="_blank"
                rel="noopener noreferrer"
                className="message-card-link"
              >
                🔗 {message.linkText || "Open Attached Link"}
              </a>
            </div>
          )}
        </div>

        <div className="announcement-author-tag">
          <span>From:</span>
          <strong>{message.author || "Srikanth Dharmavaram (Vaiswanara)"}</strong>
        </div>

        <div className="announcement-actions">
          <button
            type="button"
            className="announcement-btn announcement-btn-secondary"
            onClick={onClose}
          >
            Dismiss
          </button>
          <button
            type="button"
            className="announcement-btn announcement-btn-primary"
            onClick={() => {
              onClose();
              onNavigateToMessages();
            }}
          >
            View in Messages
          </button>
        </div>
      </div>
    </div>
  );
}
