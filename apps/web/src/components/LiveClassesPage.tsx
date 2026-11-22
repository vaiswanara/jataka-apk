import { useEffect, useState } from "react";
import { CalendarDays, ExternalLink, RefreshCw } from "lucide-react";
import { loadLiveClasses, type LiveClass } from "../lib/liveClasses";
import "../styles/studentLearning.css";
import "../styles/liveClasses.css";

const dateInIndia = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric",
});
const timeInIndia = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true,
});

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
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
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
            {upcoming.map(({ id, title, start, end, meetUrl }) => (
              <li key={id} className="student-learning-details live-classes-item">
                <div>
                  <h3>{title}</h3>
                  <p><time dateTime={new Date(start).toISOString()}>{dateInIndia.format(start)} · {timeInIndia.format(start)}</time>
                    {" – "}<time dateTime={new Date(end).toISOString()}>{dateInIndia.format(end) === dateInIndia.format(start)
                      ? timeInIndia.format(end) : `${dateInIndia.format(end)} · ${timeInIndia.format(end)}`}</time> IST
                  </p>
                  {start <= now && <p className="live-classes-current">Scheduled now</p>}
                </div>
                <a className="student-learning-apply" href={meetUrl} target="_blank" rel="noreferrer" aria-label={`Join Google Meet for ${title} (opens in a new tab)`}>
                  Join Google Meet <ExternalLink size={16} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>)}
      </section>
    </main>
  );
}
