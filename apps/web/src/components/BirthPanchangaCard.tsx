import React from "react";
import { type BirthPanchanga } from "../engine/panchangam";

interface BirthPanchangaCardProps {
  panchanga: BirthPanchanga;
}

export default function BirthPanchangaCard({ panchanga }: BirthPanchangaCardProps) {
  return (
    <div className="jataka-card panchanga-card" aria-label="Birth Panchanga Details">
      <div className="section-title-wrap">
        <h3 className="section-title">
          <span className="section-icon">📜</span> Panchanga
        </h3>
      </div>

      <div className="panchanga-anga-grid">
        {/* 1. Tithi */}
        <div className="anga-item">
          <span className="anga-label">Tithi</span>
          <span className="anga-val highlight-gold">{panchanga.tithi.displayName}</span>
        </div>

        {/* 2. Vara */}
        <div className="anga-item">
          <span className="anga-label">Vara</span>
          <span className="anga-val">{panchanga.vara.displayName}</span>
        </div>

        {/* 3. Nakshatra */}
        <div className="anga-item">
          <span className="anga-label">Nakshatra</span>
          <span className="anga-val highlight-teal">{panchanga.nakshatra.displayName}</span>
        </div>

        {/* 4. Yoga */}
        <div className="anga-item">
          <span className="anga-label">Yoga</span>
          <span className="anga-val">{panchanga.yoga.name}</span>
        </div>

        {/* 5. Karana */}
        <div className="anga-item">
          <span className="anga-label">Karana</span>
          <span className="anga-val">{panchanga.karana.name}</span>
        </div>
      </div>
    </div>
  );
}
