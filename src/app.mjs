import { bindMatching } from "./matching.mjs";
import { familySummary, validToken } from "./family.mjs";
import { familyEndpoint, parentLink, readParentLog } from "./parent-log.mjs";
import {
  APP_VERSION,
  COURSE_ID,
  activities,
  addPracticeTime,
  buildSession,
  matchPair,
  recapSize,
  validPractice,
  localDay,
  logbook,
  lessonOverview,
  practiceTime,
  normalize,
  progress,
  resultMessage,
  resumePosition,
  shuffled,
  validateCourse,
  weekFor,
  weeklyReport,
} from "./engine.mjs";
import {
  initialSyncUrl,
  openDatabase,
  syncProfile,
  validateBackup,
  validateSyncUrl,
} from "./persistence.mjs";
import { art, icon } from "./art.mjs";

const app = document.getElementById("app");
const el = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uid = () => crypto.randomUUID();
const newKey = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(24)),
    (b) => "abcdefghijkmnopqrstuvwxyz2345678"[b % 32],
  ).join("");
const validKey = (value) => /^[a-z2-9]{12,32}$/.test(value);
let course,
  store,
  config,
  key,
  events = {},
  round,
  pending = [],
  syncBusy = false,
  syncError = "",
  screen;
const name = () => progress(events).name;
const number = (u) => course.units.indexOf(u) + 1;
const findUnit = (id) => course.units.find((u) => u.id === id);
const pad = (n) => String(n).padStart(2, "0");
const label = (u) => `Lesson ${number(u)} · ${u.lesson.title}`;
const badge = (u) =>
  `<span class="art tint-${number(u) % 4}">${art(u.id)}</span>`;
const playerKeys = () =>
  JSON.parse(localStorage.getItem("club-players") || "[]").filter(validKey);
const remember = () =>
  localStorage.setItem(
    "club-players",
    JSON.stringify([...new Set([...playerKeys(), key])]),
  );
const inReview = () =>
  config.familyPreview || config.releaseStatus !== "approved";
const syncSetting = () => "club-sync:" + key;
const syncUrl = () =>
  inReview() ? "" : (localStorage.getItem(syncSetting()) ?? config.syncUrl);
const status = () =>
  linked()
    ? endpoint.preview
      ? "Podgląd dla rodzica na tym komputerze."
      : "Dziennik dla rodzica włączony."
    : syncError
      ? "Nie udało się połączyć. Wyniki są zapisane tutaj."
      : !syncUrl()
        ? "Wyniki są tylko w tej przeglądarce."
        : pending.length
          ? "Czekam na wysłanie wyników."
          : "Synchronizacja włączona.";
