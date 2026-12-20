// Pure course and progress logic. Shared by the browser, validator and Worker tests.
export const APP_VERSION = "2.2.0-review.1";
export const COURSE_ID = "dk-junior-pilot";
export const INTERVALS = [1, 1, 3, 7, 14];
export const dayNumber = (day) =>
  Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);
export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const normalize = (text) =>
  String(text)
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.!?,]/g, "")
    .replace(/\s+/g, " ");
export const clone = (value) => JSON.parse(JSON.stringify(value));

export function validateEvent(e) {
  if (
    !e ||
    !/^[a-zA-Z0-9_-]{8,100}$/.test(e.id || "") ||
    e.courseId !== COURSE_ID ||
    !Number.isFinite(Date.parse(e.at)) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(e.day || "") ||
    !Number.isFinite(dayNumber(e.day)) ||
    new Date(dayNumber(e.day) * 86400000).toISOString().slice(0, 10) !==
      e.day ||
    ["__proto__", "constructor", "prototype"].includes(e.id)
  )
    throw new Error("Invalid event identity/date");
  const types = ["intro", "attempt", "session", "plan", "review", "profile"];
  if (!types.includes(e.type)) throw new Error("Unknown event type");
  if (
    ["intro", "attempt"].includes(e.type) &&
    (!/^[a-z0-9-]{1,100}$/.test(e.itemId || "") ||
      !Number.isInteger(e.itemRevision) ||
      e.itemRevision < 1)
  )
    throw new Error("Invalid item");
  if (
    e.type === "attempt" &&
    (typeof e.correct !== "boolean" ||
      typeof e.assisted !== "boolean" ||
      !["en2pl", "pl2en", "listen", "spell", "gap", "order"].includes(e.kind))
  )
    throw new Error("Invalid attempt");
  if (
    ["attempt", "session"].includes(e.type) &&
    (!/^[a-zA-Z0-9_-]{8,100}$/.test(e.sessionId || "") ||
      !Number.isFinite(e.durationMs) ||
      e.durationMs < 0 ||
      e.durationMs > 86400000)
  )
    throw new Error("Invalid session");
  if (
    (e.unitId !== undefined &&
      (typeof e.unitId !== "string" || !/^u[0-9]{2}$/.test(e.unitId))) ||
    (e.challenge !== undefined && typeof e.challenge !== "boolean") ||
    (e.retry !== undefined &&
      (typeof e.retry !== "boolean" || (e.retry && !e.assisted)))
  )
    throw new Error("Invalid lesson metadata");
  if (
    e.planned !== undefined &&
    (!Number.isInteger(e.planned) || e.planned < 1 || e.planned > 100)
  )
    throw new Error("Invalid question count");
  if (
    e.activeMs !== undefined &&
    (!Number.isInteger(e.activeMs) || e.activeMs < 0 || e.activeMs > 86400000)
  )
    throw new Error("Invalid practice time");
  if (e.type === "session" && typeof e.completed !== "boolean")
    throw new Error("Invalid completion");
  if (
    e.type === "plan" &&
    (!Number.isInteger(e.week) ||
      e.week < 1 ||
      e.week > 52 ||
      !Number.isInteger(e.newPerDay) ||
      e.newPerDay < 0 ||
      e.newPerDay > 5 ||
      !Number.isInteger(e.maxExercises) ||
      e.maxExercises < 12 ||
      e.maxExercises > 20 ||
      !Array.isArray(e.focus) ||
      e.focus.length > 10 ||
      !e.focus.every((s) => /^[a-z0-9-]{1,100}$/.test(s)))
  )
    throw new Error("Invalid plan");
  if (
    e.type === "review" &&
    (typeof e.note !== "string" ||
      e.note.length > 1500 ||
      !["easy", "okay", "hard"].includes(e.rating))
  )
    throw new Error("Invalid review");
  if (
    e.type === "profile" &&
    (typeof e.name !== "string" || e.name.length > 30)
  )
    throw new Error("Invalid name");
  if (JSON.stringify(e).length > 5000) throw new Error("Event too large");
  return e;
}

export function unionEvents(a, b) {
  const out = { ...a };
  for (const e of Object.values(b)) {
    validateEvent(e);
    if (out[e.id] && JSON.stringify(out[e.id]) !== JSON.stringify(e))
      throw new Error("Conflicting event ID");
    out[e.id] = e;
  }
  return out;
}

