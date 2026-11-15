import { engineInfo } from "../engine/panchangam";

export default function AboutView() {
  const info = engineInfo();

  return (
    <section className="panel">
      <h2>గురించి (About)</h2>
      <p className="hint">
        ఈ frontend, <code>panchangam</code> అనే స్వతంత్ర గణన ఇంజిన్‌పై నిర్మించబడింది.
        ఇంజిన్ Rust లో రాయబడి WebAssembly గా కంపైల్ అవుతుంది.
      </p>

      <div className="cards">
        <div className="card">
          <span className="label">Engine Version</span>
          <span className="value">{info.version}</span>
        </div>
        <div className="card">
          <span className="label">Swiss Ephemeris</span>
          <span className="value">{info.swisseph}</span>
        </div>
      </div>

      <h2 style={{ marginTop: 24 }}>నిర్మాణం (Architecture)</h2>
      <table>
        <thead>
          <tr>
            <th>పొర (Layer)</th>
            <th>సాంకేతికత (Tech)</th>
            <th>స్థానం (Location)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Calculation engine (backend)</td>
            <td>Rust → WebAssembly</td>
            <td>
              <code>engine/</code>
            </td>
          </tr>
          <tr>
            <td>Frontend (UI)</td>
            <td>React + TypeScript + Vite</td>
            <td>
              <code>apps/web/</code>
            </td>
          </tr>
          <tr>
            <td>పాత సంస్కరణ (reference only)</td>
            <td>Vanilla JS + Tauri</td>
            <td>
              <code>legacy/</code>
            </td>
          </tr>
        </tbody>
      </table>

      <p className="muted" style={{ marginTop: 14 }}>
        ఇంజిన్ సామర్థ్యాలు: దిన పంచాంగం (ఉదయ తిథి), గ్రహ స్థానాలు, భావ స్పష్టాలు, వర్గ చక్రాలు
        (D1–D60), షడ్బల, అష్టకవర్గ, జైమిని కారకాలు, గ్రహ యుద్ధం, ముహూర్తాలు, వింశోత్తరి దశ.
      </p>
    </section>
  );
}
