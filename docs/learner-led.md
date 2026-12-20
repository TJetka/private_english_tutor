# A lesson the learner can start alone

**Local proposal and working draft · 20 December 2026**
The child chooses a topic, tries it and can move on. The parent can read one line about the result whenever useful. The app does not require the parent to schedule practice.

## Why change the pilot?

The feedback was that the learner kept seeing easy material. I reproduced one cause on the released code at `8950280`. On an empty synthetic profile with the default settings, choosing week 3 produced 16 screens. Twelve were introductions, recognition and recall for *hello*, *hi*, *name* and *fine*. Only four covered the chosen unit. With 13 prior words due, the scheduler also stopped adding new vocabulary.

That shows what the scheduler could do. It tells us nothing about this child's English level. Start with **9 · Whose pet?** if basic introductions seem too easy. The learner can go in either direction at any time.

## English first, with Polish when it helps

Keep a small set of real commands in the same places. A learner sees **Listen**, **Check**, **Try again** and **Next** as part of doing something. The first exercise of each type explains the action in Polish. **Po polsku** brings the explanation back without affecting the score. **Hint** gives task-specific help and marks the answer as assisted. **Show me** reveals a worked answer. Speech uses the device's English voice. **Read instead** makes a listening question readable.

Short, illustrated instructions fit the [Council of Europe's A1 descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search). Repeated classroom phrases and demonstrating the action follow [British Council guidance on speaking with children](https://www.teachingenglish.org.uk/professional-development/teachers/knowing-subject/kids-and-speaking). The exact amount of help here is a design choice to try with this learner.

| Situation | What the learner sees | What the Polish helps with |
| --- | --- | --- |
| First sentence puzzle | **Make a sentence** | „Klikaj słowa po kolei, żeby ułożyć zdanie.” |
| Asking about a pet | **Does she ___ a cat?** | „Jeśli w pytaniu jest już «Does», wybierz «have».” |
| Getting an answer wrong | **Try again** | A short explanation of this mistake, followed by a real second attempt |
| Taking a break | **Save & exit** | „Pozwala wrócić później.” |
| Finishing the round | **Say it out loud** | A concrete situation and an optional example, with no automated speaking grade |

## Pacing

Every tile shows a sample of the language. There is no placement test, prerequisite lock or automatic advancement. The learner can play the dialogue, check a small glossary and start.

- **Start** gives eight questions from the selected lesson. The first two always belong to it. Up to two earlier questions can follow. An unseen prerequisite from the preceding lesson may be sampled even when jumping ahead. The other slot requires earlier work due for review. Mistakes and assisted answers get priority. A freshly answered item does not return as filler.
- **Challenge** goes straight to the last three tasks, usually reading for meaning, building a sentence and writing a word. It skips the separate recap. This is a shortcut through the same lesson. Replaying a lesson repeats its eight core questions.
- **Continue** restores the same sequence on this browser. The stored attempts determine whether to retry a mistake or advance past an answered question. **End this round** leaves earlier attempts in the log.
- The final spoken task changes the situation. The learner chooses **Next lesson** or returns to the list. There is no claim of CEFR certification or mastery.

## A private logbook and an optional message

**Keep the log private.** Anyone can open a public learning page. A public list of a child's name, practice dates and results would make their activity visible to strangers. It would also require managing unsolicited posts.

The local version groups the existing events into one row per round under a nickname. Each item contributes to exactly one category. The first counts correct first responses without a task hint, the second counts correct answers with help or after a correction, and the third counts unresolved questions. The first category includes multiple choice and spelling prompts with initial letters. It cannot establish independent speaking. Old pilot rows preserve their original attempt counts.

The learner can tap **Share**, check the text, then copy it or choose a recipient in the system share sheet. A synthetic example follows.

> Fox · 2026-12-20 · Lesson 9 · Whose pet? · Lekcja · Ukończono · Za pierwszym razem bez pomocy 6/9 · Z pomocą lub po poprawce 2 · Do ćwiczenia 1

There is no public results endpoint, inbox or automatic message. Spam prevention in this version comes from having no public place to submit a result. The preview excludes the private link, learner key, typed responses and notes. Sending is a separate user action. The [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API) requires browser support and a secure context. Copying text remains available. The recipient sees the nickname, so choose an alias. Shared browser profiles are for trusted family use and have no PIN.

### If automatic remote viewing becomes important

A one-time private bookmark for a trusted parent could show the same log from the existing synced events. The pilot profile link can **read and write**. Keep it private. Giving someone that link with the buttons hidden would still grant write access. The current Worker accepts writes under new valid-looking profile keys and has no rate limiting. This local review leaves that deployed service untouched.

For a separate read-only viewer, keep the same Worker. Issue an independent revocable random parent credential with permission to fetch summaries only. Restrict writes to enrolled profiles, validate and cap event batches, deduplicate retries, and rate-limit writes per profile and abusive sources before storage. [Cloudflare's rate limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) slows bursts but cannot guarantee a strict quota. Keep credentials out of the public app bundle and messages. That extra work can wait until someone actually needs a second device.

## Review checks

- Confirm **lesson 9** on a fresh profile starts with pets, including when accessed directly. Open **Challenge** on another lesson and check it has three questions.
- Miss a question, reload and continue. Correct it on the retry. Check the log shows one assisted item. Use **Po polsku** on another question without opening **Hint** and confirm an otherwise correct answer stays independent.
- Switch nicknames, then switch back. Inspect **Share** for only the selected round. No message needs to be sent.
- On the actual Android phone, check the English voice and volume. The browser walkthrough used an emulated 320 px phone without speech and an 820 px tablet with a test speech adapter. It exercised mistakes, resuming, sharing previews, two profiles and a challenge on both. All 12 full lessons were completed in the tablet walkthrough. These checks do not test physical audio or measure a child's learning.

One useful check after a day away is to point to a different toy and ask the learner to ask whether Mia has it. Saying *Does Mia have a car?* without choices would be useful evidence for that one pattern. If *Does Mia has…?* comes back, replay just the two model lines in lesson 9 together.
