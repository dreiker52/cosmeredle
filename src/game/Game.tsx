import { useMemo, useState } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { SearchBox } from "./SearchBox";
import { GuessTable } from "./GuessTable";
import { VictoryCard } from "./VictoryCard";
import { GIVE_UP_AFTER, useGame } from "./useGame";
import { COLUMNS } from "./GuessRow";
import { compareCharacters } from "./compare";
import { bookById, characterById, displayName, roots } from "../data/index";
import { formatDay } from "../components/ArchiveDialog";

interface Props {
  /** Día anterior que se juega (null = el de hoy). */
  archiveDay?: number | null;
  onBackToToday?: () => void;
}

export function Game({ archiveDay = null, onBackToToday }: Props) {
  const { t, lang } = useI18n();
  const game = useGame(archiveDay);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const guessed = useMemo(() => new Set(game.guesses.map((g) => g.id)), [game.guesses]);

  // Resumen del último intento para lectores de pantalla (la tabla visual no se anuncia sola).
  const last = game.lastGuessId ? characterById.get(game.lastGuessId) : undefined;
  let announcement = "";
  if (last && game.target) {
    const name = displayName(last, lang);
    if (last.id === game.target.id) announcement = t("game.announceWin", { name });
    else {
      const r = compareCharacters(last, game.target, bookById, roots);
      const colors = [r.homeworld, r.book.color, r.species, r.investiture];
      const details = colors.map((c, i) => `${t(COLUMNS[i + 1])} ${t(`cell.${c}`)}`).join(", ");
      announcement = t("game.announce", { name, details });
    }
  }

  if (!game.target) {
    return <p className="text-center text-mist-300">{t("game.noTarget")}</p>;
  }

  return (
    <div className="space-y-5">
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {game.archived && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brass-700 bg-storm-900 px-3 py-2 text-sm">
          <span>
            <span className="font-semibold text-brass-300">{t("archive.badge")}</span>
            <span className="text-mist-300"> · {formatDay(game.day, lang)}</span>
          </span>
          <button type="button" onClick={onBackToToday} className="text-storm-400 underline hover:text-storm-50">
            {t("archive.back")}
          </button>
        </div>
      )}
      <div className="flex items-baseline justify-between text-sm text-mist-500">
        <span className="font-display text-brass-300">#{game.day}</span>
        <span>{t("game.guessCount", { n: game.guesses.length })}</span>
      </div>
      {game.solved || game.gaveUp ? (
        <VictoryCard
          day={game.day}
          target={game.target}
          guesses={game.guesses}
          streak={game.stats.currentStreak}
          archived={game.archived}
          gaveUp={game.gaveUp}
        />
      ) : (
        <>
          {game.guesses.length === 0 && (
            <p className="text-center text-sm text-mist-300">
              {game.archived ? t("archive.hint", { day: game.day }) : t("game.hint")}
            </p>
          )}
          <SearchBox exclude={guessed} onSelect={game.guess} />
          {game.guesses.length >= GIVE_UP_AFTER && (
            <div className="text-center text-sm">
              {confirmGiveUp ? (
                <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  <span className="text-mist-300">
                    {t(game.archived ? "giveUp.confirmPast" : "giveUp.confirm")}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmGiveUp(false);
                      game.giveUp();
                    }}
                    className="rounded-md border border-brass-700 px-3 py-1 font-semibold text-brass-300 hover:bg-storm-800"
                  >
                    {t("giveUp.yes")}
                  </button>
                  <button type="button" onClick={() => setConfirmGiveUp(false)} className="text-storm-400 underline hover:text-storm-50">
                    {t("giveUp.no")}
                  </button>
                </p>
              ) : (
                <button type="button" onClick={() => setConfirmGiveUp(true)} className="text-storm-400 underline hover:text-storm-50">
                  {t("giveUp.button")}
                </button>
              )}
            </div>
          )}
        </>
      )}
      <GuessTable guesses={game.guesses} target={game.target} lastGuessId={game.lastGuessId} />
    </div>
  );
}