export function progress(events, today = localDay()) {
  const result = {
    items: {},
    sessions: {},
    dates: [],
    xp: 0,
    name: "",
    plan: { week: 1, newPerDay: 4, maxExercises: 20, focus: [] },
    reviews: [],
  };
  const ordered = Object.values(events).sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
  for (const e of ordered) {
    if (e.type === "profile") result.name = e.name;
    if (e.type === "plan")
      result.plan = {
        week: e.week,
        newPerDay: e.newPerDay,
        maxExercises: e.maxExercises,
        focus: e.focus,
      };
    if (e.type === "review") result.reviews.push(e);
    if (e.type === "intro" || e.type === "attempt") {
      const r = (result.items[e.itemId] ||= {
        seen: false,
        firstDay: e.day,
        box: 0,
        due: 0,
        ok: 0,
        bad: 0,
        assisted: 0,
        delayedDays: [],
        lastCredit: null,
      });
      r.seen = true;
      if (e.type === "intro") r.due ||= dayNumber(e.day) + 1;
      if (e.type === "attempt") {
        r.due ||= dayNumber(e.day) + 1;
        r.needsHelp = !e.correct || e.assisted;
        if (e.assisted) r.assisted++;
        if (e.correct) {
          r.ok++;
          if (
            !e.assisted &&
            e.day > r.firstDay &&
            e.day !== r.lastCredit &&
            dayNumber(e.day) >= r.due
          ) {
            r.box = Math.min(4, r.box + 1);
            r.lastCredit = e.day;
            r.delayedDays.push(e.day);
            r.due = dayNumber(e.day) + INTERVALS[r.box];
          }
        } else {
          r.bad++;
          r.box = 0;
          r.lastCredit = e.day;
          r.due = dayNumber(e.day) + 1;
        }
        if (!e.retry) result.xp += e.correct ? 10 : 2;
        const session = (result.sessions[e.sessionId] ||= {
          id: e.sessionId,
          day: e.day,
          attempts: 0,
          right: 0,
          assisted: 0,
          durationMs: 0,
          completed: false,
        });
        session.attempts++;
        session.right += Number(e.correct);
        session.assisted += Number(e.assisted);
      }
    }
    if (e.type === "session") {
      const session = (result.sessions[e.sessionId] ||= {
        id: e.sessionId,
        day: e.day,
        attempts: 0,
        right: 0,
        assisted: 0,
        durationMs: 0,
      });
      session.completed = Boolean(session.completed || e.completed);
      session.durationMs = Math.max(session.durationMs, e.durationMs);
    }
  }
  result.dates = [
    ...new Set(
      Object.values(result.sessions)
        .filter((s) => s.completed)
        .map((s) => s.day),
    ),
  ].sort();
  result.due = Object.entries(result.items)
    .filter(([, r]) => r.due <= dayNumber(today))
    .map(([id]) => id);
  return result;
}

