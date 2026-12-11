import type { Lang } from "../i18n/I18nProvider";

export type Theme = "system" | "light" | "dark";

const KEY = "cosmeredle";
const VERSION = 1;

export interface Stats {
  played: number;
  won: number;
  currentStreak: number;
  maxStreak: number;
  totalGuesses: number;
  lastWonDay: number | null;
}

/** Progreso de un día: intentos en orden, si se resolvió y si el jugador se rindió. */
export interface DayProgress {
  guesses: string[];
  solved: boolean;
  gaveUp?: boolean;
}

export interface SaveData {
  version: number;
  /**
   * `seenHelp`: ya se mostró "Cómo jugar" (con el aviso de spoilers) en la primera visita.
   * `theme`: "system" (o sin definir) sigue al sistema operativo. `highContrast`: colores aptos para daltonismo.
   */
  settings: { lang?: Lang; seenHelp?: boolean; theme?: Theme; highContrast?: boolean };
  /** Partida del día (la que cuenta para las estadísticas). */
  game: ({ dayIndex: number } & DayProgress) | null;
  /** Progreso de los días anteriores, por número de día. */
  archive: Record<string, DayProgress>;
  stats: Stats;
}

export const emptyStats = (): Stats => ({
  played: 0,
  won: 0,
  currentStreak: 0,
  maxStreak: 0,
  totalGuesses: 0,
  lastWonDay: null,
});

const empty = (): SaveData => ({ version: VERSION, settings: {}, game: null, archive: {}, stats: emptyStats() });

/** Lee el estado guardado. Nunca lanza: si localStorage no está disponible devuelve un estado vacío. */
export function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (data.version !== VERSION) return migrate(data);
    const base = empty();
    return {
      ...base,
      ...data,
      settings: { ...base.settings, ...data.settings },
      archive: { ...base.archive, ...data.archive },
      stats: { ...base.stats, ...data.stats },
    } as SaveData;
  } catch {
    return empty();
  }
}

export function save(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Almacenamiento bloqueado o lleno: el juego sigue funcionando sin persistencia.
  }
}

/** Progreso guardado del día `day`, tanto si fue la partida del día como si se jugó después. */
export function progressFor(data: SaveData, day: number): DayProgress | undefined {
  const archived = data.archive[day];
  if (archived) return archived;
  const g = data.game;
  return g && g.dayIndex === day ? { guesses: g.guesses, solved: g.solved, gaveUp: g.gaveUp } : undefined;
}

/**
 * Guarda el progreso del día `day`. Si es la partida del día (`daily`) va a `game`; si no, al archivo.
 * Al empezar la partida de un día nuevo, la anterior pasa al archivo para que siga en la lista.
 */
export function withProgress(data: SaveData, day: number, progress: DayProgress, daily: boolean): SaveData {
  const archive = { ...data.archive };
  if (!daily) return { ...data, archive: { ...archive, [day]: progress } };
  const g = data.game;
  if (g && g.dayIndex !== day) archive[g.dayIndex] = { guesses: g.guesses, solved: g.solved, gaveUp: g.gaveUp };
  delete archive[day];
  return { ...data, archive, game: { dayIndex: day, ...progress } };
}

/** Punto de entrada para futuras migraciones de formato. */
function migrate(_old: Partial<SaveData>): SaveData {
  return empty();
}

/** Racha vigente el día `today`: se pierde si no se resolvió ni hoy ni ayer. */
export function effectiveStreak(stats: Stats, today: number): number {
  return stats.lastWonDay !== null && stats.lastWonDay >= today - 1 ? stats.currentStreak : 0;
}

/** Media de intentos por partida ganada (0 si no hay ninguna). */
export const averageGuesses = (stats: Stats): number => (stats.won ? stats.totalGuesses / stats.won : 0);

/** Actualiza las estadísticas al resolver el día `day` con `guesses` intentos. */
export function recordWin(stats: Stats, day: number, guesses: number): Stats {
  const streak = stats.lastWonDay === day - 1 ? stats.currentStreak + 1 : 1;
  return {
    played: stats.played + 1,
    won: stats.won + 1,
    currentStreak: streak,
    maxStreak: Math.max(stats.maxStreak, streak),
    totalGuesses: stats.totalGuesses + guesses,
    lastWonDay: day,
  };
}

/** Actualiza las estadísticas al rendirse: cuenta como partida jugada y se pierde la racha. */
export function recordGiveUp(stats: Stats): Stats {
  return { ...stats, played: stats.played + 1, currentStreak: 0 };
}
