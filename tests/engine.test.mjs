import { familySummary, validSummary } from "../src/family.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSession,
  matchPair,
  validPractice,
  activities,
  addPracticeTime,
  weekFor,
  logbook,
  lessonOverview,
  practiceTime,
  resultMessage,
  resumePosition,
  progress,
  unionEvents,
  validateEvent,
  validateCourse,
  weeklyReport,
  normalize,
  dayNumber,
  eligibleItems,
} from "../src/engine.mjs";
import {
  loadCourse,
  event,
  attempt,
  mapEvents,
  seededRandom,
} from "./helpers.mjs";
const course = loadCourse(),
  today = "2026-09-28";
test("12 lessons have complete models and reconstructable answers, with all 80 pilot IDs retained", () => {
  assert.equal(validateCourse(course), course);
  assert.equal(course.units.length, 12);
  assert.equal(
    course.units.flatMap((u) => u.items).filter((i) => !i.kind).length,
    80,
  );
  assert.deepEqual(
    course.units.map((u) => u.pages),
    [
      [10, 15],
      [16, 21],
      [22, 27],
      [28, 37],
      [38, 47],
      [48, 57],
      [58, 67],
      [70, 77],
      [78, 87],
      [88, 97],
      [98, 107],
      [108, 117],
    ],
  );
  for (const unit of course.units) {
    const tasks = activities(unit);
    assert.deepEqual(
      tasks.slice(0, 6).map((i) => i.stage),
      ["words", "words", "phrases", "phrases", "grammar", "grammar"],
    );
    assert.equal(tasks.length, 14);
    assert.deepEqual(
      tasks.slice(6).map((i) => i.kind),
      ["listen", "gap", "order", "gap", "spell", "gap", "order", "spell"],
    );
    for (const i of tasks) {
      assert.equal(i.gap.q.replace("___", i.gap.a), i.en);
      assert.ok(i.why && i.scenePl && i.pl);
    }
    assert.ok(unit.lesson.words.length >= 3 && unit.lesson.model.length >= 2);
  }
  const bad = structuredClone(course);
  activities(bad.units[1])[0].en = "Something else.";
  assert.throws(() => validateCourse(bad), /Invalid gap/);
});
test("every full lesson keeps 14 core questions and a distinct three-to-five word warm-up", () => {
  for (const [index, unit] of course.units.entries()) {
    const { list, practice } = buildSession(course, unit.id, {
      random: seededRandom(),
    });
    const core = activities(unit);
    assert.deepEqual(list, core);
    assert.equal(list.length, 14);
    assert.ok(validPractice(course, unit, practice));
    const { recap, order } = practice;
    assert.equal(recap.length, [0, 3, 3, 3, 4, 5, 5, 5, 5, 5, 5, 5][index]);
    assert.equal(new Set(recap.map((q) => q.unitId)).size, Math.min(index, 5));
    assert.equal(
      new Set(recap.map((q) => q.unitId + q.answer)).size,
      recap.length,
    );
    for (const q of recap) {
      const prior = course.units.slice(0, index).find((u) => u.id === q.unitId);
      assert.ok(prior);
      assert.equal(q.options.length, 3);
      assert.ok(q.options.includes(q.answer));
      assert.equal(
        new Set(q.options.map((i) => prior.lesson.words[i].pl)).size,
        3,
      );
    }
    assert.equal(order.length, unit.lesson.words.length);
    assert.ok(order.every((id, i) => i !== id));
    assert.deepEqual(buildSession(course, unit.id, { challenge: true }), {
      list: core.slice(-3),
    });
  }
  assert.throws(() => buildSession(course, "bad-id"));
  assert.equal(weekFor(course, "u04"), 5);
  assert.equal(eligibleItems(course, 4).filter((i) => !i.kind).length, 80);
});

test("lesson 6 samples 1 through 5, and lesson 12 can draw from all eleven earlier lessons", () => {
  const questions = (unitId, seed) =>
    buildSession(course, unitId, { random: seededRandom(seed) }).practice.recap;
  assert.deepEqual(
    questions("u06", 42)
      .map((q) => q.unitId)
      .sort(),
    ["u01", "u02", "u03", "u04", "u05"],
  );
  assert.deepEqual(questions("u06", 42), questions("u06", 42));
  assert.notDeepEqual(questions("u06", 42), questions("u06", 77));
  const sources = new Set();
  for (let seed = 1; seed <= 40; seed++)
    for (const q of questions("u13", seed)) sources.add(q.unitId);
  assert.deepEqual(
    sources,
    new Set(course.units.slice(0, -1).map((u) => u.id)),
  );
});

