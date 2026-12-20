# English Club

[English Club](https://tjetka.github.io/private_english_tutor/) is a learner-led English course for a Polish-speaking beginner. The parent approved release 2.1.0 on 20 December 2026. All 12 lessons and 168 activities are included. Open **Logbook** to check completed lessons or **Share** to preview a result. Use [Dziennik dla rodzica](docs/parent-log.md#check-completed-lessons-on-your-phone) to set up a private, read-only bookmark on a second device.

This branch previews a new opening recap and a final matching exercise. These teaching changes are awaiting parent review. Use the local link below to try them. The public release and live records are unchanged.

## Run it locally

Use Node 22 or newer. From this directory run

```sh
node scripts/serve.mjs
```

Open [the local app](http://127.0.0.1:8180/). The server binds to this computer only. It also runs an in-memory preview of the parent log. Pass a different port if needed, for example `node scripts/serve.mjs 8181`. A different port has its own browser storage. Stop the server with Ctrl+C.

1. Choose **5–8 → Family photo → Start lesson**. Enter a nickname on first use. Lesson 6 opens with one random word from each of lessons 1–5. Pick the Polish meaning. Try **Hint** or make a mistake to see the word used in a sentence. Lesson 1 goes straight to its word cards.
2. Listen to the examples, try the dialogue and compare the highlighted grammar patterns. Each section has two questions, followed by eight mixed questions. **Quick challenge** still uses only the last three.
3. After the spoken prompt, open **Word match**. Drag an English word onto its Polish translation or select the two buttons in either order. The keyboard works with Tab and Enter or Space. Try **Save & exit** halfway through, reload and select **Continue**. Match every pair to enable **Finish lesson**. The logbook score covers the 14 core questions. Both vocabulary activities are ungraded.
4. Open **Logbook → Dziennik dla rodzica → Utwórz prywatny link → Otwórz w nowej karcie**. The [parent bookmark](docs/parent-log.md) shows full lessons, dates, time and results. The local link works on this computer until you stop the server. **Share** still lets you send one result manually.

Read the [design decisions and privacy trade-offs](docs/learner-led.md) and [12 lesson plans](docs/lessons.md). No weekly exports, parent notes or unlock approvals are needed to play.

## Data and checks

The app stores history in IndexedDB and resume positions in browser storage. New profiles start locally. Existing pilot profiles and full learner links retain their prior sync settings. The loopback preview cannot use live sync. Use a nickname. Anyone with access to the same browser profile can switch players. Clearing site data removes local progress. A full backup contains the profile key and should stay private.

No build step, runtime package installation or AI service is required. Run the following from the repository root.

```sh
node scripts/course.mjs validate
node --test tests/engine.test.mjs
node --test tests/*.test.mjs
python3 -m pytest -q
```

If pytest is missing, use `uv run --with pytest python -m pytest -q`. The pytest wrappers run the engine, sync and Worker suites with synthetic records. [Browser checks](docs/learner-led.md#review-checks) cover the learner flow.

Edit `content/units/` following [the course rules](content/AGENTS.md). `content/pilot.json` lists the units in display order. Each unit contains a lesson, word bank and exercises. The original 80 pilot items have stable IDs for earlier history. The old week 4 remains a review in the history mapping. It does not occupy a lesson tile.

## Publishing

GitHub Pages publishes the repository root on `main`. Test the change on a feature branch, obtain parent review of teaching changes, update the release metadata and merge the reviewed branch into `main`. Push normally. Check that the [public app](https://tjetka.github.io/private_english_tutor/) and its course files match the release.

The [optional parent bookmark](docs/parent-log.md) uses the existing [Cloudflare deployment](docs/pilot-deployment.md#future-worker-updates) and a private setup code. Leave `familyLogUrl` empty until the Worker is ready. This keeps the local logbook and **Share** available without exposing an inactive pairing form.

The [pilot plan](docs/learning-plan.md), [weekly workflow](docs/weekly-review.md), [implementation notes](docs/implementation.md) and [longer roadmap](docs/roadmap.md) describe the September pilot. They remain historical references for its data, publication and recovery. The guide above describes this branch.
