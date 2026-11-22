import { Fragment, useState, type ReactNode } from "react";

interface MobilePlanetCardProps<Row> {
  label: string;
  rows: Row[];
  getId: (row: Row) => string;
  getName: (row: Row) => string;
  getDetails: (row: Row) => Array<{ label: string; value: ReactNode }>;
}

export default function MobilePlanetCard<Row>({ label, rows, getId, getName, getDetails }: MobilePlanetCardProps<Row>) {
  const [selectedId, setSelectedId] = useState("");
  const selected = rows.find((row) => getId(row) === selectedId) ?? rows[0];
  if (!selected) return null;

  return (
    <div className="jataka-mobile-planet">
      <label>
        {label}
        <select value={getId(selected)} onChange={(event) => setSelectedId(event.target.value)}>
          {rows.map((row) => <option key={getId(row)} value={getId(row)}>{getName(row)}</option>)}
        </select>
      </label>
      <dl aria-live="polite">
        {getDetails(selected).map(({ label: term, value }) => (
          <Fragment key={term}><dt>{term}</dt><dd>{value}</dd></Fragment>
        ))}
      </dl>
    </div>
  );
}
