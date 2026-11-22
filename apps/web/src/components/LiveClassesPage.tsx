import { useEffect, useState } from "react";
import { CalendarDays, Clock, ExternalLink, RefreshCw, Video } from "lucide-react";
import { loadLiveClasses, type LiveClass } from "../lib/liveClasses";
import "../styles/studentLearning.css";
import "../styles/liveClasses.css";

const dateInIndia = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric",
});
const timeInIndia = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true,
});

interface CountdownState {
  canJoin: boolean;
  isLive: boolean;
  label: string;
  badgeClass: string;
}

function getCountdownState(start: number, end: number, now: number): CountdownState {
  if (now >= start && now <= end) {
    return {
      canJoin: true,
      isLive: true,
      label: "Live Now · In progress",
      badgeClass: "live-classes-badge-live",
    };
  }

  const diff = start - now;
  if (diff <= 0) {
    return {
      canJoin: false,
      isLive: false,
      label: "Class concluded",
      badgeClass: "live-classes-badge-ended",
    };
  }

  const MS_IN_HOUR = 60 * 60 * 1000;
  const MS_IN_DAY = 24 * MS_IN_HOUR;

  // Less than 24 hours: Display remaining Time (Hours & Minutes) and show Google Meet Link
  if (diff <= MS_IN_DAY) {
    const hours = Math.floor(diff / MS_IN_HOUR);
    const minutes = Math.floor((diff % MS_IN_HOUR) / (60 * 1000));

    let timeText = "";
    if (hours > 0 && minutes > 0) {
      timeText = `Starts in ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      timeText = `Starts in ${hours} ${hours === 1 ? "hour" : "hours"}`;
    } else if (minutes > 0) {
      timeText = `Starts in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
    } else {
      timeText = "Starting in less than a minute";
    }

    return {
      canJoin: true,
      isLive: false,
      label: timeText,
      badgeClass: "live-classes-badge-soon",
    };
  }

  // More than 24 hours: Display remaining Days and hide Google Meet Link
  const days = Math.ceil(diff / MS_IN_DAY);
  return {
    canJoin: false,
    isLive: false,
    label: `Starts in ${days} ${days === 1 ? "day" : "days"}`,
    badgeClass: "live-classes-badge-days",
  };
}

export default function LiveClassesPage() {
  const [schedule, setSchedule] = useState<LiveClass[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const controller = new AbortController();
    loadLiveClasses(controller.signal).then((classes) => {
      if (controller.signal.aborted) return;
      setSchedule(classes);
      setNow(Date.now());
      setStatus("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setStatus("error");
    });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const upcoming = schedule.filter(({ end }) => end > now);
  return (
    <main className="student-learning-page live-classes-page">
      <header className="student-learning-header">
        <div className="student-learning-header-icon"><CalendarDays size={28} aria-hidden="true" /></div>
        <div>
          <h1>Live Classes</h1>
          <p>Class schedule · India Standard Time (IST)</p>
        </div>
      </header>
      <section aria-labelledby="live-classes-upcoming">
        <div className="student-learning-intro">
          <h2 id="live-classes-upcoming">Upcoming classes</h2>
          <button className="student-learning-detail-link" type="button" disabled={status === "loading"} onClick={() => {
            setStatus("loading");
            setRefresh((previous) => previous + 1);
          }}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </button>
        </div>
        {status === "loading" && <p role="status">Loading class schedule…</p>}
        {status === "error" && <p role="alert">The class schedule could not be loaded. Try Refresh.</p>}
        {status === "ready" && (upcoming.length === 0
          ? <p>No classes are scheduled yet.</p>
          : <ul className="live-classes-list">
            {upcoming.map(({ id, title, start, end, meetUrl }) => {
              const countdown = getCountdownState(start, end, now);

              return (
                <li key={id} className="student-learning-details live-classes-item">
                  <div className="live-classes-info">
                    <div className="live-classes-title-row">
                      <h3>{title}</h3>
                      <span className={`live-classes-countdown-badge ${countdown.badgeClass}`}>
                        {countdown.isLive ? (
                          <span className="live-classes-pulse-dot" aria-hidden="true" />
                        ) : countdown.canJoin ? (
                          <Clock size={13} aria-hidden="true" />
                        ) : (
                          <CalendarDays size={13} aria-hidden="true" />
                        )}
                        <span>{countdown.label}</span>
                      </span>
                    </div>

                    <p>
                      <time dateTime={new Date(start).toISOString()}>
                        {dateInIndia.format(start)} · {timeInIndia.format(start)}
                      </time>
                      {" – "}
                      <time dateTime={new Date(end).toISOString()}>
                        {dateInIndia.format(end) === dateInIndia.format(start)
                          ? timeInIndia.format(end)
                          : `${dateInIndia.format(end)} · ${timeInIndia.format(end)}`}
                      </time>{" "}
                      IST
                    </p>
                  </div>

                  {countdown.canJoin && (
                    <div className="live-classes-action">
                      <a
                        className={`student-learning-apply ${countdown.isLive ? "live-classes-btn-live" : ""}`}
                        href={meetUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Join Google Meet for ${title} (opens in a new tab)`}
                      >
                        <Video size={16} aria-hidden="true" />
                        Join Google Meet <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>)}
      </section>
    </main>
  );
}
