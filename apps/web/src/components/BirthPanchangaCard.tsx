import { type BirthPanchanga } from "../engine/panchangam";
import { getNaamaAkshara } from "../lib/naamaAkshara";

interface BirthPanchangaCardProps {
  panchanga: BirthPanchanga;
}

export default function BirthPanchangaCard({ panchanga }: BirthPanchangaCardProps) {
  const naama = getNaamaAkshara(panchanga.nakshatra.index, panchanga.nakshatra.pada);
  return (
    <section className="panchanga-card" aria-label="Birth Panchanga Details">
      <div className="section-title-wrap">
        <h3 className="section-title">
          <span className="section-icon">📜</span> Panchanga
        </h3>
      </div>

      <div className="panchanga-text-list">
        <div className="panchanga-text-row">
          <strong>Tithi:</strong><span className="highlight-gold">{panchanga.tithi.displayName}</span>
        </div>
        <div className="panchanga-text-row">
          <strong>Vara:</strong><span>{panchanga.vara.displayName}</span>
        </div>
        <div className="panchanga-text-row">
          <strong>Nakshatra:</strong>
          <span className="highlight-teal">
            {panchanga.nakshatra.name}-{panchanga.nakshatra.pada}
            {naama ? ` (${naama.label})` : ""}
          </span>
        </div>
        <div className="panchanga-text-row">
          <strong>Yoga:</strong><span>{panchanga.yoga.name}</span>
        </div>
        <div className="panchanga-text-row">
          <strong>Karana:</strong><span>{panchanga.karana.name}</span>
        </div>
      </div>
    </section>
  );
}
