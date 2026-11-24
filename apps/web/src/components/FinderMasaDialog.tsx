import { useMemo, type RefObject } from "react";
import { X } from "lucide-react";
import type { City } from "../engine/cities";
import type { AyanamshaMode } from "../engine/panchangam";
import { calculateOneYearMasaSchedule } from "../lib/masaTool";

interface Props {
  dialog: RefObject<HTMLDialogElement | null>;
  fromDate: string;
  place: City;
  ayanamsha?: AyanamshaMode;
}

const formatDateDMY = (ms: number, timeZone: string) => {
  try {
    const parts = new Intl.DateTimeFormat("en-IN", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).formatToParts(ms);
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const year = parts.find((p) => p.type === "year")?.value ?? "2026";
    return `${day}-${month}-${year}`;
  } catch {
    const d = new Date(ms);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }
};

export default function FinderMasaDialog({ dialog, fromDate, place, ayanamsha = 1 }: Props) {
  const schedule = useMemo(() => {
    if (!fromDate) return [];
    try {
      return calculateOneYearMasaSchedule(fromDate, place, ayanamsha);
    } catch {
      return [];
    }
  }, [fromDate, place, ayanamsha]);

  return (
    <dialog
      ref={dialog}
      className="finder-condition-dialog finder-masa-dialog"
      aria-labelledby="finder-masa-title"
    >
      <div className="finder-condition-content">
        <div className="finder-masa-dialog-header">
          <div className="finder-masa-dialog-title-row">
            <h2 id="finder-masa-title">Lunar Months (Maasa)</h2>
            <form method="dialog">
              <button
                type="submit"
                className="finder-masa-close-btn"
                aria-label="Close dialog"
                title="Close"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </form>
          </div>
          <p>
            1-Year schedule from <strong>{fromDate}</strong> · {place.name}
          </p>
        </div>

        <div className="finder-masa-table-container">
          <table className="finder-masa-table">
            <thead>
              <tr>
                <th>Lunar Month</th>
                <th className="finder-masa-date-col">Start Date</th>
                <th className="finder-masa-date-col">End Date</th>
              </tr>
            </thead>
            <tbody>
              {schedule.length === 0 ? (
                <tr>
                  <td colSpan={3} style={{ textAlign: "center", padding: "1.5rem" }}>
                    No lunar month details available.
                  </td>
                </tr>
              ) : (
                schedule.map((item) => (
                  <tr key={`${item.name}-${item.start}`}>
                    <td>
                      <div className="finder-masa-name-col">
                        <strong>{item.name}</strong>
                        {item.isAdhika && (
                          <span className="finder-masa-badge finder-masa-badge-adhika">
                            Adhika
                          </span>
                        )}
                        {item.isNija && (
                          <span className="finder-masa-badge finder-masa-badge-nija">
                            Nija
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="finder-masa-date-col">
                      {formatDateDMY(item.start, place.timeZone)}
                    </td>
                    <td className="finder-masa-date-col">
                      {formatDateDMY(item.end, place.timeZone)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="finder-masa-note">
          Based on the Amanta lunar reckoning (Shukla Pratipada to Amavasya).
        </p>
      </div>
    </dialog>
  );
}
