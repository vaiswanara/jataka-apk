import { type BirthPanchanga } from "../engine/panchangam";

interface BirthPanchangaCardProps {
  panchanga: BirthPanchanga;
}

export default function BirthPanchangaCard({ panchanga }: BirthPanchangaCardProps) {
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
          <strong>Nakshatra:</strong><span className="highlight-teal">{panchanga.nakshatra.name}-{panchanga.nakshatra.pada}</span>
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