function message(text) {
  if (el("message")) el("message").textContent = text;
}
function guard(fn) {
  return async (e) => {
    try {
      await fn(e);
    } catch {
      message(
        "Nie udało się zapisać zmiany. Sprawdź wolne miejsce i spróbuj jeszcze raz.",
      );
    }
  };
}
function on(id, fn) {
  if (el(id)) el(id).onclick = guard(fn);
}
async function refresh() {
  ({ events, pending } = await store.load(key));
}
async function record(type, fields) {
  await store.add(key, [
    {
      id: uid(),
      type,
      courseId: COURSE_ID,
      courseVersion: course.version,
      appVersion: APP_VERSION,
      at: new Date().toISOString(),
      day: localDay(),
      ...fields,
    },
  ]);
  await refresh();
}
async function synchronise() {
  if (!store || !config || !syncUrl() || syncBusy) return;
  syncBusy = true;
  try {
    await syncProfile(store, key, syncUrl());
    await refresh();
    syncError = "";
    sendCompletions();
    if (screen === "home") home();
    if (screen === "log" && !el("family-panel")?.querySelector("details[open]"))
      showLog();
  } catch {
    syncError = "offline";
  } finally {
    syncBusy = false;
    if (el("status")) el("status").textContent = status();
  }
}
function download(filename, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const canSpeak = () =>
  Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
function speak(text) {
  const fail = () => {
    message("Nie słychać głosu? Sprawdź głośność albo przeczytaj tekst.");
    if (el("read") && !el("read").hidden) el("read").click();
  };
  if (!canSpeak()) return fail();
  speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  const activeTranscript = el("transcript");
  voice.lang = "en-US";
  voice.rate = 0.86;
  voice.onerror = (e) => {
    if (
      activeTranscript === el("transcript") &&
      !["canceled", "interrupted"].includes(e.error)
    )
      fail();
  };
  speechSynthesis.speak(voice);
}
// Answer feedback is inserted after the initial render.
app.addEventListener("click", (e) => {
  const button = e.target.closest("button[data-say]");
  if (button) speak(button.dataset.say);
});
function display(view, html) {
  window.speechSynthesis?.cancel();
  screen = view;
  const inTask = view === "task";
  app.innerHTML = `
    <header>
      ${
        inTask
          ? `<strong>${esc(round.unit.lesson.title)}</strong><button class="link" id="exit">${icon("exit")} Save &amp; exit</button>`
          : `<button id="logo" aria-label="English Club · Lessons"><span class="mark">e<span>!</span></span>English Club</button>
       <nav><button id="log">${icon("book")} Logbook</button>
       <button id="profile" aria-label="Player · ${esc(name() || "Choose a nickname")}" title="${esc(name() || "Player")}">${name() ? esc(Array.from(name())[0].toUpperCase()) : icon("person")}</button></nav>`
      }
    </header>
    <div id="message" lang="pl" role="status"></div>
    <section class="${view === "home" ? "wide" : "narrow"}">${html}</section>`;
  on("exit", () => {
    if (round.busy) return;
    savePoint();
    home();
    synchronise();
  });
  on("logo", home);
  on("lessons", home);
  on("profile", () => players());
  on("log", showLog);
  document.querySelectorAll("[data-pl]").forEach(
    (b) =>
      (b.onclick = () => {
        const help = el(b.dataset.pl);
        help.hidden = !help.hidden;
        b.setAttribute("aria-expanded", String(!help.hidden));
      }),
  );
  const title = app.querySelector("h1");
  if (title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}
const back = `<button class="link back" id="lessons">${icon("back")} Lessons</button>`;
const help = (id = "polish") =>
  `<button class="link translate" lang="pl" data-pl="${id}" aria-controls="${id}" aria-expanded="false">Po polsku</button>`;
const listen = (text, caption = "Listen") =>
  `<button class="audio" data-say="${esc(text)}" aria-label="Listen · ${esc(text)}">${icon("sound")}${esc(caption)}</button>`;
const checkpoint = (u) => `club-round:${key}:${u.id}`;

// A checkpoint only refers to known activities. The answers in IndexedDB
// decide what is still open, even if the last page closed during feedback.
function saved(u) {
  try {
    const draft = JSON.parse(localStorage.getItem(checkpoint(u)));
    if (
      !draft ||
      ![course.version, "2026.12-lessons.1", "2026.12-lessons.2"].includes(
        draft.version,
      ) ||
      !Array.isArray(draft.ids) ||
      !/^[a-zA-Z0-9_-]{8,100}$/.test(draft.id) ||
      Object.values(events).some(
        (e) => e.sessionId === draft.id && e.type === "session" && e.completed,
      )
    )
      return;
    const current = draft.version === course.version;
    if (
      current &&
      !draft.challenge &&
      !validPractice(course, u, draft.practice)
    )
      return;
    const pool = course.units.slice(0, number(u)).flatMap(activities);
    const list = draft.ids.map((id) => pool.find((i) => i.id === id));
    if (!list.length || list.some((i) => !i)) return;
    return {
      ...draft,
      list,
      unit: u,
      legacy: draft.version === "2026.12-lessons.1",
      practice: current && !draft.challenge ? draft.practice : undefined,
    };
  } catch {
    return;
  }
}
function home() {
  round = null;
  const rows = logbook(events);
  const recent = course.units
    .map(saved)
    .filter(Boolean)
    .sort((a, b) => b.updated - a.updated)[0];
  const last = rows.find((r) => r.completed && findUnit(r.unitId));
  const banner = recent
    ? `<button class="resume" id="continue">${icon("again")} Continue · ${esc(recent.unit.lesson.title)} ${icon("next")}</button>`
    : last
      ? `<button class="resume" id="last">${icon("check")} Last · ${esc(findUnit(last.unitId).lesson.title)} ${icon("next")}</button>`
      : "";
  display(
    "home",
    `
    <div class="hero"><div>
    <div class="kicker">${esc(name() ? `Hi, ${name()}!` : "English practice")}</div>
    <h1>Pick a lesson</h1>
    <p>Start anywhere. Take your time.</p>
    ${help()}</div>
    <div class="field" aria-hidden="true"><div class="pitch"></div>${art("u01")}<b>✦</b><i>✦</i></div></div>
    <p lang="pl" class="explain" id="polish" hidden>Wybierz dowolną lekcję. Jeśli znasz już temat, wybierz „Challenge” i spróbuj trzech trudniejszych zadań.</p>
    ${banner}
    <div class="filters" aria-label="Lessons">
      <button aria-pressed="true" data-group="0">All</button>
      ${[1, 5, 9].map((n) => `<button aria-pressed="false" data-group="${n}">${n}–${n + 3}</button>`).join("")}
    </div>
    <div class="grid">${course.units
      .map((u, i) => {
        const done =
          rows.find((r) => r.unitId === u.id && r.completed && !r.challenge) ??
          rows.find((r) => r.unitId === u.id && r.completed);
        return `<button class="tile" id="${u.id}">${badge(u)}
       <span class="tile-body"><small>${pad(i + 1)}${saved(u) ? " · Continue" : done ? (done.challenge ? " · Challenge ✓" : " · Done ✓") : ""}</small>
       <strong>${esc(u.lesson.title)}</strong><span>${esc(u.lesson.model[0].en)}</span></span>
       ${icon("next")}</button>`;
      })
      .join("")}</div>
    <footer><button class="link" id="settings" lang="pl">Ustawienia i kopie</button></footer>`,
  );
  course.units.forEach((u) => on(u.id, () => lesson(u)));
  on("continue", () => resume(recent));
  on("last", () => showLog());
  on("settings", settings);
  const groups = app.querySelectorAll("[data-group]");
  groups.forEach(
    (b) =>
      (b.onclick = () => {
        groups.forEach((other) =>
          other.setAttribute("aria-pressed", String(other === b)),
        );
        const from = Number(b.dataset.group);
        course.units.forEach(
          (u, i) =>
            (el(u.id).hidden = !!from && (i + 1 < from || i + 1 >= from + 4)),
        );
      }),
  );
}
const stageNames = {
  words: "Words",
  phrases: "Useful phrases",
  grammar: "Grammar",
};
function lesson(u) {
  const l = u.lesson,
    draft = saved(u);
  const hasPractice = !draft || Boolean(draft.practice);
  const recapCount = hasPractice ? recapSize(number(u) - 1) : 0;
  display(
    "lesson",
    `${back}
    <div class="topic tint-${number(u) % 4}"><div><div class="kicker">Lesson ${pad(number(u))}</div>
    <h1>${esc(l.title)}</h1><p>${esc(l.goal)}</p></div>${badge(u)}</div>
    <div class="line"><h2>Today’s lesson</h2>${help()}</div>
    <div id="polish" class="explain" lang="pl" hidden><strong>${esc(l.goalPl)}</strong>
    <p>${recapCount ? "Na rozgrzewkę przypomnisz sobie kilka słów. " : ""}Posłuchasz rozmowy i zobaczysz, jak budować zdania. ${hasPractice ? "Na koniec połączysz słowa z tłumaczeniami." : ""}</p>
    Krótkie wyzwanie to trzy pytania. W dzienniku zobaczysz je osobno.</div>
    <ol class="outline">
      ${recapCount ? `<li><strong>Quick recap</strong>${recapCount} words from earlier lessons</li>` : ""}
      <li><strong>Words</strong>${esc(
        l.words
          .slice(0, 3)
          .map((w) => w.en)
          .join(" · "),
      )}</li>
      <li><strong>Useful phrases</strong>${esc(l.model[0].en)}</li>
      <li><strong>Grammar</strong>${esc(l.patterns[0].en)}</li>
      <li><strong>Practice</strong>Listen, read, write and speak</li>
      ${hasPractice ? `<li><strong>Word match</strong>Match all ${l.words.length} pairs</li>` : ""}
    </ol>
    <div class="actions">${
      draft
        ? `<button class="primary" id="resume">Continue ${icon("next")}</button>`
        : `<button class="primary" id="start">Start lesson · 10 min ${icon("next")}</button>`
    }</div>
    ${draft ? '<button class="link" id="leave">End this round</button>' : `<button class="link" id="challenge">${icon("spark")} Quick challenge · 3 questions</button>`}`,
  );
  on("resume", () => resume(draft));
  on("leave", () => {
    localStorage.removeItem(checkpoint(u));
    lesson(u);
  });
  const begin = (challenge) =>
    name() ? start(u, challenge) : players(() => start(u, challenge));
  on("start", () => begin(false));
  on("challenge", () => begin(true));
}

function spokenLine(line, i) {
  let text = esc(line.en);
  if (line.focus) {
    const at = line.en.indexOf(line.focus);
    text =
      esc(line.en.slice(0, at)) +
      "<mark>" +
      esc(line.focus) +
      "</mark>" +
      esc(line.en.slice(at + line.focus.length));
  }
  const contents = `<span class="speaker side-${i % 2}">${canSpeak() ? icon("sound") : i + 1}</span><span>${text}<small lang="pl">${esc(line.pl)}</small></span>`;
  return canSpeak()
    ? `<button class="line-say" data-say="${esc(line.en)}">${contents}</button>`
    : `<div class="line-say">${contents}</div>`;
}

function teach(stage) {
  const l = round.unit.lesson;
  let body;
  if (stage === "words") {
    body = `<p lang="pl">Wybierz słowo. Powiedz je na głos, a potem spróbuj użyć go w zdaniu.</p>
      <div class="word-tabs">${l.words.map((word, i) => `<button id="word-tab-${i}" aria-pressed="false">${esc(word.en)}</button>`).join("")}</div>
      <div id="word-card" aria-live="polite"></div>`;
  } else if (stage === "phrases") {
    body = `<p lang="pl">${esc(l.rolePl)}</p><div class="model bilingual">${l.model.map(spokenLine).join("")}</div>
    <button class="link" id="hide-polish" aria-pressed="false">Hide Polish</button>`;
  } else {
    body = `<div class="tip" lang="pl">${esc(l.tip)}</div><div class="model bilingual">${l.patterns.map(spokenLine).join("")}</div>
      <p lang="pl">Przeczytaj zdania na głos. Co zmienia się w zaznaczonych miejscach?</p>`;
  }
  display(
    "task",
    `<div class="study"><div class="kicker">Learn · ${Object.keys(stageNames).indexOf(stage) + 1} / 3</div>
    <h1>${stageNames[stage]}</h1>${body}
    <button class="primary" id="practice">Try it ${icon("next")}</button></div>`,
  );
  if (stage === "words") {
    function showWord(i) {
      round.word = i;
      savePoint();
      const w = l.words[i];
      l.words.forEach((_, j) =>
        el("word-tab-" + j).setAttribute("aria-pressed", String(i === j)),
      );
      el("word-card").innerHTML =
        `<div class="word-card tint-${number(round.unit) % 4}">
        <div class="line"><strong>${esc(w.en)}</strong>${canSpeak() ? listen(w.en) : ""}</div>
        <p lang="pl">${esc(w.pl)}</p>
        <div class="model bilingual">${spokenLine(w.example, 0)}</div></div>
        <div class="line"><button class="link" id="previous-word" ${!i ? "disabled" : ""}>${icon("back")} Back</button>
        <span>${i + 1} / ${l.words.length}</span>
        <button class="link" id="next-word" ${i + 1 === l.words.length ? "disabled" : ""}>Next word ${icon("next")}</button></div>`;
      on("previous-word", () => showWord(i - 1));
      on("next-word", () => showWord(i + 1));
      el("practice").textContent =
        i + 1 === l.words.length ? "Try it" : "I know these words";
      el("practice").className = i + 1 === l.words.length ? "primary" : "link";
      el("next-word").className =
        i + 1 === l.words.length ? "link" : "next-word";
    }
    l.words.forEach((_, i) => on("word-tab-" + i, () => showWord(i)));
    showWord(l.words[round.word] ? round.word : 0);
  }
  on("hide-polish", () => {
    const hidden = app
      .querySelector(".bilingual")
      .classList.toggle("english-only");
    el("hide-polish").textContent = hidden ? "Show Polish" : "Hide Polish";
    el("hide-polish").setAttribute("aria-pressed", String(hidden));
  });
  on("practice", () => {
    round.taught = stage;
    savePoint();
    question();
  });
}

function recapQuestion() {
  const p = round.practice;
  const q = p.recap[p.cursor];
  const source = findUnit(q.unitId),
    words = source.lesson.words;
  const word = words[q.answer];
  const last = p.cursor === p.recap.length - 1;
  display(
    "task",
    `<div class="study recap">
    <div class="line"><strong>Quick recap</strong><span>${p.cursor + 1} / ${p.recap.length}</span></div>
    <progress max="${p.recap.length}" value="${p.cursor + 1}" aria-label="Quick recap"></progress>
    <div class="line"><h1>What does it mean?</h1>${help()}</div>
    <p class="explain" id="polish" lang="pl" hidden>Wybierz polskie znaczenie. To rozgrzewka bez punktów.</p>
    <div class="word-card tint-${number(source) % 4}">
      <div class="kicker">${esc(label(source))}</div>
      <div class="line"><strong>${esc(word.en)}</strong>${canSpeak() ? listen(word.en) : ""}</div>
    </div>
    <div id="recap-options" lang="pl">${q.options.map((id, i) => `<button class="choice" id="recap-${i}"><span>${"ABC"[i]}</span>${esc(words[id].pl)}</button>`).join("")}</div>
    <button id="recap-hint" class="link">${icon("spark")} Hint</button>
    <div id="recap-message" role="status"></div>
    <button id="recap-next" class="primary" hidden>${last ? "Start learning" : "Next"} ${icon("next")}</button>
    </div>`,
  );
  function feedback(wrong = false) {
    el("recap-hint").hidden = p.solved || p.hint;
    el("recap-next").hidden = !p.solved;
    const example = word.example;
    el("recap-message").innerHTML =
      `<div class="feedback ${p.solved ? "good" : "fix"}">
      <strong>${p.solved ? "That’s right!" : wrong ? "Try again" : "Example"}</strong>
      <p>${esc(example.en)}</p><p lang="pl">${esc(example.pl)}</p>
      ${canSpeak() ? listen(example.en) : ""}</div>`;
    if (p.solved) {
      q.options.forEach((value, i) => {
        const button = el("recap-" + i);
        button.disabled = true;
        if (value === q.answer) {
          button.classList.add("right-word");
          button.querySelector("span").innerHTML = icon("check");
        }
      });
      el("recap-next").focus();
    }
  }
  q.options.forEach((value, i) =>
    on("recap-" + i, () => {
      if (p.solved) return;
      p.solved = value === q.answer;
      if (!p.solved) {
        p.hint = true;
        el("recap-" + i).classList.add("wrong-word");
      }
      savePoint();
      feedback(!p.solved);
    }),
  );
  on("recap-hint", () => {
    p.hint = true;
    savePoint();
    feedback();
  });
  on("recap-next", () => {
    if (!p.solved) return;
    p.cursor++;
    p.solved = false;
    p.hint = false;
    savePoint();
    showStep();
  });
  if (p.hint || p.solved) feedback();
}

function wordBoard() {
  const words = round.unit.lesson.words;
  display(
    "task",
    `<div class="study matching">
    <div class="line"><strong>Word match</strong><span id="pairs-count"></span></div>
    <progress max="${words.length}" id="pairs-progress" aria-label="Matched pairs"></progress>
    <h1>Match the words</h1>
    <p class="pair-guide" lang="pl">Przeciągnij słowo na jego tłumaczenie albo dotknij obu słów po kolei.</p>
    <div class="pair-columns" aria-hidden="true"><span>English</span><span lang="pl">Polski</span></div>
    <div id="pair-board" role="group" aria-label="Match the words"></div>
    <div id="pair-message" role="status"></div>
    <button id="finish" class="primary" disabled>Finish lesson ${icon("check")}</button></div>`,
  );
  function tile(side, i, done) {
    return `<button type="button" class="pair-word" lang="${side}" data-side="${side}" data-index="${i}" ${done ? "disabled" : 'aria-pressed="false"'}>${esc(words[i][side])}</button>`;
  }
  const note = el("pair-message");
  function paint() {
    const { matched, order } = round.practice;
    const complete = matched.length === words.length;
    el("pairs-count").textContent = matched.length + " / " + words.length;
    el("pairs-progress").value = matched.length;
    el("finish").disabled = !complete;
    const board = el("pair-board");
    board.innerHTML = order
      .map((other, i) => {
        const done = matched.includes(i);
        return `<div class="pair-row ${done ? "paired" : ""}">${tile("en", i, done)}
        <span aria-hidden="true">${done ? icon("check") : ""}</span>${tile("pl", other, done)}</div>`;
      })
      .join("");
    if (complete) {
      note.innerHTML = `<strong>All matched!</strong> <span lang="pl">Wszystkie słowa mają parę.</span>`;
      el("finish").focus();
    }
  }
  paint();
  bindMatching(
    el("pair-board"),
    (en, pl) => {
      const current = round.practice;
      const next = matchPair(current, en, pl);
      if (next === current) {
        const example = words[en].example;
        note.innerHTML = `<strong>Try again</strong> · ${esc(example.en)} <span lang="pl">${esc(example.pl)}</span> ${canSpeak() ? listen(example.en) : ""}`;
        return;
      }
      round.practice = next;
      savePoint();
      note.innerHTML = `<strong>${esc(words[en].en)}</strong> · <span lang="pl">${esc(words[en].pl)}</span> ${canSpeak() ? listen(words[en].en) : ""}`;
      paint();
      el("pair-board")
        .querySelector("button:enabled")
        ?.focus({ preventScroll: true });
    },
    () => {
      note.replaceChildren();
    },
  );
  on("finish", () => {
    if (round.practice.matched.length === words.length) return finish();
  });
}

function speaking() {
  const l = round.unit.lesson;
  display(
    "task",
    `<div class="study"><div class="kicker">Speaking</div><h1>Say it out loud</h1>
   <div class="speech"><p>${esc(l.say)}</p>${canSpeak() ? listen(l.say) : ""}
   <p class="explain" lang="pl">${esc(l.sayPl)}</p>
   <details><summary>Example</summary><p>${esc(l.example)}</p>${canSpeak() ? listen(l.example) : ""}</details></div>
   <p lang="pl">Nie nagrywamy głosu. To zadanie nie ma punktów.</p>
   ${round.practice ? `<button id="to-match" class="primary">Word match ${icon("next")}</button>` : `<button id="finish" class="primary">Finish lesson ${icon("check")}</button>`}</div>`,
  );
  on("to-match", () => {
    round.practice.matching = true;
    savePoint();
    wordBoard();
  });
  on("finish", finish);
}

function showStep() {
  if (round.practice && round.practice.cursor < round.practice.recap.length)
    return recapQuestion();
  if (round.index === round.list.length) {
    if (round.challenge || round.legacy) return finish();
    return round.practice?.matching ? wordBoard() : speaking();
  }
  const item = round.list[round.index];
  if (
    !round.challenge &&
    round.unit.items.includes(item) &&
    item.stage &&
    round.taught !== item.stage &&
    !round.retry
  )
    return teach(item.stage);
  question();
}

async function players(after = home) {
  const keys = playerKeys();
  const profiles = await Promise.all(
    keys.map(async (k) => ({
      k,
      name: progress((await store.load(k)).events).name,
    })),
  );
  display(
    "players",
    `${back}<h1>Who’s playing?</h1>
    <p lang="pl">Wystarczy pseudonim. Każdy ma swój dziennik.</p>
    ${profiles.map((p, i) => `<button class="choice" id="player-${i}">${icon("person")}${esc(p.name)} ${p.k === key ? icon("check") : ""}</button>`).join("")}
    <form id="new-player"><label for="alias">${profiles.length ? "New player" : "Nickname"}</label>
    <input id="alias" maxlength="24" placeholder="Fox" autocomplete="off" required>
    <button class="primary">Continue ${icon("next")}</button></form>
    <button class="link" id="settings" lang="pl">Ustawienia i kopie</button>`,
  );
  on("settings", settings);
  async function activate(k) {
    key = k;
    localStorage.setItem("pilot-profile-key", key);
    history.replaceState(null, "", location.pathname + location.search);
    await refresh();
    sendCompletions();
  }
  profiles.forEach(({ k }, i) =>
    on("player-" + i, async () => {
      await activate(k);
      await after();
      synchronise();
    }),
  );
  el("new-player").onsubmit = guard(async (e) => {
    e.preventDefault();
    const alias = el("alias").value.trim();
    if (!/^[\p{L}\p{M}0-9 -]{1,24}$/u.test(alias))
      return message("Użyj liter, cyfr, spacji lub kreski.");
    if (profiles.some((p) => p.name.toLowerCase() === alias.toLowerCase()))
      return message("Ten gracz już tu jest. Wybierz go z listy.");
    if (name()) await activate(newKey());
    await record("profile", { name: alias });
    remember();
    await after();
    synchronise();
  });
}

async function start(unit, challenge) {
  const { list, practice } = buildSession(course, unit.id, { challenge });
  const id = uid();
  await record("plan", {
    week: weekFor(course, unit.id),
    newPerDay: 4,
    maxExercises: 20,
    sessionId: id,
    planned: list.length,
    focus: [],
    unitId: unit.id,
    challenge,
  });
  resume({ id, unit, list, practice, challenge, version: course.version });
}
function tick() {
  if (!round) return;
  const now = performance.now();
  round.activeMs = addPracticeTime(round.activeMs, round.lastTick, now);
  round.lastTick = document.hidden ? null : now;
}
document.addEventListener("visibilitychange", () => {
  if (round) savePoint();
});
window.addEventListener("pagehide", () => {
  if (round) savePoint();
});
app.addEventListener("click", tick, true);
app.addEventListener("input", tick, true);

function savePoint() {
  tick();
  const { id, unit, list, challenge, hintId } = round;
  localStorage.setItem(
    checkpoint(unit),
    JSON.stringify({
      id,
      version: round.version,
      activeMs: round.activeMs,
      practice: round.practice,
      taught: round.taught,
      word: round.word,
      ids: list.map((i) => i.id),
      challenge,
      hintId,
      updated: Date.now(),
    }),
  );
}
function resume(draft) {
  round = {
    ...draft,
    activeMs: Number.isInteger(draft.activeMs) ? draft.activeMs : 0,
    lastTick: null,
    busy: false,
    ...resumePosition(draft.list, events, draft.id),
  };
  savePoint();
  return showStep();
}
const fields = () => ({
  sessionId: round.id,
  unitId: round.unit.id,
  challenge: round.challenge,
  week: weekFor(course, round.unit.id),
  planned: round.list.length,
});
function question() {
  const { list, index, unit, retry } = round;
  const item = list[index],
    gap = item.gap;
  const listening = item.kind === "listen" && canSpeak();
  const order = item.kind === "order",
    spell = item.kind === "spell";
  const recap = !unit.items.includes(item);
  const title = order
    ? "Make a sentence"
    : spell
      ? "Write the word"
      : listening
        ? "Listen and choose"
        : gap.q === "___"
          ? "Choose the answer"
          : "Fill the gap";
  const instruction = order
    ? "Klikaj słowa po kolei, żeby ułożyć zdanie."
    : spell
      ? "Wpisz brakujące słowo po angielsku."
      : listening
        ? "Posłuchaj i wybierz odpowiedź."
        : "Wybierz odpowiedź, która tu pasuje.";
  const options = shuffled(gap.options),
    tokens = shuffled(item.en.split(" "));
  if (tokens.join(" ") === item.en) tokens.push(tokens.shift());
  const selected = [];
  let response;
  if (order)
    response = `<div class="slot" id="slot" aria-live="polite">…</div>
    <div class="tokens">${tokens.map((t, i) => `<button id="word-${i}">${esc(t)}</button>`).join("")}</div>
    <div class="actions"><button id="undo" class="secondary">${icon("again")} Undo</button><button class="primary" id="check" disabled>Check</button></div>`;
  else if (spell)
    response = `<form id="write"><label for="typed" class="sr">Your answer</label><input id="typed" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" placeholder="${esc(gap.a[0] + " " + "_ ".repeat(gap.a.length - 1))}" required><button class="primary" id="check">Check ${icon("check")}</button></form>`;
  else
    response = options
      .map(
        (v, i) =>
          `<button class="choice" id="answer-${i}"><span>${"ABC"[i]}</span>${esc(v)}</button>`,
      )
      .join("");
  display(
    "task",
    `
    <div class="line"><strong>${recap ? "Quick review" : round.challenge ? "Challenge" : (stageNames[item.stage] ?? "Practice")}</strong><span>${index + 1} / ${list.length}</span></div>
    <progress aria-label="Questions" max="${list.length}" value="${index + 1}"></progress>
    <div class="line"><h1>${title}</h1>${help()}</div>
    <div id="polish" class="explain" lang="pl" hidden>${instruction} „Hint” to podpowiedź. „Save &amp; exit” pozwala wrócić później.</div>
    ${retry ? `<p class="tip" lang="pl">${esc(item.why)}</p>` : ""}
    <div class="prompt tint-${number(unit) % 4}">
      <p id="transcript" ${listening ? "hidden" : ""}>${esc(item.scene)}</p>
      ${
        listening
          ? `<button class="audio play" id="play">${icon("sound")} Listen</button><button class="link" id="read">Read instead</button>`
          : canSpeak()
            ? listen(item.scene)
            : ""
      }
      ${order || gap.q === "___" ? "" : `<strong>${esc(gap.q)}</strong>`}
    </div>
    <div id="response">${response}</div>
    <div id="help-box"><button id="hint" class="link">${icon("spark")} Hint</button>
    <div id="clue" class="explain" hidden><p lang="pl">${esc(item.scenePl)} ${esc(order ? item.pl : item.why)}</p>
      <details><summary>Show me</summary><strong>${esc(item.en)}</strong><p lang="pl">${esc(item.pl)}</p>${canSpeak() ? listen(item.en) : ""}</details>
    </div></div>
    <div id="feedback" aria-live="polite"></div>`,
  );
  let mode = listening ? "listen" : item.kind === "listen" ? "gap" : item.kind;
  on("play", () => speak(item.scene));
  on("read", () => {
    mode = "gap";
    el("transcript").hidden = false;
    el("read").hidden = true;
  });
  function reveal() {
    round.hintId = item.id;
    savePoint();
    el("clue").hidden = false;

    el("hint").hidden = true;
  }
  on("hint", reveal);
  if (round.hintId === item.id) reveal();
  // Explain each new action once for this player. The instructions reveal no answers.
  if (
    !Object.values(events).some(
      (e) => e.type === "attempt" && e.unitId && e.kind === mode,
    )
  )
    app.querySelector("[data-pl]").click();
  const started = Date.now();
  let finished = false;
  async function submit(value) {
    if (finished || round.busy || !value.trim()) return;
    round.busy = true;
    const correct = normalize(value) === normalize(order ? item.en : gap.a);
    const assisted = !!retry || round.hintId === item.id;
    try {
      await record("attempt", {
        ...fields(),
        itemId: item.id,
        itemRevision: item.revision,
        kind: mode,
        correct,
        assisted,
        retry: !!retry,
        durationMs: Math.min(86400000, Math.max(0, Date.now() - started)),
      });
      finished = true;
    } finally {
      round.busy = false;
    }
    window.speechSynthesis?.cancel();
    el("response").hidden = true;
    el("help-box").hidden = true;
    const again = !correct && !retry,
      last = index === list.length - 1;
    el("transcript").hidden = false;
    if (el("read")) el("read").hidden = true;
    el("feedback").innerHTML =
      `<div class="feedback ${correct ? "good" : "fix"}">
      <h2>${correct ? (retry ? "Got it!" : "That’s right!") : again ? "Take another look" : "Here’s the answer"}</h2>
      ${!again ? `<strong>${esc(item.en)}</strong><p lang="pl">${esc(item.pl)}</p>${canSpeak() ? listen(item.en) : ""}` : ""}
      ${!correct ? `<p lang="pl">${esc(item.why)}</p>` : ""}
      </div>
      <button class="primary" id="next">${again ? "Try again" : last && (round.challenge || round.legacy) ? "Finish" : "Next"} ${icon(again ? "again" : "next")}</button>`;
    on("next", async () => {
      if (round.busy) return;
      if (again) {
        round.retry = true;
        question();
        return;
      }
      if (last && (round.challenge || round.legacy)) return finish();
      round.retry = false;
      round.index++;
      savePoint();
      return showStep();
    });
    el("next").focus();
  }
  options.forEach((v, i) => on("answer-" + i, () => submit(v)));
  if (spell)
    el("write").onsubmit = guard(async (e) => {
      e.preventDefault();
      await submit(el("typed").value);
    });
  if (order) {
    function update() {
      el("slot").textContent = selected.map((i) => tokens[i]).join(" ") || "…";
      el("check").disabled = selected.length !== tokens.length;
      el("undo").disabled = !selected.length;
    }
    tokens.forEach((_, i) =>
      on("word-" + i, () => {
        selected.push(i);
        el("word-" + i).disabled = true;
        update();
      }),
    );
    on("undo", () => {
      el("word-" + selected.pop()).disabled = false;
      update();
    });
    on("check", () => submit(el("slot").textContent));
    update();
  }
  if (listening) speak(item.scene);
}
async function finish() {
  if (round.busy) return;
  round.busy = true;
  const { unit, id, challenge, practice } = round;
  tick();
  const durationMs = round.activeMs;
  try {
    await record("session", {
      ...fields(),
      completed: true,
      durationMs,
      activeMs: durationMs,
    });
  } finally {
    round.busy = false;
  }
  localStorage.removeItem(checkpoint(unit));
  round = null;
  const row = logbook(events).find((r) => r.id === id);
  const next = course.units[number(unit)];
  display(
    "result",
    `<div class="topic tint-${number(unit) % 4}">
    <div><div class="kicker">${esc(label(unit))}</div><h1>${challenge ? "Challenge complete!" : "Lesson complete!"}</h1></div>${badge(unit)}</div>
    ${counts(row)}
    ${practice ? `<p lang="pl">${practice.recap.length ? "Powtórka i łączenie w pary są" : "Łączenie w pary jest"} bez punktów.</p>` : ""}
    <p lang="pl" class="tip">${challenge ? "Wyzwanie" : "Lekcja"} · ${practiceTime(row.activeMs)} · Wynik jest już w dzienniku.</p>
    <div id="family-status" role="status" lang="pl"></div>
    <button class="link" id="open-log">${icon("book")} Logbook</button>
    ${next ? `<button class="primary" id="next-lesson">Next lesson ${icon("next")}</button>` : ""}
    <div class="actions"><button id="lessons" class="secondary">All lessons</button><button class="secondary" id="share">${icon("share")} Share</button></div>
    <div id="share-text"></div>`,
  );
  on("open-log", showLog);
  on("next-lesson", () => lesson(next));
  bindShare(row, "share", "share-text");
  if (!challenge) sendCompletions();
  synchronise();
}
const counts = (
  row,
) => `<div class="counts" lang="pl"><span><strong>${row.independent}/${row.total}</strong>Od razu, bez pomocy</span>
  <span><strong>${row.helped}</strong>Z pomocą lub po poprawce</span><span><strong>${row.missed}</strong>Do ćwiczenia</span></div>`;
const rowTitle = (row) =>
  findUnit(row.unitId)
    ? label(findUnit(row.unitId))
    : `Pilot · tydzień ${Number(row.week) || "?"}`;
function bindShare(row, button, target) {
  on(button, () => {
    const text = resultMessage(name(), rowTitle(row), row);
    el(target).innerHTML =
      `<div lang="pl" class="explain"><p>Wyślij tylko zaufanej osobie. W wiadomości będzie pseudonim i wynik tej rundy.</p>
      <textarea aria-label="Treść wiadomości" id="summary-${button}" readonly>${esc(text)}</textarea>
      <div class="actions">${navigator.share ? '<button class="secondary" id="send-' + button + '">Udostępnij</button>' : ""}
      <button class="secondary" id="copy-${button}">Kopiuj</button></div></div>`;
    on("send-" + button, async () => {
      try {
        await navigator.share({ text });
      } catch (e) {
        if (e.name !== "AbortError")
          message("Skopiuj wynik i wklej go do wiadomości.");
      }
    });
    on("copy-" + button, async () => {
      const area = el("summary-" + button);
      area.select();
      try {
        await navigator.clipboard.writeText(text);
        el("copy-" + button).textContent = "Skopiowano";
      } catch {
        message("Zaznaczony tekst możesz teraz skopiować.");
      }
    });
    el(target).scrollIntoView({ block: "nearest" });
  });
}
function overview(rows, parent = false) {
  const summary = lessonOverview(course, rows);
  if (parent) {
    const rank = ({ entry }) => (entry ? rows.indexOf(entry) : rows.length);
    summary.sort((a, b) => rank(a) - rank(b));
  }
  const completed = summary.filter((r) => r.state === "completed").length;
  const labels = {
    completed: "Ukończona",
    partial: "W toku",
    challenge: "Tylko wyzwanie",
    new: parent ? "Brak wyniku" : "Jeszcze nie",
  };
  return `<div class="overview" lang="pl">
    <div class="line"><h2>Ukończone lekcje</h2><strong id="completed-count">${completed} / ${summary.length}</strong></div>
    <progress max="${summary.length}" value="${completed}" aria-label="Ukończone lekcje"></progress>
    <p>${parent ? "Najnowsze wyniki są na górze. Liczą się pełne lekcje. Czas jest przybliżony." : "Wyzwania liczą się osobno. Wynik pokazuje, ile odpowiedzi było poprawnych od razu, bez podpowiedzi."}</p>
    <ol>${summary
      .map(({ unitId, state, entry }) => {
        const extra = entry
          ? [
              entry.day,
              practiceTime(entry.activeMs),
              state === "partial"
                ? entry.planned
                  ? `${entry.total} z ${entry.planned} zadań`
                  : `Odpowiedzi: ${entry.total}`
                : `${entry.independent}/${entry.total} od razu, bez pomocy`,
              ...(parent
                ? [
                    `Z pomocą lub po poprawce ${entry.helped}`,
                    `Do ćwiczenia ${entry.missed}`,
                  ]
                : []),
            ]
              .filter(Boolean)
              .join(" · ")
          : "";
        return `<li data-state="${state}"><span class="index">${pad(number(findUnit(unitId)))}</span>
        <div><strong lang="en">${esc(findUnit(unitId).lesson.title)}</strong>
        <span class="stamp">${labels[state]}${state === "completed" ? " ✓" : ""}</span>
        ${extra ? `<small>${esc(extra)}</small>` : ""}</div></li>`;
      })
      .join("")}</ol>
    </div>`;
}
// Serialize updates for one browser so an older upload cannot overtake a finish.
let endpoint,
  uploads = Promise.resolve();
const linked = () => endpoint && key && parentLink(endpoint, key).reader();
function sendCompletions(force = false) {
  if (!linked()) return;
  const profile = key;
  const link = parentLink(endpoint, profile);
  const snapshot = familySummary(course, name(), logbook(events));
  const panel = el("family-status");
  const say = (text) => {
    if (profile === key && panel?.isConnected) panel.textContent = text;
  };
  say("Sprawdzam wyniki…");
  uploads = uploads.then(async () => {
    try {
      const changed = await link.update(snapshot, force);
      if (!changed) return say("Nie ma nowych wyników do wysłania.");
      say(
        endpoint.preview
          ? "Wyniki zapisane w podglądzie."
          : "Ostatnie wyniki wysłane.",
      );
    } catch (error) {
      say(
        error.status === 404
          ? "Nie widzę tego dziennika. Odśwież za chwilę. Jeśli link wygasł, wyłącz go i utwórz nowy."
          : "Wynik jest na tym urządzeniu. Spróbuję wysłać go przy następnym połączeniu.",
      );
    }
  });
  return uploads;
}
function familyPanel(open = false) {
  const root = el("family-panel");
  if (!root || !endpoint) return;
  const profile = key;
  const link = parentLink(endpoint, profile);
  const paired = link.reader();
  root.innerHTML = `<details class="family" lang="pl" ${open ? "open" : ""}>
    <summary id="family-toggle">${icon("book")} Dziennik dla rodzica</summary>
    ${
      !name()
        ? '<p>Najpierw wybierz gracza albo wpisz pseudonim.</p><button class="secondary" id="pick-player">Wybierz gracza</button>'
        : `<p>${
            endpoint.preview
              ? "<strong>Podgląd na tym komputerze.</strong> Link otworzysz w drugim oknie. Przestanie działać po wyłączeniu serwera."
              : "Otwórz link na swoim telefonie i dodaj go do zakładek. Link działa przez 180 dni."
          }</p>
    <p>Po każdej pełnej lekcji wynik pojawi się tu automatycznie. Każdy, kto ma link, zobaczy pseudonim, datę, czas i ostatni wynik. Zachowaj link dla siebie.</p>
    ${
      paired
        ? `<label for="parent-url">Prywatny link do odczytu</label>
      <input id="parent-url" readonly autocomplete="off">
      ${endpoint.preview ? '<a id="open-parent" class="primary" target="_blank" rel="noopener noreferrer">Otwórz w nowej karcie</a>' : ""}
      <button class="${endpoint.preview ? "link" : "primary"}" id="copy-parent">Kopiuj link</button>
      <div class="actions"><button id="push-parent" class="link">Odśwież wyniki</button>
      <button id="unlink" class="link">Wyłącz link</button></div>`
        : `<form id="pair-form">${endpoint.preview ? "" : '<label for="setup-code">Kod od rodzica</label><input id="setup-code" type="password" maxlength="128" required autocomplete="off">'}
      <button class="primary" id="pair">Utwórz prywatny link</button></form>`
    }
    <div id="family-status" role="status"></div>`
    }
    </details>`;
  on("pick-player", () =>
    players(() => {
      showLog();
      familyPanel(true);
    }),
  );
  if (!name()) return;
  const panel = el("family-status");
  if (!paired) {
    el("pair-form").onsubmit = guard(async (e) => {
      e.preventDefault();
      const button = el("pair");
      if (button.disabled) return;
      button.disabled = true;
      const code = el("setup-code");
      panel.textContent = "Tworzę link…";
      try {
        await link.connect(
          familySummary(course, name(), logbook(events)),
          code?.value.trim(),
        );
        if (profile === key && screen === "log") {
          familyPanel(true);
          el("status").textContent = status();
        }
      } catch (error) {
        panel.textContent =
          error.status === 403
            ? "Sprawdź kod od rodzica."
            : "Nie udało się utworzyć linku. Spróbuj jeszcze raz.";
      } finally {
        if (code) code.value = "";
        button.disabled = false;
      }
    });
    return;
  }
  const address = el("parent-url");
  address.value = location.origin + location.pathname + "#parent=" + paired;
  if (el("open-parent")) el("open-parent").href = address.value;
  on("copy-parent", async () => {
    address.select();
    try {
      await navigator.clipboard.writeText(address.value);
      panel.textContent = "Link skopiowany.";
    } catch {
      panel.textContent = "Skopiuj zaznaczony link.";
    }
  });
  on("push-parent", () => sendCompletions(true));
  on("unlink", async () => {
    if (
      !confirm(
        "Wyłączyć link dla rodzica? Historia na tym urządzeniu zostanie.",
      )
    )
      return;
    panel.textContent = "Wyłączam link…";
    try {
      await uploads;
      await link.disconnect();
      if (profile === key && screen === "log") {
        familyPanel(true);
        el("status").textContent = status();
        el("family-status").textContent =
          "Link wyłączony. Zmiana może potrwać chwilę.";
      }
    } catch {
      panel.textContent =
        "Nie udało się wyłączyć linku. Sprawdź połączenie i spróbuj ponownie.";
    }
  });
}

function parentView(reader) {
  document.title = "Dziennik dla rodzica · English Club";
  document.documentElement.lang = "pl";
  app.innerHTML = `<section class="narrow parent">
    <div class="kicker" lang="en">English Club</div>
    <h1>Dziennik dla rodzica</h1>
    <div class="line"><strong id="viewer-name"></strong>
      <button class="secondary" id="refresh-log">${icon("again")} Odśwież</button></div>
    <p id="viewer-status" role="status"></p><div id="viewer-results"></div>
    </section>`;
  let busy = false;
  async function load() {
    if (busy) return;
    busy = true;
    const hint = el("viewer-status");
    el("refresh-log").disabled = true;
    hint.textContent = "Sprawdzam wyniki…";
    try {
      const data = await readParentLog(endpoint, reader);
      el("viewer-name").textContent = data.alias;
      el("viewer-results").innerHTML = overview(
        data.rows.map((row) => ({ ...row, completed: true })),
        true,
      );
      hint.textContent =
        (endpoint.preview ? "Podgląd na tym komputerze. " : "") +
        "Ostatnie sprawdzenie o " +
        new Date().toLocaleTimeString("pl-PL", {
          hour: "2-digit",
          minute: "2-digit",
        }) +
        ".";
    } catch (error) {
      el("viewer-name").textContent = "";
      el("viewer-results").replaceChildren();
      hint.textContent =
        !endpoint || !validToken(reader) || [403, 404].includes(error.status)
          ? "Ten link nie działa. Jeśli powstał przed chwilą, odśwież stronę za minutę. Sprawdź też, czy masz cały link."
          : "Nie udało się pobrać wyników. Sprawdź połączenie i odśwież stronę.";
    } finally {
      busy = false;
      el("refresh-log").disabled = false;
    }
  }
  el("refresh-log").onclick = load;
  window.addEventListener("focus", load);
  window.addEventListener("online", load);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) load();
  });
  return load();
}

