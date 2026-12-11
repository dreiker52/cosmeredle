// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import { I18nProvider } from "../src/i18n/I18nProvider";
import { targetForDay } from "../src/game/useGame";
import { characters } from "../src/data/index";
import { LAUNCH_DATE, dateForDay } from "../src/lib/daily";
import { emptyStats, load, progressFor, withProgress, type SaveData } from "../src/lib/storage";

const base = (): SaveData => ({ version: 1, settings: {}, game: null, archive: {}, stats: emptyStats() });

describe("progreso por día", () => {
  it("dateForDay cuenta desde el lanzamiento", () => {
    expect(dateForDay(0)).toBe(LAUNCH_DATE);
    expect(dateForDay(1)).not.toBe(LAUNCH_DATE);
  });

  it("los días anteriores van al archivo y no tocan la partida del día", () => {
    const data = withProgress(base(), 5, { guesses: ["a"], solved: false }, true);
    const next = withProgress(data, 2, { guesses: ["b"], solved: true }, false);
    expect(next.game).toEqual({ dayIndex: 5, guesses: ["a"], solved: false });
    expect(progressFor(next, 2)).toEqual({ guesses: ["b"], solved: true });
    expect(progressFor(next, 5)).toEqual({ guesses: ["a"], solved: false });
    expect(progressFor(next, 3)).toBeUndefined();
  });

  it("al empezar un día nuevo, la partida anterior pasa al archivo", () => {
    const day5 = withProgress(base(), 5, { guesses: ["a"], solved: true }, true);
    const day6 = withProgress(day5, 6, { guesses: ["c"], solved: false }, true);
    expect(day6.game?.dayIndex).toBe(6);
    expect(progressFor(day6, 5)).toEqual({ guesses: ["a"], solved: true });
  });
});

describe("días anteriores", () => {
  const TODAY = 3;

  beforeEach(() => {
    // Solo se falsea la fecha; los temporizadores siguen siendo reales para userEvent.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${dateForDay(TODAY)}T12:00:00Z`));
    localStorage.clear();
    localStorage.setItem("cosmeredle", JSON.stringify({ version: 1, settings: { lang: "es", seenHelp: true }, game: null, stats: {} }));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("lista los días anteriores, juega uno y no cuenta para las estadísticas", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Días anteriores" }));
    const dialog = screen.getByRole("dialog", { name: "Días anteriores" });
    const titles = [...dialog.querySelectorAll("li .font-semibold")].map((e) => e.textContent);
    expect(titles).toEqual(["Hoy · #3", "#2", "#1", "#0"]);

    await user.click(within(dialog).getByRole("button", { name: /^#1\D/ }));
    expect(screen.getByText("Día anterior")).toBeTruthy();

    const past = targetForDay(1)!;
    const wrong = characters.find((c) => c.id !== past.id)!;
    for (const name of [wrong.name, past.name]) {
      const input = screen.getByRole("combobox");
      await user.clear(input);
      await user.type(input, name);
      await user.keyboard("{Enter}");
    }
    expect(screen.getByText("El personaje de ese día era")).toBeTruthy();
    expect(screen.queryByText(/Racha actual/)).toBeNull();
    expect(load().stats.won).toBe(0);
    expect(progressFor(load(), 1)).toMatchObject({ solved: true });
    expect(load().game).toBeNull();

    await user.click(screen.getByRole("button", { name: "Días anteriores" }));
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: /^#1\D/ }).textContent).toContain("Resuelto en 2 intentos");
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Volver al personaje de hoy" }));
    expect(screen.queryByText("Día anterior")).toBeNull();
    expect(screen.getByRole("combobox")).toBeTruthy();
  });
});
