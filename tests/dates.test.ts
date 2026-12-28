import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  addMonths,
  diffDays,
  eachDay,
  endOfMonth,
  formatRange,
  formatRelativeDay,
  isISODate,
  startOfQuarter,
  startOfWeek,
  todayISO,
  weekdayIndex,
} from "@/utils/dates";

afterEach(() => vi.unstubAllEnvs());

describe("dates calendaires", () => {
  it("valide les vraies dates seulement", () => {
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("28/12/2026")).toBe(false);
    expect(isISODate(null)).toBe(false);
  });

  it("franchit mois, années et changement d'heure sans décalage", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(eachDay("2026-03-28", "2026-03-30")).toEqual(["2026-03-28", "2026-03-29", "2026-03-30"]);
    expect(diffDays("2026-03-01", "2026-04-01")).toBe(31);
  });

  it("borne au dernier jour du mois", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
  });

  it("commence la semaine le lundi", () => {
    expect(weekdayIndex("2026-12-28")).toBe(0);
    expect(startOfWeek("2027-01-03")).toBe("2026-12-28");
    expect(startOfQuarter("2026-12-28")).toBe("2026-10-01");
  });

  it("prend la date du fuseau de l'appareil, pas celle d'UTC", () => {
    const instant = new Date("2026-12-28T23:30:00Z");
    vi.stubEnv("TZ", "Africa/Lome");
    expect(todayISO(instant)).toBe("2026-12-28");
    vi.stubEnv("TZ", "Europe/Paris");
    expect(todayISO(instant)).toBe("2026-12-29");
    vi.stubEnv("TZ", "America/Montreal");
    expect(todayISO(instant)).toBe("2026-12-28");
  });

  it("formate en français", () => {
    expect(formatRelativeDay("2026-12-28", "2026-12-28")).toBe("Aujourd'hui");
    expect(formatRelativeDay("2026-12-27", "2026-12-28")).toBe("Hier");
    expect(formatRelativeDay("2026-12-01", "2026-12-28")).toBe("Mardi 1er décembre");
    expect(formatRelativeDay("2025-12-01", "2026-12-28")).toBe("Lundi 1er décembre 2025");
    expect(formatRange("2026-12-01", "2026-12-15")).toBe("1er – 15 décembre 2026");
  });
});
