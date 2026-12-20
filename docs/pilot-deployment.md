# English Club deployment and operations

## 20 December 2026 · English Club 2.1.0

The parent approved the reviewed lessons at `14b68c9`. Release commit `76254b7` on `main` published course `2026.12-lessons.2` at [English Club](https://tjetka.github.io/private_english_tutor/). All 22 public runtime assets matched their release SHA-256 hashes and expected MIME types. Automated browser checks completed all 12 lessons at tablet width. At both 320 and 820 px they exercised a mistake, a hint, a reload, a short challenge, switching players and sharing previews using isolated synthetic profiles. Physical device audio and actual learning time remain unverified.

New profiles start locally. A previously synced pilot learner or a full pilot link retains the previous sync choice, including an explicit opt-out. [Parent bookmarks](parent-log.md) are enabled as of Pages commit `6bb4a14`. All 22 public runtime files were rechecked after activation.

### Parent log deployment

The private Wrangler profile authenticated through Opera. Before deploying, the active Worker source at `15221ddf-b433-4f0a-9882-52bd59c10f98` matched the September bundle byte for byte. Its source and configuration were exported under ignored `local/release-dec/before-15221ddf/`. Keep that version as the pre-update rollback point.

The updated `eng-sync` Worker uses the same `PROGRESS` namespace, workers.dev address and compatibility date. All 15 Worker tests passed against the bundled script with SHA-256 `c037145750a6820201f0c8a78812092d4a14aef2b5cd4d8396bd746efbf547eb`. The code deployment created version `0d2892b2-d46f-41fc-b61d-71b592ec7d5d`. Setting the enrollment secret activated version `9d87d2b6-6bd6-440b-b924-bc325bbed672` for all traffic. Keep private codes, bookmarks and learner data outside Git.

Live checks with new synthetic profiles rejected anonymous reads, an incorrect setup code and changes from a reader. Two independent browser sessions paired on the public site. A three-question challenge and an interrupted full lesson left the parent count at zero. Completing the lesson offline and reconnecting yielded one completion with 14 of 15 first-try answers and one assisted answer. After revocation the parent could no longer read it, and the learner retained the result.

Synthetic checks also verified legacy progress, the text report and a rotating backup after the second revision. Two simulated pilot clients converged and a backup validated. The earlier legacy result was unchanged and a separate profile was empty. These checks used new test identifiers only.

## 28 September 2026 · Historical pilot release

The parent approved the pilot and publication on **28 September 2026**, then manually deployed the prepared Worker through the private Opera dashboard. The deployed v2 API and live client acceptance checks passed. The frontend release is app `2.0.0-pilot.1`, course `2026.09-pilot.1`, published from `main` at [English Trainer](https://tjetka.github.io/private_english_tutor/). No further content approval is needed for this reviewed release.

GitHub Pages settings were verified as **Deploy from a branch → main → /(root)**. SSH repository access works. Use the private Cloudflare account through Opera; the normal Chrome profile is the user's work account. The separate Wrangler sign-in attempt timed out waiting for its authorization callback; command-line authentication was unverified during the September release. Manual dashboard deployment succeeded without it. No publishing settings or workflows were changed.

Verified in the private Cloudflare dashboard:

| Setting | Existing value |
| --- | --- |
| Worker | `eng-sync` |
| Public address | `https://eng-sync.t-jetka.workers.dev` |
| KV binding | `PROGRESS` |
| KV namespace | `eng_tutor_progress` |
| KV namespace ID | `5785a6ebe60e4bef883e51d0708484a2` |
| Active version before the pilot update | `ec55b282` (dashboard's abbreviated ID) |

The namespace ID is configuration, not a credential. Before the update, the parent saved the deployed `worker.js` as ignored `local/cloudflare-before-pilot.js`. It exactly matched `scripts/worker.js` (SHA-256 `c49192abed21e7da36579f3e1d508f12acc62da7f1765f13e59d8b9afd4ce255`), so there were no dashboard-only changes to preserve. Keep the prior version above as the rollback target. The new Cloudflare version ID has not been captured; the manually supplied bundle has SHA-256 `e233b0e8d3ca413d53345e97888cd56df0aed695ce042100b17fd3c114b978be`.

## Verified release checks

The frontend release commit is `b8ee221b4b0f4ff9c16050e7fc0851186af7eecd`. After pushing it normally to `main`, all nine required public assets (HTML, configuration, three ES modules, course manifest and three unit files) matched their local SHA-256 hashes. Module and JSON MIME types were correct. The live config enables `https://eng-sync.t-jetka.workers.dev`; the course version is `2026.09-pilot.1`. The detailed verification record is saved locally at ignored `local/published-verification.json`.

On 28 September, `GET /health` returned `schemaVersion: 2` and `storageConfigured: true`. Real HTTPS requests with fresh synthetic profiles verified:

- Writes and complete acknowledgements; CORS preflight supports the frontend's POST requests.
- Two independent client histories converge; retries do not duplicate events or XP.
- A simulated offline failure preserves the queue through a serialized client restart and later upload.
- Conflicting IDs and malformed events are rejected; another profile's history remains empty.
- A JSON backup validates and merges into a fresh client, then synchronizes without duplicate progress.
- Legacy progress, report and five-slot backup-list routes still work; pilot writes leave synthetic legacy data unchanged.

The live test used the production sync client with in-memory client stores. It was not a physical Android/browser restore test. No existing learner data was read, reset or overwritten. Test artifacts and synthetic profile keys stay in ignored `local/`. The full local suite also passed: 38 Node regressions through three pytest wrappers, plus all ten Worker tests against the standalone deployment bundle.

**First-session checks still required:** English audio on the actual Android phone; reload and reconnect on that phone; export/import of a synthetic backup in a second browser; and whether the first lesson is comfortable for the child. The earlier desktop test covered a complete round, IndexedDB reload persistence, parent controls and report/backup downloads. Browser file import was blocked by the test browser extension's file-access setting, which was not changed.

## What has changed operationally

Frontend hosting stays on GitHub Pages. The frontend now needs `index.html`, `src/`, `content/` and `config.json`; copying only the HTML is no longer enough. There is still no build step, runtime dependency installation or AI API.

The browser uses IndexedDB for growing practice history. The old v1 localStorage record is retained and can be exported. The pilot begins a new book-aligned course; old aggregate scores do not become fabricated answer history. Keep the old full learner link and an external v1 backup before any transition.

The parent supplied the current Worker source in `scripts/worker.js`; it is preserved unchanged. The entry point `worker/index.mjs` extends it with the pilot API. **Keep the existing `eng-sync` Worker and `PROGRESS` KV namespace.** Legacy `/p/...` and `/b/...` routes delegate to the original module. Pilot events use new `v2:` keys; legacy `d:` progress shards and `b:` backups are retained. No second Worker, database or SQL service is required.

The original service keeps five rotating backup slots with a 120-day expiry. Those are legacy snapshot backups, not a backup system for the new event history. Continue downloading external pilot JSON backups.

## Local parent review

```sh
node scripts/course.mjs validate
python3 -m pytest -q
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/`, create a synthetic learner and inspect **Panel rodzica**. The panel lets you select any pilot week and inspect its brief and material. Repeated testing uses the local site's storage, separately from the live site.

Review the three book mappings, four weekly plans, pacing controls and [weekly adaptation workflow](weekly-review.md). The exact name is entered in the app. The initial English level and Android voice are checked in the first joint session, not assumed by the code.

## Future Worker updates

Use the existing private Cloudflare account through **Opera**, or Chrome **Guest** if necessary. Keep command-line credentials separate with the named profile `private-english-tutor`; always pass it explicitly. Wrangler's named-profile commands are experimental, so these instructions pin the tested version **4.142.0**. Wrangler is a deployment tool, not an app runtime dependency. The example must be copied to a file ending in `.toml` before Wrangler reads it.

```sh
cd worker
npx wrangler@4.142.0 auth create private-english-tutor --browser=false --scopes account:read user:read workers_scripts:write workers_kv:write
cp -n wrangler.toml.example wrangler.toml
```

Open the printed authorization URL in Opera, confirm the private account, and authorize Wrangler. `--browser=false` prevents the operating system from opening the work Chrome profile. Subsequent commands reuse this profile; do not recreate it for routine deployment.

In Cloudflare **Workers & Pages → eng-sync → Settings → Bindings**, identify the namespace already bound as **PROGRESS**. Put that existing namespace ID into the local `wrangler.toml`. Keep the Worker name `eng-sync` and binding name `PROGRESS`. Do not create an empty replacement namespace. The namespace ID is an identifier; API credentials do not belong in this file or repository.

Before a future deployment, export the dashboard's current source and record its version/bindings for rollback. Compare it with the previous release bundle, not the now-legacy `scripts/worker.js`. Recover any dashboard-only changes before replacing it. The first deployment's legacy comparison is recorded above.

Check packaging, then deploy the additive update:

```sh
npx wrangler@4.142.0 deploy --dry-run --config wrangler.toml --profile private-english-tutor
npx wrangler@4.142.0 deploy --config wrangler.toml --profile private-english-tutor --keep-vars
```

Wrangler bundles the original Worker module and shared validator. Confirm the Worker URL remains `https://eng-sync.t-jetka.workers.dev`. Check `GET /health` returns `schemaVersion: 2` and `storageConfigured: true`. This checks configuration, not data persistence.

### Dashboard fallback if CLI sign-in fails

An already authenticated private Opera session can publish through **eng-sync → Edit code** without granting Wrangler access. First export the current `worker.js`, compare it with the previous release bundle, and record the prior version. Build a single bundled module locally:

```sh
npx wrangler@4.142.0 deploy --dry-run --minify --outdir ../local/worker-bundle --config wrangler.toml --profile private-english-tutor
```

The dry run does not publish or need an authenticated profile. Replace the editor's `worker.js` with the generated `local/worker-bundle/index.js`, review the draft, then deploy it to the existing Worker. Do not paste only `worker/index.mjs`: its imports need bundling. Keep the existing binding and namespace. The same health, persistence and legacy-route acceptance checks below apply.

For the 28 September release, the parent deployed the readable standalone bundle saved as ignored `local/cloudflare-manual/worker.js`. All ten Worker regression tests passed against that exact bundle, including legacy routes and preservation of legacy records. No dependency installation, additional file upload or binding change was needed in the dashboard.

If the browser switches to an unrelated personal page, return to the project tab before continuing. Do not inspect other private tabs to recover deployment state.

`config.json` now sets `syncUrl` to `https://eng-sync.t-jetka.workers.dev`, so new devices need no manual server entry. Existing browser overrides still take precedence; a deliberately empty override disables sync on that browser. If a previously tested browser remains local-only, enter the Worker address in **Panel rodzica** and choose **Zapisz adres i synchronizuj**.

If account access or deployment is unavailable, a one-device pilot can run with `syncUrl` blank and external JSON backups. Make that limitation explicit; don't present local saves as cloud saves.

## Acceptance before the child relies on cloud history

Use a new synthetic profile. Do not use the real learner key as test data. The test profile's v2 event keys remain separate from all existing legacy records.

1. Complete a round and reload: the score, completed session and date remain.
2. Disable the network after loading, answer and quit; restore it and verify the records on a fresh browser using the complete pilot learner link.
3. Repeat with a reload before reconnect: pending events still upload.
4. Practise on two devices; allow for KV propagation, then verify that both histories converge with no lost or duplicated attempts.
5. Export a backup, join that same profile in a separate browser and import the backup. Import merges event IDs rather than clearing state.
6. Check that a different profile key has no other learner's progress, and that a failed/malformed acknowledgement leaves the local records queued.
7. On Android, test manual audio playback, a listening task and the silent-audio fallback. Test the actual browser and home-screen shortcut separately.
8. Confirm legacy GET progress, report and backup-list routes still work using synthetic legacy data; verify v2 writes leave those records unchanged. Do not exercise a destructive legacy restore against real progress.
9. Complete the first parent-led lesson and check duration, clarity and motivation.

The code has deterministic engine/client/Worker tests; they don't substitute for these live/browser checks. KV may take 60 seconds or more to make writes visible elsewhere. [Cloudflare consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/).

## Publish and recover

After content review and the applicable acceptance checks, merge the reviewed branch normally into the actual Pages publishing branch and push. No CI/CD changes or force-push are required. Check the live HTML and modules; stale cached content can require a reload. Record the deployed commit and course version.

The complete learner link identifies the new pilot profile. Save it outside the phone together with periodic JSON backups. The parent report intentionally omits the access key; use it for ordinary agent reviews.

Rollback the frontend using a new commit if necessary; legacy routes remain available in the updated Worker, and the v1 localStorage record was not deleted. If the Worker itself needs rollback, use the recorded prior Cloudflare deployment; that makes the v2 API temporarily unavailable but does not remove `v2:` KV keys. Pilot IndexedDB records remain separate and must be exported before clearing browser data. Rolling back application code does not roll back learning history.

For ongoing content-only changes, update the JSON version/provenance, validate, review and publish the small diff. A Worker deployment is unnecessary unless the storage/API code changes.
