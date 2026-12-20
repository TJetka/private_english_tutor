# A private bookmark for a parent

## Try it on this Mac

1. Run `node scripts/serve.mjs` and open [English Club](http://127.0.0.1:8180/).
2. Open **Logbook → Dziennik dla rodzica**. Pick a player or enter a nickname. Choose **Utwórz prywatny link → Otwórz w nowej karcie**.
3. In the first tab, complete a lesson. After the spoken prompt, match all pairs and choose **Finish lesson**. Switch back to the parent tab or tap **Odśwież**. The latest result appears at the top. A three-question challenge leaves the count unchanged.
4. Choose **Wyłącz link** on the learner’s device to revoke the bookmark. The learner keeps the history.

The local preview works on this computer only. The server keeps preview summaries in memory. Restarting it invalidates every preview link. If an old link is still displayed, turn it off and create another. Local progress stays in the learner’s browser. A static copy served elsewhere has no preview service.

## Check completed lessons on your phone

Set this up together on the learner’s usual browser. Under **Logbook → Dziennik dla rodzica**, enter the family setup code once and choose **Utwórz prywatny link**. Use **Kopiuj link** and transfer the link privately to the parent’s phone. Bookmark the full address, including the part after `#`. Open the bookmark whenever you want to check. You can also use **Share** on a single result without linking devices.

Linking shares the latest completed result for each lesson, including earlier finishes on this profile. A new finish updates the same bookmark. The nickname appears at the top. Each completed lesson shows its date, approximate practice time when available, and counts for correct first tries, assisted or corrected answers and items to practise. A later interrupted attempt leaves the previous full result visible. An empty row means the parent page has no completed result for that lesson. The learner may have started it or may still be offline.

The learner’s device retries a failed update when the browser reconnects, returns to the app or reopens it. **Odśwież wyniki** on the learner’s device forces another upload. **Odśwież** on the parent’s phone checks what has arrived. [Cloudflare KV can take a minute or more](https://developers.cloudflare.com/kv/concepts/how-kv-works/) to show updates or revocations in another location.

This is a practice record for a trusted family. It cannot verify who answered or whether the child spoke aloud. Anyone with the bookmark can see the summary, so use a nickname and keep the link private. The link expires after 180 days. If it leaks, turn it off and create a fresh one. Revoke before clearing the learner’s site data because only the enrolled browser holds the write credential. A lesson backup does not restore that credential.

## Release checklist for the maintainer

The parent approved the 12 lessons on 20 December 2026. The existing Worker handles automatic cross-device viewing. Use the existing [deployment procedure](pilot-deployment.md#future-worker-updates) and private account for the following release steps.

1. Keep the existing `eng-sync` Worker, its `PROGRESS` binding and legacy routes. Bundle the updated `worker/index.mjs` and its imports. Set `PARENT_SETUP_CODE` as a [Worker secret](https://developers.cloudflare.com/workers/configuration/secrets/) using a password-manager-generated value of 24–128 printable ASCII characters without spaces. Keep it out of the app, Git, URLs, logs and reports. Missing or invalid configuration prevents enrollment. The code can be rotated after pairing without affecting existing links.
2. After verifying the new route, set `releaseStatus` to `approved` and `familyLogUrl` to `https://eng-sync.t-jetka.workers.dev` in the release configuration. The parent feature uses the existing Pages origin and its own endpoint. It works with `syncUrl` empty. The older pilot event sync is separate and can use a previously saved address. Check that setting before a live migration.
3. Verify with a synthetic player in two browsers before adding real results. Check a wrong setup code, one complete lesson, a short challenge, an interrupted lesson, a failed upload followed by reconnect, and revocation. Check the original pilot and legacy routes as described in the deployment guide. Never use a learner link for this test.

## Data boundary

Only the new `/v2/family` route handles these bookmarks. Enrollment requires the family code. Updates and revocation require a separate random writer credential. A second random credential grants read access to one summary. The browser sends credentials in request headers, omits cookies and refuses redirects. The parent URL contains only the read credential in the fragment. The viewer opens without loading a learner profile.

The Worker stores an access record and a bounded summary under separate `family:` keys derived from the reader. Each key gets a 180-day expiry when written. Updating a summary leaves the access expiry unchanged. Removing access prevents a delayed update from re-enabling a link. The server accepts at most 4 KiB and one row per known lesson. Unknown fields, invalid dates, impossible counts and short challenges are rejected. Raw answers, audio, notes and the learner’s profile key are excluded.

The family route has no anonymous posting or public list. This prevents unsolicited results. It does not impose a traffic quota or change the older pilot API. Treat the learner’s browser as trusted. If the setup code is disclosed, rotate it. If the reader link is disclosed, revoke that link separately.