test("matching keeps every word on one board, retries safely and survives a reload", () => {
  for (const unit of course.units) {
    const { practice } = buildSession(course, unit.id, {
      random: seededRandom(),
    });
    let board = { ...practice, matching: true, cursor: practice.recap.length };
    assert.equal(matchPair(board, 0, 1), board);
    assert.equal(matchPair(board, -1, -1), board);
    for (const i of practice.order) {
      board = JSON.parse(JSON.stringify(matchPair(board, i, i)));
      assert.ok(validPractice(course, unit, board));
      assert.equal(matchPair(board, i, i), board);
      assert.ok(board.matched.every((id) => board.order[id] === id));
    }
    assert.equal(board.matched.length, unit.lesson.words.length);
    assert.deepEqual(
      board.order,
      unit.lesson.words.map((_, i) => i),
    );
    assert.equal(practice.matched.length, 0);
  }
});

test("a saved recap cannot restore later vocabulary or a corrupt board", () => {
  const unit = course.units[5];
  const { practice } = buildSession(course, unit.id, {
    random: seededRandom(),
  });
  const checkpoint = { ...practice, cursor: 2, solved: true };
  assert.ok(
    validPractice(course, unit, JSON.parse(JSON.stringify(checkpoint))),
  );
  for (const change of [
    (p) => (p.recap[0].unitId = "u06"),
    (p) => (p.recap[0].options[0] = -1),
    (p) => (p.recap[0] = null),
    (p) => (p.cursor = 20),
    (p) => (p.order[0] = p.order[1]),
    (p) => (p.matched = [1]),
    (p) => (p.matching = true),
  ]) {
    const damaged = structuredClone(checkpoint);
    change(damaged);
    assert.equal(validPractice(course, unit, damaged), false);
  }
});
test("logbook counts first answers, corrections, unresolved attempts and unfinished rounds separately", () => {
  const fields = { unitId: "u10", week: 10, challenge: true };
  const events = mapEvents([
    attempt({ ...fields, itemId: "one" }),
    attempt({ ...fields, itemId: "two", correct: false }),
    attempt({ ...fields, itemId: "two", assisted: true, retry: true }),
    attempt({ ...fields, itemId: "three", assisted: true }),
    attempt({ ...fields, itemId: "four", correct: false }),
    event("session", {
      ...fields,
      sessionId: "session-00000001",
      completed: true,
      durationMs: 2500,
    }),
    attempt({ ...fields, sessionId: "session-unfinished" }),
  ]);
  const rows = logbook(events);
  assert.equal(rows.length, 2);
  const row = rows.find((r) => r.completed);
  assert.deepEqual(
    [row.total, row.independent, row.helped, row.missed],
    [4, 1, 2, 1],
  );
  assert.equal(rows.find((r) => !r.completed).total, 1);
  const text = resultMessage("Fox", "Whose pet?", {
    ...row,
    profileKey: "secret",
  });
  assert.match(text, /Fox .* Whose pet\? .* Wyzwanie .* 1\/4/);
  assert.doesNotMatch(text, /secret|session-|unitId|https|#/);
  assert.equal(logbook(mapEvents([attempt(), attempt()]))[0].total, 2);
});
test("L2: same-day success never promotes or advances the plan", () => {
  const events = mapEvents([
    event("intro", { itemId: "dk-u01-hello", itemRevision: 1 }),
    ...Array.from({ length: 30 }, () => attempt()),
  ]);
  const p = progress(events, today);
  assert.equal(p.items["dk-u01-hello"].box, 0);
  assert.equal(p.plan.week, 1);
});
test("only unaided due recall on another date advances once per day", () => {
  const events = mapEvents([
    event("intro", {
      itemId: "dk-u01-hello",
      itemRevision: 1,
      at: "2026-09-25T10:00:00Z",
      day: "2026-09-25",
    }),
    attempt({ at: "2026-09-26T10:00:00Z", day: "2026-09-26", assisted: true }),
    attempt({ at: "2026-09-27T10:00:00Z", day: "2026-09-27" }),
    attempt({ at: "2026-09-27T11:00:00Z", day: "2026-09-27" }),
  ]);
  const r = progress(events, today).items["dk-u01-hello"];
  assert.equal(r.box, 1);
  assert.deepEqual(r.delayedDays, ["2026-09-27"]);
  assert.equal(r.assisted, 1);
});
test("an error schedules tomorrow; same-day correction cannot mask it", () => {
  const events = mapEvents([
    attempt({ correct: false, at: "2026-09-28T10:00:00Z" }),
    attempt({ at: "2026-09-28T11:00:00Z" }),
  ]);
  const r = progress(events, today).items["dk-u01-hello"];
  assert.equal(r.box, 0);
  assert.equal(r.due, dayNumber(today) + 1);
});
test("S4: event union is lossless, idempotent and order independent", () => {
  const a = mapEvents([attempt()]),
    b = mapEvents([attempt({ correct: false })]),
    ab = unionEvents(a, b),
    ba = unionEvents(b, a);
  assert.deepEqual(progress(ab, today), progress(ba, today));
  assert.deepEqual(unionEvents(ab, a), ab);
  assert.equal(progress(ab, today).xp, 12);
  assert.equal(progress(ab, today).items["dk-u01-hello"].bad, 1);
});
test("conflicting event IDs are rejected", () => {
  const e = attempt();
  assert.throws(() =>
    unionEvents(mapEvents([e]), mapEvents([{ ...e, correct: false }])),
  );
});
test("sessions differ from practice days and partial work is reportable", () => {
  const events = mapEvents([
    attempt(),
    event("session", {
      sessionId: "session-00000001",
      completed: true,
      durationMs: 600000,
    }),
    attempt({ sessionId: "session-00000002" }),
    event("session", {
      sessionId: "session-00000002",
      completed: true,
      durationMs: 300000,
    }),
    attempt({ sessionId: "session-00000003" }),
  ]);
  const report = weeklyReport(course, events, today);
  assert.equal(report.completedSessions, 2);
  assert.equal(report.practiceDays, 1);
  assert.equal(report.incompleteSessions, 1);
  assert.deepEqual(report.sessionMinutes, [10, 5]);
  assert.equal(report.recommendation.decision, "collect-more-evidence");
  assert.ok(!JSON.stringify(report).includes("profileKey"));
});
test("weekly heuristic flags sampled weak skills without advancing", () => {
  const report = weeklyReport(
    course,
    mapEvents(Array.from({ length: 16 }, () => attempt({ correct: false }))),
    today,
  );
  assert.deepEqual(report.recommendation.focus, ["greetings"]);
  assert.equal(report.plan.week, 1);
});
test("review report preserves exercise types and assistance within its date window", () => {
  const report = weeklyReport(
    course,
    mapEvents([
      attempt({ day: "2026-09-20", at: "2026-09-20T10:00:00Z" }),
      attempt({
        kind: "spell",
        assisted: true,
        day: "2026-09-27",
        at: "2026-09-27T10:00:00Z",
      }),
      attempt({ kind: "listen", correct: false }),
      attempt({ day: "2026-09-29", at: "2026-09-29T10:00:00Z" }),
    ]),
    today,
  );
  assert.deepEqual(
    report.recentAttempts.map(({ kind, correct, assisted }) => ({
      kind,
      correct,
      assisted,
    })),
    [
      { kind: "spell", correct: true, assisted: true },
      { kind: "listen", correct: false, assisted: false },
    ],
  );
  assert.ok(
    report.recentAttempts.every(
      (e) => e.itemRevision === 1 && e.itemId === "dk-u01-hello",
    ),
  );
  assert.ok(report.recentAttempts.every((e) => !("sessionId" in e)));
});
test("normalization accepts curly apostrophes and harmless punctuation", () =>
  assert.equal(normalize(" Let’s  play! "), normalize("Let's play.")));
test("malformed events and invalid calendar dates fail validation", () => {
  assert.throws(() => validateEvent({ ...attempt(), correct: "yes" }));
  assert.throws(() => validateEvent({ ...attempt(), day: "2026-02-31" }));
  assert.throws(() => validateEvent({ ...attempt(), id: "__proto__" }));
});
test("smoke: a lesson creates a reloadable logbook and an optional report", () => {
  const { list } = buildSession(course, "u01", { random: seededRandom() });
  const events = mapEvents([
    ...list.map((i) => attempt({ itemId: i.id, unitId: "u01", kind: i.kind })),
    event("session", {
      unitId: "u01",
      sessionId: "session-00000001",
      completed: true,
      durationMs: 480000,
    }),
  ]);
  const reloaded = JSON.parse(JSON.stringify(events));
  assert.equal(weeklyReport(course, reloaded, today).completedSessions, 1);
  assert.equal(logbook(reloaded)[0].independent, list.length);
  assert.equal(progress(reloaded, today).xp, list.length * 10);
});
test("resume after a mistake, correction, and second miss never invents or loses answers", () => {
  const list = activities(course.units[5]);
  const id = "session-00000001";
  const prior = attempt({ itemId: list[1].id, sessionId: "another-session" });
  const wrong = attempt({ itemId: list[0].id, correct: false });
  assert.deepEqual(resumePosition(list, mapEvents([wrong]), id), {
    index: 0,
    retry: true,
  });
  for (const correct of [false, true]) {
    const retry = attempt({
      itemId: list[0].id,
      correct,
      assisted: true,
      retry: true,
    });
    const events = mapEvents([prior, wrong, retry]);
    assert.deepEqual(resumePosition(list, events, id), {
      index: 1,
      retry: false,
    });
    assert.deepEqual(resumePosition(list.slice(0, 1), events, id), {
      index: 1,
      retry: false,
    });
  }
  assert.throws(() => validateEvent({ ...wrong, retry: true }));
  assert.throws(() => validateEvent({ ...wrong, unitId: "invalid" }));
});
test("completion checklist keeps the last full finish separate from replays, challenges and the pilot", () => {
  const make = (sessionId, unitId, completed, challenge, day) =>
    event("session", {
      sessionId,
      unitId,
      completed,
      challenge,
      day,
      at: day + "T09:00:00Z",
      durationMs: 540000,
      activeMs: 540000,
    });
  const rows = logbook(
    mapEvents([
      make("session-old", "u01", true, false, "2026-09-11"),
      make("session-new", "u01", true, false, "2026-09-14"),
      make("session-partial", "u01", false, false, "2026-09-17"),
      make("session-short", "u02", true, true, "2026-09-18"),
      make("session-pilot", undefined, true, false, "2026-09-18"),
      event("plan", { sessionId: "session-draft", unitId: "u03", planned: 14 }),
    ]),
  );
  const summary = lessonOverview(course, rows);
  assert.equal(summary.length, 12);
  assert.deepEqual(
    summary.slice(0, 4).map((x) => x.state),
    ["completed", "challenge", "partial", "new"],
  );
  assert.equal(summary[0].entry.day, "2026-09-14");
  assert.equal(summary[0].entry.activeMs, 540000);
  assert.equal(summary[2].entry.total, 0);
  assert.equal(practiceTime(560000), "9 min 20 s");
  assert.equal(practiceTime(undefined), "");
});
test("teaching examples and highlights cover every stage and never change challenge length", () => {
  for (const unit of course.units) {
    const l = unit.lesson;
    assert.ok(l.words.every((w) => w.example.en && w.example.pl));
    assert.ok(l.patterns.every((p) => p.en.includes(p.focus)));
    assert.ok(
      buildSession(course, unit.id, { challenge: true }).list.every(
        (i) => !i.stage,
      ),
    );
  }
  for (const change of [
    (l) => (l.patterns[0].focus = "absent"),
    (l) => delete l.words[0].example,
    (l) => (l.words[0].pl = l.words[1].pl),
    (l) => (l.words[0].en = l.words[1].en),
    (l) => (l.words = l.words.slice(0, 2)),
  ]) {
    const broken = structuredClone(course);
    change(broken.units[0].lesson);
    assert.throws(() => validateCourse(broken), /teaching sequence/);
  }
});
test("practice time ignores hidden intervals and caps idle time without enforcing a minimum", () => {
  assert.equal(addPracticeTime(0, null, 138000), 0);
  assert.equal(addPracticeTime(900, 1000, 5100), 5000);
  assert.equal(addPracticeTime(1000, 0, 600000), 91000);
  assert.equal(addPracticeTime(900, 5000, 2000), 900);
  assert.equal(addPracticeTime(86400000, 0, 99), 86400000);
});

test("parent log exposes only the latest full result per lesson with bounded fields", () => {
  const row = {
    unitId: "u01",
    day: "2026-12-20",
    independent: 10,
    helped: 3,
    missed: 1,
    total: 14,
    activeMs: 610000,
  };
  const report = familySummary(loadCourse(), "Fox", [
    { ...row, unitId: "u02", challenge: true, completed: true },
    { ...row, unitId: "u03", completed: false },
    {
      ...row,
      completed: true,
      id: "private",
      note: "private",
      typed: "private",
    },
    { ...row, completed: true, day: "2026-12-19" },
  ]);
  assert.deepEqual(report, { alias: "Fox", rows: [row] });
  assert.ok(validSummary(report));
  const all = loadCourse().units.map(({ id }) => ({
    ...row,
    unitId: id,
    completed: true,
  }));
  const full = familySummary(loadCourse(), "Fox", all);
  assert.equal(full.rows.length, 12);
  assert.ok(validSummary(full));
  assert.ok(JSON.stringify(full).length < 4096);
});