function showLog() {
  const rows = logbook(events);
  display(
    "log",
    `${back}<h1>Logbook</h1><p lang="pl">${esc(name() || "Gracz")} · <span id="status">${status()}</span></p>
  <div id="family-panel"></div>
  ${overview(rows)}
  ${rows.length ? '<h2 class="history" lang="pl">Wszystkie podejścia</h2>' : ""}
  ${rows
    .map(
      (
        r,
        i,
      ) => `<article><div class="line"><small>${esc(r.day)}${r.activeMs === undefined ? "" : " · " + practiceTime(r.activeMs)}</small>
    <span>${r.challenge ? "Challenge · " : ""}${r.completed ? "Done" : "Unfinished"}</span></div>
    <h2>${esc(rowTitle(r))}</h2>${r.total ? counts(r) : '<p lang="pl">Na razie sam wstęp.</p>'}
    <button class="link" id="share-${i}" ${r.total ? "" : "hidden"}>${icon("share")} Share</button><div id="preview-${i}"></div></article>`,
    )
    .join("")}
  <button class="link" id="settings" lang="pl">Ustawienia i kopie</button>`,
  );
  familyPanel();
  sendCompletions();
  rows.forEach((r, i) => bindShare(r, "share-" + i, "preview-" + i));
  on("settings", settings);
}
function settings() {
  const legacy = localStorage.getItem("eng-trainer-v1");
  display(
    "settings",
    `${back}<div lang="pl"><h1>Ustawienia i kopie</h1>
   <p id="status">${status()}</p>
   <button id="backup" class="secondary">Pobierz kopię</button>
   <p>Kopia zawiera klucz do profilu. Zachowaj ją dla siebie. Żeby komuś pokazać wynik, wybierz „Share” w dzienniku.</p>
   <label for="file">Wczytaj kopię z tego profilu</label><input id="file" type="file" accept=".json,application/json">
   <button class="secondary" id="import">Połącz z historią</button>
   <details><summary>Więcej opcji</summary>
   <button class="secondary" id="report">Pobierz szczegółowy raport</button>
   ${legacy ? '<button class="secondary" id="legacy">Pobierz kopię z pierwszej wersji</button>' : ""}
   ${
     inReview()
       ? "<p>W tej wersji testowej synchronizacja jest wyłączona.</p>"
       : `
   <label for="address">Adres synchronizacji</label><input id="address" type="url" value="${esc(syncUrl())}">
   <button class="secondary" id="connect">Zapisz adres</button>
   <label for="private">Prywatny link do profilu. Pozwala odczytać i zmieniać historię.</label>
   <textarea id="private" readonly>${esc(location.origin + location.pathname + "#k=" + key)}</textarea>`
   }
   </details></div>`,
  );
  on("backup", () =>
    download(`english-backup-${localDay()}.json`, {
      schemaVersion: 2,
      courseId: COURSE_ID,
      profileKey: key,
      exportedAt: new Date().toISOString(),
      events: Object.values(events),
    }),
  );
  on("legacy", () =>
    download(`english-legacy-backup-${localDay()}.json`, JSON.parse(legacy)),
  );
  on("report", () =>
    download(`english-review-${localDay()}.json`, weeklyReport(course, events)),
  );
  on("import", async () => {
    const file = el("file").files[0];
    if (
      !file ||
      file.size > 20000000 ||
      !file.name.toLowerCase().endsWith(".json")
    )
      return message("Wybierz plik JSON do 20 MB.");
    let incoming;
    try {
      const data = JSON.parse(await file.text());
      incoming = validateBackup(data);
      if (data.profileKey !== key)
        return message("To kopia innego gracza. Najpierw otwórz jego profil.");
    } catch {
      return message("Nie mogę odczytać tej kopii. Sprawdź plik.");
    }
    await store.add(key, Object.values(incoming), true);
    await refresh();
    sendCompletions();
    message(
      "Historie połączone. Wszystkie wcześniejsze wyniki zostały na miejscu.",
    );
    synchronise();
  });
  on("connect", async () => {
    let url;
    try {
      url = validateSyncUrl(el("address").value);
    } catch {
      return message("Sprawdź adres. Musi zaczynać się od https://.");
    }
    localStorage.setItem(syncSetting(), url);
    settings();
    await synchronise();
  });
}

