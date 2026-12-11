import { useI18n, type Lang } from "../i18n/I18nProvider";

const LANGS: Lang[] = ["es", "en"];

export function LanguageToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("lang.switchTo")}
      className="inline-flex overflow-hidden rounded-md border border-mist-700 text-xs font-semibold min-[360px]:text-sm"
    >
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={
            "px-1.5 py-1 uppercase min-[360px]:px-2 sm:px-3 transition-colors " +
            (lang === l ? "bg-brass-500 text-ink" : "text-mist-300 hover:bg-storm-800")
          }
        >
          {l}
        </button>
      ))}
    </div>
  );
}
