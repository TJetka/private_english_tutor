# English Club

A learner-led English course for a Polish-speaking beginner. This branch is a **local review version** with 12 selectable lessons and 96 activities. The [published four-week pilot](https://tjetka.github.io/private_english_tutor/) is separate. This draft has not been approved for publication.

## Try it

Use Node 22 or newer. From this directory run

```sh
node scripts/serve.mjs
```

Open [the local app](http://127.0.0.1:8180/). The server binds to this computer only and serves the app assets. Pass a different port if needed, for example `node scripts/serve.mjs 8181`. A different port has its own browser storage. Stop the server with Ctrl+C.

1. Choose **9–12 → Whose pet?**. Tap a line to hear it. **Po polsku** explains the scene.
2. Select **Start** for the whole lesson or **Challenge** for the last three questions. Enter a nickname on first use. All lessons are available from the start.
3. Try a mistake, **Hint**, then **Save & exit**. Reload and select **Continue**. The round remembers help and earlier answers.
4. Open **Logbook**. **Share** previews a short result for one round. You decide whether to copy it or send it with your device. Use the player icon to switch nicknames.

Read the [design decisions and privacy trade-offs](docs/learner-led.md) and [12 lesson plans](docs/lessons.md). No weekly exports, parent notes or unlock approvals are needed to play.

## Data and checks

This build keeps history in IndexedDB and local resume positions in browser storage. It ignores any saved cloud address while marked for parent review. Use a nickname. Anyone with access to the same browser profile can switch players. Clearing site data removes local progress. A full backup contains the profile key and should stay private.

No build step, runtime package installation or AI service is required. Run the following from the repository root.

```sh
node scripts/course.mjs validate
node --test tests/engine.test.mjs
node --test tests/*.test.mjs
python3 -m pytest -q
```

If pytest is missing, use `uv run --with pytest python -m pytest -q`. The pytest wrappers run the engine, sync and Worker suites with synthetic records. [Browser checks](docs/learner-led.md#review-checks) cover the learner flow.

Edit `content/units/` following [the course rules](content/AGENTS.md). `content/pilot.json` lists the units in display order. Each unit contains a lesson, word bank and exercises. The original 80 pilot items have stable IDs for earlier history. The old week 4 remains a review in the history mapping. It does not occupy a lesson tile.

## Release boundary

The current branch is for review. Pushing it does not publish to GitHub Pages. After parent review of the specific content, check the device, confirm the intended sync settings, update the release metadata and follow the [deployment guide](docs/pilot-deployment.md). Pages publishes the repository root on `main`. Do not merge this review configuration as a live sync update. The Worker and KV namespace need no changes for the local edition.

The [pilot plan](docs/learning-plan.md), [weekly workflow](docs/weekly-review.md), [implementation notes](docs/implementation.md) and [longer roadmap](docs/roadmap.md) describe the September pilot. They remain historical references for its data, publication and recovery. The guide above describes this branch.
