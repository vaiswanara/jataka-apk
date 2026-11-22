import { Telescope } from "lucide-react";
import PlanetPlacementTool from "./PlanetPlacementTool";
import ResearchHelp from "./ResearchHelp";
import "../styles/studentLearning.css";
import "../styles/tools.css";
import "../styles/research.css";

export default function ResearchPage() {
  return (
    <main className="student-learning-page tools-page research-page">
      <header className="student-learning-header">
        <div className="student-learning-header-icon"><Telescope size={28} aria-hidden="true" /></div>
        <div>
          <h1>Research</h1>
          <h2 id="placement-finder-title">Planet Placement Finder</h2>
        </div>
        <ResearchHelp />
      </header>
      <section className="research-finder" aria-labelledby="placement-finder-title">
        <PlanetPlacementTool />
      </section>
    </main>
  );
}
