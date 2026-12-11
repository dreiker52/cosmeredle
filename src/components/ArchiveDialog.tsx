import { useI18n, type Lang } from "../i18n/I18nProvider";
import { dateForDay } from "../lib/daily";
import { load, progressFor } from "../lib/storage";
import { currentDay } from "../game/useGame";
import { Modal } from "./Modal";

/** Fecha legible del día `day` (p. ej. "21 de noviembre de 2026"). */
export function formatDay(day: number, lang: Lang): string {
  return new Date(`${dateForDay(day)}T00:00:00Z`).toLocaleDateString(lang, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

interface Props {
  /** Día que se está jugando ahora (null = el de hoy). */
  playing: number | null;
  /** null = volver al día de hoy. */
  onSelect: (day: number | null) => void;
  onClose: () => void;
}

export function ArchiveDialog({ playing, onSelect, onClose }: Props) {
  const { t, lang } = useI18n();
  const today = currentDay();
  const data = load();
  const days = Array.from({ length: today }, (_, i) => today - 1 - i);

  const status = (day: number): string => {
    const p = progressFor(data, day);
    if (!p || p.guesses.length === 0) return t("archive.notPlayed");
    const n = p.guesses.length;
    if (p.solved) return n === 1 ? t("archive.solvedOne") : t("archive.solved", { n });
    if (p.gaveUp) return t("archive.gaveUp", { n });
    return n === 1 ? t("archive.inProgressOne") : t("archive.inProgress", { n });
  };

  const item = (day: number | null, title: string, detail: string, solved = false) => (
    <li key={day ?? "today"}>
      <button
        type="button"
        onClick={() => onSelect(day)}
        aria-current={playing === day ? "true" : undefined}
        className="flex w-full items-center justify-between gap-3 rounded-lg bg-storm-950 px-3 py-2 text-left hover:bg-storm-800 aria-[current]:ring-2 aria-[current]:ring-brass-500"
      >
        <span className="min-w-0">
          <span className="block font-semibold text-mist-100">{title}</span>
          <span className="sr-only">, </span>
          <span className="block text-xs text-mist-500">{formatDay(day ?? today, lang)}</span>
        </span>
        <span className="sr-only">: </span>
        <span className={`shrink-0 text-xs ${solved ? "text-brass-300" : "text-mist-300"}`}>{detail}</span>
      </button>
    </li>
  );

  return (
    <Modal title={t("header.archive")} onClose={onClose}>
      <p className="text-xs text-mist-500">{t("archive.note")}</p>
      <ul className="max-h-[60vh] space-y-2 overflow-y-auto p-1">
        {item(null, `${t("archive.today")} · #${today}`, status(today), progressFor(data, today)?.solved)}
        {days.map((d) => item(d, `#${d}`, status(d), progressFor(data, d)?.solved))}
      </ul>
      {days.length === 0 && <p className="text-center text-mist-300">{t("archive.empty")}</p>}
    </Modal>
  );
}
