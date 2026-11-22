import { Fragment, useRef, useState } from "react";
import { CircleHelp, X } from "lucide-react";
import { HELP_FEATURES, HELP_LANGUAGES, RESEARCH_HELP_COPY, type HelpLanguage } from "./researchHelpCopy";

const features = Object.keys(HELP_FEATURES) as (keyof typeof HELP_FEATURES)[];

export default function ResearchHelp() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [language, setLanguage] = useState<HelpLanguage>("te");
  const copy = RESEARCH_HELP_COPY[language];

  return (
    <>
      <button className="research-help-button" type="button" aria-haspopup="dialog" aria-controls="research-help"
        onClick={() => dialog.current?.showModal()}>
        <CircleHelp size={18} aria-hidden="true" /> Help
      </button>
      <dialog id="research-help" ref={dialog} className="research-help-dialog" lang={language} aria-labelledby="research-help-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
        <div className="research-help-content">
          <header>
            <div className="research-help-heading">
              <h2 id="research-help-title">{copy.title}</h2>
              <button className="research-help-close" type="button" aria-label={copy.close} onClick={() => dialog.current?.close()}>
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            <div className="research-help-languages" role="group" aria-label={copy.languages}>
              {HELP_LANGUAGES.map(({ code, label }) => (
                <button key={code} type="button" lang="en" aria-pressed={language === code} onClick={() => {
                  setLanguage(code);
                  dialog.current?.scrollTo({ top: 0 });
                }}>
                  {label}
                </button>
              ))}
            </div>
          </header>
          <div className="research-help-body">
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
            <section className="research-help-exercise" aria-labelledby="research-help-exercise">
              <h3 id="research-help-exercise">{copy.exerciseTitle}</h3>
              <p><strong>{copy.exerciseExample}</strong></p>
              {copy.exercise.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          </div>
        </div>
      </dialog>
    </>
  );
}
