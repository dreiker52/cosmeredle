import { useCallback, useEffect, useState } from "react";
import { characterById, schedule } from "../data/index";
import type { Character } from "../data/schema";
import { characterIdForDay, dayIndex } from "../lib/daily";
import { load, progressFor, recordGiveUp, recordWin, save, withProgress, type Stats } from "../lib/storage";

/** Fallos necesarios para que aparezca la opción de rendirse. */
export const GIVE_UP_AFTER = 10;

/**
 * Día que se juega. Antes del lanzamiento se juega el día 0.
 * En desarrollo se puede forzar con ?day=N en la URL.
 */
export function currentDay(now: Date = new Date()): number {
  if (import.meta.env.DEV && typeof location !== "undefined") {
    const forced = new URLSearchParams(location.search).get("day");
    if (forced !== null && /^\d+$/.test(forced)) return Number(forced);
  }
  return Math.max(dayIndex(now), 0);
}

export function targetForDay(day: number): Character | undefined {
  const id = characterIdForDay(schedule, day);
  return id ? characterById.get(id) : undefined;
}

interface DayState {
  day: number;
  guesses: string[];
  solved: boolean;
  gaveUp: boolean;
}

function loadDay(day: number): DayState {
  const p = progressFor(load(), day);
  // Ignora ids que ya no existan (p. ej. un personaje eliminado de los datos).
  return p
    ? { day, guesses: p.guesses.filter((id) => characterById.has(id)), solved: p.solved, gaveUp: !p.solved && !!p.gaveUp }
    : { day, guesses: [], solved: false, gaveUp: false };
}

export interface Game {
  day: number;
  target: Character | undefined;
  /** Intentos en orden cronológico. */
  guesses: Character[];
  solved: boolean;
  /** El jugador se rindió (la partida terminó sin acertar). */
  gaveUp: boolean;
  /** Se está jugando un día anterior (no cuenta para las estadísticas). */
  archived: boolean;
  stats: Stats;
  /** Id del último intento hecho en esta sesión (para animar solo esa fila). */
  lastGuessId: string | null;
  guess: (id: string) => void;
  /** Termina la partida mostrando la respuesta (solo tras GIVE_UP_AFTER fallos). */
  giveUp: () => void;
}

/** `archiveDay`: día anterior que se quiere jugar; sin él se juega el del día. */
export function useGame(archiveDay: number | null = null): Game {
  const archived = archiveDay !== null;
  const [state, setState] = useState<DayState>(() => loadDay(archiveDay ?? currentDay()));
  const [stats, setStats] = useState<Stats>(() => load().stats);
  const [lastGuessId, setLastGuessId] = useState<string | null>(null);
  const target = targetForDay(state.day);

  // Cambio de día a medianoche (Europe/Madrid) sin recargar la página.
  useEffect(() => {
    if (archived) return;
    const timer = setInterval(() => {
      const day = currentDay();
      if (day !== state.day) {
        setState(loadDay(day));
        setLastGuessId(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [state.day, archived]);

  const guess = useCallback(
    (id: string) => {
      if (!target || state.solved || state.gaveUp || state.guesses.includes(id) || !characterById.has(id)) return;
      const guesses = [...state.guesses, id];
      const solved = id === target.id;
      const data = load();
      const newStats = solved && !archived ? recordWin(data.stats, state.day, guesses.length) : data.stats;
      save({ ...withProgress(data, state.day, { guesses, solved }, !archived), stats: newStats });
      setState({ day: state.day, guesses, solved, gaveUp: false });
      setStats(newStats);
      setLastGuessId(id);
    },
    [state, target, archived],
  );

  const giveUp = useCallback(() => {
    if (!target || state.solved || state.gaveUp || state.guesses.length < GIVE_UP_AFTER) return;
    const data = load();
    const newStats = archived ? data.stats : recordGiveUp(data.stats);
    save({ ...withProgress(data, state.day, { guesses: state.guesses, solved: false, gaveUp: true }, !archived), stats: newStats });
    setState({ ...state, gaveUp: true });
    setStats(newStats);
    setLastGuessId(null);
  }, [state, target, archived]);

  return {
    day: state.day,
    target,
    guesses: state.guesses.map((id) => characterById.get(id)!),
    solved: state.solved,
    gaveUp: state.gaveUp,
    archived,
    stats,
    lastGuessId,
    guess,
    giveUp,
  };
}
