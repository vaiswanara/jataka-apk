import { Fragment } from "react";
import HelpDialog from "./HelpDialog";
import { HELP_FEATURES, RESEARCH_HELP_COPY } from "./researchHelpCopy";

const features = Object.keys(HELP_FEATURES) as (keyof typeof HELP_FEATURES)[];

export default function ResearchHelp() {
  return (
    <HelpDialog translations={RESEARCH_HELP_COPY}>
      {(copy, language) => (
        <>
          <p>{copy.intro}</p>
          <section aria-labelledby="research-help-search">
            <h3 id="research-help-search">{copy.searchTitle}</h3>
            <ol>{copy.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          </section>
          <section aria-labelledby="research-help-results">
            <h3 id="research-help-results">{copy.resultsTitle}</h3>
            <dl>
              {features.map((feature) => (
                <Fragment key={feature}>
                  <dt>
                    {copy.results[feature].label}
                    {language !== "en" && <span lang="en"> ({HELP_FEATURES[feature]})</span>}
                  </dt>
                  <dd>{copy.results[feature].description}</dd>
                </Fragment>
              ))}
            </dl>
          </section>
          <section className="help-dialog-exercise" aria-labelledby="research-help-exercise">
            <h3 id="research-help-exercise">{copy.exerciseTitle}</h3>
            <p><strong>{copy.exerciseExample}</strong></p>
            {copy.exercise.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        </>
      )}
    </HelpDialog>
  );
}
