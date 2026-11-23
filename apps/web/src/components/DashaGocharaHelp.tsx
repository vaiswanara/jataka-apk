import HelpDialog from "./HelpDialog";
import { DASHA_GOCHARA_HELP_COPY } from "./dashaGocharaHelpCopy";

export default function DashaGocharaHelp() {
  return (
    <HelpDialog translations={DASHA_GOCHARA_HELP_COPY}>
      {(copy) => (
        <>
          <p>{copy.intro}</p>
          {copy.sections.map(({ title, steps }) => (
            <section key={title}>
              <h3>{title}</h3>
              <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
            </section>
          ))}
          <section className="help-dialog-exercise">
            <h3>{copy.exercise.title}</h3>
            {copy.exercise.steps.map((step) => <p key={step}>{step}</p>)}
          </section>
        </>
      )}
    </HelpDialog>
  );
}