export function validateCourse(course) {
  if (
    course.courseId !== COURSE_ID ||
    !course.version ||
    !Array.isArray(course.weeks) ||
    !course.weeks.length ||
    course.weeks.length > 52 ||
    !Array.isArray(course.units) ||
    !course.units.length
  )
    throw new Error("Invalid course manifest");
  const ids = new Set(),
    units = new Set();
  const text = (value) => typeof value === "string" && value.trim().length > 0;
  for (const unit of course.units) {
    const { lesson } = unit;
    if (
      !/^u[0-9]{2}$/.test(unit.id) ||
      units.has(unit.id) ||
      !Array.isArray(unit.items) ||
      !lesson ||
      ![
        lesson.title,
        lesson.goal,
        lesson.goalPl,
        lesson.tip,
        lesson.rolePl,
        lesson.say,
        lesson.sayPl,
        lesson.example,
      ].every(text) ||
      ![lesson.words, lesson.model, lesson.patterns].every(
        (list) =>
          Array.isArray(list) &&
          list.length &&
          list.every((pair) => text(pair.en) && text(pair.pl)),
      )
    )
      throw new Error(`Invalid lesson: ${unit.id}`);
    if (
      lesson.words.length < 3 ||
      ["en", "pl"].some(
        (lang) =>
          new Set(lesson.words.map((w) => normalize(w[lang]))).size !==
          lesson.words.length,
      ) ||
      lesson.patterns.length < 2 ||
      !lesson.patterns.every(
        (line) => text(line.focus) && line.en.includes(line.focus),
      ) ||
      !lesson.words.every(
        (word) => text(word.example?.en) && text(word.example?.pl),
      ) ||
      activities(unit)
        .filter((i) => i.stage)
        .map((i) => i.stage)
        .join(",") !== "words,words,phrases,phrases,grammar,grammar"
    )
      throw new Error(`Invalid teaching sequence: ${unit.id}`);
    units.add(unit.id);
    for (const item of unit.items) {
      if (
        ids.has(item.id) ||
        !/^[a-z0-9-]+$/.test(item.id) ||
        !text(item.en) ||
        !text(item.pl) ||
        !course.skillNames?.[item.skill] ||
        !Number.isInteger(item.revision) ||
        item.revision < 1 ||
        !["word", "sentence"].includes(item.type)
      )
        throw new Error(`Invalid item: ${item.id}`);
      if (item.type === "sentence") {
        const g = item.gap;
        if (
          !g ||
          !text(g.a) ||
          !Array.isArray(g.options) ||
          g.options.length < 2 ||
          !g.options.every(text) ||
          !g.options.includes(g.a) ||
          new Set(g.options.map(normalize)).size !== g.options.length ||
          g.q.split("___").length !== 2 ||
          normalize(g.q.replace("___", g.a)) !== normalize(item.en)
        )
          throw new Error(`Invalid gap: ${item.id}`);
      }
      if (
        item.kind &&
        (!["listen", "gap", "order", "spell"].includes(item.kind) ||
          item.type !== "sentence" ||
          ![item.scene, item.scenePl, item.why].every(text))
      )
        throw new Error(`Invalid activity: ${item.id}`);
      ids.add(item.id);
    }
    if (activities(unit).length < 4)
      throw new Error(`Missing activities: ${unit.id}`);
  }
  for (const [index, week] of course.weeks.entries()) {
    if (
      week.id !== index + 1 ||
      !week.units.length ||
      !week.units.every((id) => units.has(id))
    )
      throw new Error("Invalid week mapping");
  }
  if (
    course.weeks.filter((w) => !w.reviewOnly).length !== units.size ||
    course.units.some(
      (u) =>
        !course.weeks.some(
          (w) => !w.reviewOnly && w.units.length === 1 && w.units[0] === u.id,
        ),
    )
  )
    throw new Error("Missing lesson mapping");
  return course;
}

// The original four pilot weeks remain identifiable in backups and reports.
export function eligibleItems(course, week) {
  const unitIds = new Set(
    course.weeks.filter((w) => w.id <= week).flatMap((w) => w.units),
  );
  return course.units.filter((u) => unitIds.has(u.id)).flatMap((u) => u.items);
}

