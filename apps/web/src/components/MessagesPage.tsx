import { useState, useEffect } from "react";
import {
  readStoredMessages,
  syncBroadcastMessages,
  markMessageAsRead,
  markAllMessagesAsRead,
  deleteMessage,
  clearAllMessages,
  getMessagesFeedUrl,
  setMessagesFeedUrl,
  DEFAULT_MESSAGES_FEED_URL,
  MESSAGES_CHANGED_EVENT,
  isMessageExpired,
  type BroadcastMessage,
} from "../lib/messages";
import { type AppPageId, HamburgerIcon } from "./Sidebar";
import "../styles/messages.css";

interface MessagesPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
  onNavigatePage?: (pageId: AppPageId) => void;
}

export default function MessagesPage({
  theme = "light",
  onToggleTheme,
  onOpenSidebar,
  onNavigatePage,
}: MessagesPageProps) {
  const [messages, setMessages] = useState<BroadcastMessage[]>(readStoredMessages);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [feedUrlInput, setFeedUrlInput] = useState(getMessagesFeedUrl);

  // Reload messages when storage changes
  useEffect(() => {
    const handleUpdate = () => {
      setMessages(readStoredMessages());
    };
    window.addEventListener(MESSAGES_CHANGED_EVENT, handleUpdate);
    return () => window.removeEventListener(MESSAGES_CHANGED_EVENT, handleUpdate);
  }, []);

  const handleManualSync = async () => {
    setIsSyncing(true);
    setSyncStatus("Checking for updates…");
    try {
      const res = await syncBroadcastMessages();
      setMessages(readStoredMessages());
      if (res.newCount > 0) {
        setSyncStatus(`✓ Found ${res.newCount} new message${res.newCount === 1 ? "" : "s"}!`);
      } else {
        setSyncStatus("✓ All messages are up to date.");
      }
    } catch {
      setSyncStatus("Offline or could not reach broadcast server.");
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncStatus(null), 4000);
    }
  };

  const handleSaveFeedUrl = () => {
    setMessagesFeedUrl(feedUrlInput);
    setShowConfig(false);
    void handleManualSync();
  };

  const handleResetFeedUrl = () => {
    setFeedUrlInput(DEFAULT_MESSAGES_FEED_URL);
    setMessagesFeedUrl(DEFAULT_MESSAGES_FEED_URL);
    setShowConfig(false);
    void handleManualSync();
  };

  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to clear all messages from your inbox?")) {
      clearAllMessages();
      setMessages([]);
    }
  };

  const unreadCount = messages.filter((m) => !m.read).length;

  return (
    <div className="messages-page-shell">
      {/* Top Header Bar */}
      <div className="page-header" style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {onOpenSidebar && (
            <button
              type="button"
              className="header-icon-button"
              onClick={onOpenSidebar}
              aria-label="Open navigation menu"
              title="Open menu"
            >
              <HamburgerIcon />
            </button>
          )}
          <img
            src="./logo.png"
            alt="e-Jataka"
            style={{ height: "40px", width: "40px", objectFit: "contain", borderRadius: "8px" }}
          />
          <div>
            <span className="eyebrow">Student Noticeboard</span>
            <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800 }}>Messages &amp; Notices</h1>
          </div>
        </div>
        {onToggleTheme && (
          <button
            type="button"
            className="theme-toggle header-icon-button"
            onClick={onToggleTheme}
            aria-label="Toggle dark/light theme"
            title="Toggle theme"
          >
            {theme === "light" ? "🌙" : "☀️"}
          </button>
        )}
      </div>

      {/* Action Header Card */}
      <div className="messages-header-wrap">
        <div className="messages-title-area">
          <div className="messages-icon-badge">✉️</div>
          <div>
            <h1>Announcements ({messages.length})</h1>
            <p>
              {unreadCount > 0
                ? `You have ${unreadCount} unread notice${unreadCount === 1 ? "" : "s"}.`
                : "You are all caught up."}
            </p>
          </div>
        </div>

        <div className="messages-header-actions">
          <button
            type="button"
            className="messages-action-btn primary"
            onClick={handleManualSync}
            disabled={isSyncing}
          >
            <span>🔄</span> {isSyncing ? "Checking…" : "Check for Updates"}
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              className="messages-action-btn"
              onClick={markAllMessagesAsRead}
            >
              <span>✓</span> Mark All Read
            </button>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              className="messages-action-btn"
              onClick={handleClearAll}
              title="Clear all messages from inbox"
            >
              <span>🗑️</span> Clear All
            </button>
          )}

          <button
            type="button"
            className="messages-action-btn"
            onClick={() => setShowConfig((prev) => !prev)}
            title="Configure broadcast feed URL"
          >
            <span>⚙️</span> {showConfig ? "Hide Source" : "Source"}
          </button>
        </div>
      </div>

      {syncStatus && (
        <div
          style={{
            padding: "10px 16px",
            borderRadius: "8px",
            background: syncStatus.startsWith("✓") ? "rgba(39, 201, 63, 0.12)" : "rgba(245, 158, 11, 0.12)",
            border: `1px solid ${syncStatus.startsWith("✓") ? "rgba(39, 201, 63, 0.3)" : "rgba(245, 158, 11, 0.3)"}`,
            color: syncStatus.startsWith("✓") ? "#27c93f" : "#d97706",
            fontSize: "13px",
            fontWeight: 600,
            marginBottom: "20px",
          }}
        >
          {syncStatus}
        </div>
      )}

      {/* Source Feed URL Config Box */}
      {showConfig && (
        <div className="messages-config-card">
          <strong style={{ fontSize: "13.5px", color: "var(--text)" }}>
            📡 Broadcast Source URL (GitHub Gist or Repo JSON)
          </strong>
          <p style={{ margin: "0", fontSize: "12.5px", color: "var(--muted)", lineHeight: 1.4 }}>
            Enter the public raw URL of your <code>broadcast.json</code> or GitHub Gist. Students receive
            messages whenever you update that file.
          </p>
          <div className="messages-config-row">
            <input
              type="url"
              className="messages-config-input"
              value={feedUrlInput}
              onChange={(e) => setFeedUrlInput(e.target.value)}
              placeholder="https://gist.githubusercontent.com/.../raw/broadcast.json"
            />
            <button
              type="button"
              className="messages-action-btn primary"
              onClick={handleSaveFeedUrl}
            >
              Save &amp; Sync
            </button>
            <button
              type="button"
              className="messages-action-btn"
              onClick={handleResetFeedUrl}
            >
              Reset to Default
            </button>
          </div>
        </div>
      )}

      {/* Messages List or Empty State */}
      {messages.length === 0 ? (
        <div className="messages-empty-state">
          <div className="messages-empty-icon">📭</div>
          <h3>No announcements yet</h3>
          <p>
            When study notices, class announcements, or astrological updates are broadcasted by Srikanth
            Dharmavaram, they will appear here. Click <strong>"Check for Updates"</strong> above to sync.
          </p>
        </div>
      ) : (
        <div className="messages-list">
          {messages.map((msg) => {
            const isUrgent = msg.priority === "urgent";
            const isImportant = msg.priority === "important";
            const isExpired = isMessageExpired(msg);

            return (
              <article
                key={msg.id}
                className={`message-card ${!msg.read ? "unread" : ""} ${
                  isUrgent ? "priority-urgent" : isImportant ? "priority-important" : ""
                }`}
                style={{ opacity: isExpired ? 0.75 : 1 }}
              >
                <div className="message-card-top">
                  <div className="message-meta-left">
                    {!msg.read && <span className="message-unread-indicator" title="Unread notice" />}
                    <span
                      className={`announcement-badge ${
                        isUrgent ? "urgent" : ""
                      }`}
                    >
                      {isUrgent ? "Urgent" : isImportant ? "Important" : "Notice"}
                    </span>
                    {isExpired && (
                      <span
                        className="announcement-badge"
                        style={{ background: "rgba(100, 116, 139, 0.15)", color: "var(--muted)" }}
                      >
                        Expired
                      </span>
                    )}
                    <span className="announcement-date">{msg.date}</span>
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                    {msg.author || "Srikanth Dharmavaram"}
                  </span>
                </div>

                <h2 className="message-card-title">{msg.title}</h2>

                <p className="message-card-content">{msg.message}</p>

                {msg.link && (
                  <div>
                    <a
                      href={msg.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="message-card-link"
                    >
                      🔗 {msg.linkText || "Open Attached Link / Resource"}
                    </a>
                  </div>
                )}

                <footer className="message-card-footer">
                  <span>{msg.read ? "✓ Read" : "● Unread"}</span>
                  <div className="message-card-actions">
                    <button
                      type="button"
                      className="message-btn-ghost"
                      onClick={() => markMessageAsRead(msg.id, !msg.read)}
                    >
                      {msg.read ? "Mark as unread" : "Mark as read"}
                    </button>
                    <button
                      type="button"
                      className="message-btn-ghost delete"
                      onClick={() => deleteMessage(msg.id)}
                      title="Delete this message"
                    >
                      Delete
                    </button>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