async function read(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error("Missing file");
  return res.json();
}
async function boot() {
  const manifest = await read("content/pilot.json");
  if (
    !Array.isArray(manifest.unitFiles) ||
    !manifest.unitFiles.every((f) => /^units\/u\d{2}\.json$/.test(f))
  )
    throw new Error("Invalid course path");
  course = validateCourse({
    ...manifest,
    units: await Promise.all(
      manifest.unitFiles.map((f) => read("content/" + f)),
    ),
  });
  config = await read("config.json");
  endpoint = familyEndpoint(config, location);
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has("parent")) return parentView(params.get("parent"));
  store = await openDatabase();
  const supplied = params.get("k");
  if (supplied && !validKey(supplied)) throw new Error("Invalid profile link");
  key = supplied || localStorage.getItem("pilot-profile-key") || newKey();
  localStorage.setItem("pilot-profile-key", key);
  await refresh();
  if (!inReview() && localStorage.getItem(syncSetting()) === null) {
    const initial = initialSyncUrl(
      config,
      events,
      Boolean(supplied),
      localStorage.getItem("pilot-sync-url"),
    );
    if (initial || supplied || Object.keys(events).length)
      localStorage.setItem(syncSetting(), initial);
  }
  if (name()) remember();
  home();
  sendCompletions();
  synchronise();
}
window.addEventListener("online", () => {
  sendCompletions();
  synchronise();
});
window.addEventListener(
  "focus",
  guard(async () => {
    if (!store || !key) return;
    await refresh();
    sendCompletions();
    synchronise();
  }),
);
window.addEventListener("hashchange", () => location.reload());
boot().catch(() => {
  app.innerHTML =
    '<div lang="pl"><h1>Nie mogę otworzyć lekcji</h1><p>Sprawdź połączenie i link do aplikacji. Zostaw dane przeglądarki na miejscu.</p></div>';
});
