import { lessonOverview } from "./engine.mjs";

export const familyPath = "/v2/family";
export const validToken = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const aliasPattern = /^[\p{L}\p{M}0-9 -]{1,30}$/u;
const only = (obj, keys) =>
  obj &&
  typeof obj === "object" &&
  !Array.isArray(obj) &&
  Object.keys(obj).every((k) => keys.includes(k));

// Project local history onto the small data set a parent can see.
// Never forward an event, profile identifier, typed answer or note.
export function familySummary(course, alias, rows) {
  // logbook() orders finishes newest first, including replays on the same day.
  const latest = new Set(
    lessonOverview(course, rows)
      .filter(({ state }) => state === "completed")
      .map(({ entry }) => entry),
  );
  return {
    alias:
      typeof alias === "string" && aliasPattern.test(alias) && alias.trim()
        ? alias
        : "Player",
    rows: rows
      .filter((row) => latest.has(row))
      .map(({ unitId, day, total, independent, helped, missed, activeMs }) => ({
        unitId,
        day,
        total,
        independent,
        helped,
        missed,
        ...(activeMs === undefined ? {} : { activeMs }),
      })),
  };
}

// The twelve course slots exclude the book's standalone review (u08).
// Totals 8–10 allow finishes recorded before the guided introductions were added.
export function validSummary(data) {
  if (
    !only(data, ["alias", "rows"]) ||
    typeof data.alias !== "string" ||
    !data.alias.trim() ||
    !aliasPattern.test(data.alias) ||
    !Array.isArray(data.rows) ||
    data.rows.length > 12
  )
    return false;
  const seen = new Set();
  return data.rows.every((r) => {
    if (
      !only(r, [
        "unitId",
        "day",
        "total",
        "independent",
        "helped",
        "missed",
        "activeMs",
      ]) ||
      typeof r.unitId !== "string" ||
      !/^u(?:0[1-79]|1[0-3])$/.test(r.unitId) ||
      seen.has(r.unitId)
    )
      return false;
    seen.add(r.unitId);
    return (
      typeof r.day === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.day) &&
      Number.isFinite(Date.parse(r.day)) &&
      new Date(r.day).toISOString().slice(0, 10) === r.day &&
      [8, 9, 10, 14, 15, 16].includes(r.total) &&
      [r.independent, r.helped, r.missed].every(
        (n) => Number.isInteger(n) && n >= 0,
      ) &&
      r.independent + r.helped + r.missed === r.total &&
      (r.activeMs === undefined ||
        (Number.isInteger(r.activeMs) &&
          r.activeMs >= 0 &&
          r.activeMs <= 86400000))
    );
  });
}