export function shuffled(list, random = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Older pilot items are still available to the history and report readers.
export const activities = (unit) => unit.items.filter((i) => i.kind);
export const weekFor = (course, unitId) =>
  course.weeks.find((w) => !w.reviewOnly && w.units.includes(unitId)).id;

// Sample lessons without replacement before going back for a second word.
// Use the displayed lesson order because the book skips u08 for review.
export function recapSize(previousCount) {
  return previousCount ? Math.max(3, Math.min(5, previousCount)) : 0;
}

function recapQuestions(earlier, random) {
  const size = recapSize(earlier.length);
  const pools = earlier.map(({ id, lesson }) => {
    const indices = lesson.words.map((_, i) => i);
    return { id, indices, remaining: shuffled(indices, random) };
  });
  const result = [];
  while (result.length < size) {
    for (const pool of shuffled(pools, random)) {
      const answer = pool.remaining.pop();
      const others = pool.indices.filter((i) => i !== answer);
      result.push({
        unitId: pool.id,
        answer,
        options: shuffled(
          [answer, ...shuffled(others, random).slice(0, 2)],
          random,
        ),
      });
      if (result.length === size) break;
    }
  }
  return result;
}

// Sattolo's shuffle starts every translation opposite a different word.
function matchingOrder(size, random) {
  const order = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// Vocabulary is a guided warm-up and finish. Only the core questions count
// towards the logbook score, regardless of lesson number or prior history.
export function buildSession(
  course,
  unitId,
  { challenge = false, random = Math.random } = {},
) {
  const index = course.units.findIndex((u) => u.id === unitId);
  if (index < 0) throw new Error("Unknown lesson");
  const unit = course.units[index],
    list = activities(unit);
  if (challenge) return { list: list.slice(-3) };
  return {
    list,
    practice: {
      recap: recapQuestions(course.units.slice(0, index), random),
      cursor: 0,
      solved: false,
      hint: false,
      order: matchingOrder(unit.lesson.words.length, random),
      matched: [],
      matching: false,
    },
  };
}

// Store indices only. Resolve all text from the checked, versioned course.
export function validPractice(course, unit, p) {
  const prior = course.units.slice(0, course.units.indexOf(unit));
  const size = unit.lesson.words.length;
  const within = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
  const indices = (a, n) =>
    Array.isArray(a) &&
    a.every((i) => within(i, n)) &&
    new Set(a).size === a.length;
  if (
    !p ||
    !Array.isArray(p.recap) ||
    p.recap.length !== recapSize(prior.length) ||
    !within(p.cursor, p.recap.length + 1) ||
    typeof p.solved !== "boolean" ||
    typeof p.hint !== "boolean" ||
    typeof p.matching !== "boolean" ||
    !indices(p.order, size) ||
    p.order.length !== size ||
    !indices(p.matched, size) ||
    !p.matched.every((i) => p.order[i] === i) ||
    (!p.matching && p.matched.length) ||
    (p.matching && p.cursor !== p.recap.length)
  )
    return false;
  const seen = new Set();
  return p.recap.every((q) => {
    const source = prior.find((u) => u.id === q?.unitId);
    if (
      !source ||
      !indices(q.options, source.lesson.words.length) ||
      q.options.length !== 3 ||
      !q.options.includes(q.answer)
    )
      return false;
    const id = q.unitId + "-" + q.answer;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

// Move a correct translation into its English row. Already solved rows stay put.
export function matchPair(practice, english, polish) {
  if (
    english !== polish ||
    !practice.order.includes(english) ||
    practice.matched.includes(english)
  )
    return practice;
  const order = practice.order.slice();
  const from = order.indexOf(polish);
  [order[english], order[from]] = [order[from], order[english]];
  return { ...practice, order, matched: [...practice.matched, english] };
}

// A first mistake opens one assisted retry. Recompute from saved attempts
// so refreshing a feedback screen cannot remove the mistake or add a point.
export function resumePosition(list, events, sessionId) {
  const attempts = Object.values(events).filter(
    (e) => e.type === "attempt" && e.sessionId === sessionId,
  );
  for (const [index, item] of list.entries()) {
    const answers = attempts.filter((e) => e.itemId === item.id);
    if (!answers.some((e) => e.correct || e.retry))
      return { index, retry: answers.length > 0 };
  }
  return { index: list.length, retry: false };
}

// Only one result per item in a round. A correction cannot make a first
// answer independent. Old rounds can legitimately repeat the same item,
// so keep their original attempt counts instead.
export function logbook(events) {
  const rows = new Map();
  for (const e of Object.values(events)) {
    const started = e.type === "plan" && e.unitId && e.sessionId && e.planned;
    if (!started && !["attempt", "session"].includes(e.type)) continue;
    const row = rows.get(e.sessionId) ?? {
      id: e.sessionId,
      at: e.at,
      day: e.day,
      unitId: e.unitId,
      week: e.week,
      challenge: !!e.challenge,
      completed: false,
      answers: new Map(),
    };
    if (e.at > row.at) {
      row.at = e.at;
      row.day = e.day;
    }
    if (e.planned) row.planned = e.planned;
    if (e.type === "session") {
      row.completed ||= e.completed;
      if (e.activeMs !== undefined)
        row.activeMs = Math.max(row.activeMs ?? 0, e.activeMs);
    } else if (e.type === "attempt") {
      const key = e.unitId ? e.itemId : e.id;
      const answer = row.answers.get(key) ?? { correct: false, helped: false };
      answer.correct ||= e.correct;
      answer.helped ||= e.assisted || !e.correct;
      row.answers.set(key, answer);
    }
    rows.set(row.id, row);
  }
  return [...rows.values()]
    .map(({ answers, ...row }) => {
      const values = [...answers.values()];
      return {
        ...row,
        total: values.length,
        independent: values.filter((a) => a.correct && !a.helped).length,
        helped: values.filter((a) => a.correct && a.helped).length,
        missed: values.filter((a) => !a.correct).length,
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

// Keep the most recent full finish visible if a later replay is interrupted.
// A short challenge has its own status and never awards a lesson completion.
export function lessonOverview(course, rows) {
  return course.units.map(({ id }) => {
    const rounds = rows.filter((row) => row.unitId === id);
    const full = rounds.find((row) => row.completed && !row.challenge);
    const entry = full ?? rounds.find((row) => !row.challenge) ?? rounds[0];
    const state = full
      ? "completed"
      : !entry
        ? "new"
        : entry.challenge && entry.completed
          ? "challenge"
          : "partial";
    return { unitId: id, state, entry };
  });
}

// Count time between interactions, ignoring hidden tabs and long pauses.
// activeMs is a local estimate, not evidence that a learner spoke aloud.
export function addPracticeTime(activeMs, previous, now) {
  if (previous === null) return activeMs;
  return Math.min(
    86400000,
    activeMs + Math.max(0, Math.min(90000, Math.round(now - previous))),
  );
}

export function practiceTime(ms) {
  if (ms === undefined) return "";
  const secs = Math.round(ms / 1000);
  return secs < 60
    ? `${secs} s`
    : `${Math.floor(secs / 60)} min ${secs % 60} s`;
}

export function resultMessage(name, title, row) {
  const alias =
    name
      .replace(/[^\p{L}\p{M}0-9 -]/gu, "")
      .trim()
      .slice(0, 30) || "Player";
  return [
    alias,
    row.day,
    title,
    row.challenge ? "Wyzwanie" : "Lekcja",
    row.completed ? "Ukończono" : "W toku",
    ...(row.activeMs === undefined ? [] : [practiceTime(row.activeMs)]),
    `Za pierwszym razem bez pomocy ${row.independent}/${row.total}`,
    `Z pomocą lub po poprawce ${row.helped}`,
    `Do ćwiczenia ${row.missed}`,
  ].join(" · ");
}

export function weeklyReport(course, events, today = localDay()) {
  const p = progress(events, today),
    items = eligibleItems(course, p.plan.week);
  const since = dayNumber(today) - 6;
  const recent = Object.values(events).filter(
    (e) => e.type === "attempt" && dayNumber(e.day) >= since && e.day <= today,
  );
  const sessions = Object.values(p.sessions).filter(
    (s) => dayNumber(s.day) >= since && s.day <= today,
  );
  const skills = [...new Set(items.map((i) => i.skill))].map((skill) => {
    const ids = new Set(
      items.filter((i) => i.skill === skill).map((i) => i.id),
    );
    const attempts = recent.filter((e) => ids.has(e.itemId));
    const unaided = attempts.filter((e) => !e.assisted);
    return {
      skill,
      attempts: attempts.length,
      unaided: unaided.length,
      correct: unaided.filter((e) => e.correct).length,
      helped: attempts.filter((e) => e.assisted).length,
      delayedItems: items.filter(
        (i) => ids.has(i.id) && (p.items[i.id]?.delayedDays.length || 0) >= 2,
      ).length,
    };
  });
  const focus = skills
    .filter((s) => s.unaided >= 5 && s.correct / s.unaided < 0.7)
    .map((s) => s.skill);
  const completed = sessions.filter((s) => s.completed);
  return {
    schemaVersion: 1,
    courseId: course.courseId,
    courseVersion: course.version,
    appVersion: APP_VERSION,
    generatedOn: today,
    plan: p.plan,
    periodDays: 7,
    completedSessions: completed.length,
    practiceDays: new Set(completed.map((s) => s.day)).size,
    incompleteSessions: sessions.filter((s) => !s.completed).length,
    sessionMinutes: completed.map((s) => Math.round(s.durationMs / 6000) / 10),
    recentAttempts: recent
      .slice()
      .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
      .map((e) => ({
        day: e.day,
        itemId: e.itemId,
        itemRevision: e.itemRevision,
        kind: e.kind,
        correct: e.correct,
        assisted: e.assisted,
      })),
    skills,
    items: items.map((i) => ({
      id: i.id,
      revision: i.revision,
      en: i.en,
      skill: i.skill,
      ...(p.items[i.id] || { seen: false, ok: 0, bad: 0, delayedDays: [] }),
    })),
    parentNotes: p.reviews
      .slice(-4)
      .map((e) => ({ day: e.day, rating: e.rating, note: e.note })),
    recommendation: {
      decision:
        recent.length < 15
          ? "collect-more-evidence"
          : focus.length
            ? "repeat-and-support"
            : "parent-check-before-next-week",
      focus,
      newPerDay: focus.length ? 2 : p.plan.newPerDay,
      reason:
        "Pilot heuristics, not a validated mastery test. Confirm with spoken recall and the child’s experience.",
    },
  };
}
