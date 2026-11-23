import { useId, useRef, useState, type ReactNode } from "react";
import { CircleHelp, X } from "lucide-react";
import "../styles/helpDialog.css";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "kn", label: "Kannada" },
  { code: "te", label: "Telugu" },
] as const;

export type HelpLanguage = (typeof LANGUAGES)[number]["code"];
export interface HelpDialogCopy {
  title: string;
  close: string;
  languages: string;
}

export default function HelpDialog<Copy extends HelpDialogCopy>({ translations, children, buttonClassName = "help-dialog-button" }: {
  translations: Record<HelpLanguage, Copy>;
  children: (copy: Copy, language: HelpLanguage) => ReactNode;
  buttonClassName?: string;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [language, setLanguage] = useState<HelpLanguage>("te");
  const copy = translations[language];

  return (
    <>
      <button className={buttonClassName} type="button" aria-haspopup="dialog" aria-controls={id}
        onClick={() => dialog.current?.showModal()}>
        <CircleHelp size={18} aria-hidden="true" /> Help
      </button>
      <dialog id={id} ref={dialog} className="help-dialog" lang={language} aria-labelledby={`${id}-title`}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
        <div className="help-dialog-content">
          <header>
            <div className="help-dialog-heading">
              <h2 id={`${id}-title`}>{copy.title}</h2>
              <button className="help-dialog-close" type="button" aria-label={copy.close} onClick={() => dialog.current?.close()}>
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            <div className="help-dialog-languages" role="group" aria-label={copy.languages}>
              {LANGUAGES.map(({ code, label }) => (
                <button key={code} type="button" lang="en" aria-pressed={language === code} onClick={() => {
                  setLanguage(code);
                  dialog.current?.scrollTo({ top: 0 });
                }}>
                  {label}
                </button>
              ))}
            </div>
          </header>
          <div className="help-dialog-body">{children(copy, language)}</div>
        </div>
      </dialog>
    </>
  );
}
