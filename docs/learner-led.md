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

The previous eight-question lesson reportedly took four to five minutes. The draft aims for about ten minutes. The estimate allows two minutes to hear words and use them in examples, two for the dialogue and grammar examples, five for questions and corrections, and one for the final spoken task. There is no countdown or minimum wait. The learner can skip familiar word cards.

- **Start lesson** opens the selected topic. Each of **Words**, **Useful phrases** and **Grammar** introduces a pattern, then asks two questions about it. In lesson 9 the learner hears *Mia has a cat*, sees where *has* changes in *Does Mia have a cat?*, then asks about Jo’s dog.
- **Quick review** adds at most two earlier questions after the six guided tasks. One can sample a prerequisite from the preceding lesson when jumping ahead. The other requires earlier work due for review. Mistakes and assisted answers get priority. Eight mixed tasks follow, for 14–16 scored items in all.
- **Quick challenge** goes straight to the last three tasks. The log shows it separately. The learner chooses when to try the full lesson or move on.
- **Continue** restores the round in this browser, down to the word card, hint or retry. **End this round** leaves earlier attempts in the log.
- **Say it out loud** changes the situation. **Finish lesson** records completion. Speech is ungraded and never recorded. The result estimates practice time using visible activity, counting at most 90 seconds between interactions. A lesson completed before this change has no estimate.

Try two full lessons at the learner’s chosen stage and check the recorded times. If he consistently finishes early, watch which examples he skips and whether he can answer the final prompt without opening **Example**. That is more useful for choosing the next task than a speed target alone.

## A private logbook and an optional message

**Keep the log private.** Anyone can open a public learning page. A public list of a child's name, practice dates and results would make their activity visible to strangers. It would also require managing unsolicited posts.

The local version groups the existing events into one row per round under a nickname. Each item contributes to exactly one category. The first counts correct first responses without a task hint, the second counts correct answers with help or after a correction, and the third counts unresolved questions. The first category includes multiple choice and spelling prompts with initial letters. It cannot establish independent speaking. Old pilot rows preserve their original attempt counts.

The learner can tap **Share**, check the text, then copy it or choose a recipient in the system share sheet. A synthetic example follows.

> Fox · 2026-12-20 · Lesson 9 · Whose pet? · Lekcja · Ukończono · 9 min 34 s · Za pierwszym razem bez pomocy 12/15 · Z pomocą lub po poprawce 2 · Do ćwiczenia 1

The message excludes the private link, learner key, typed responses and notes. Sending is a separate user action. The [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API) requires browser support and a secure context. Copying text remains available.

### Check the log from another device

The optional [parent bookmark](parent-log.md) shows only the latest full result per lesson, newest first. It has separate read and write credentials. The review server simulates both devices locally. Live use requires enabling the updated Worker and pairing once. Keep the bookmark private. The older pilot profile link grants full write access and should stay on the learner’s device.

## Review checks

- Confirm **lesson 9** on a fresh profile starts with pets, including when accessed directly. Open **Challenge** on another lesson and check it has three questions.
- Miss a question, reload and continue. Correct it on the retry. Check the log shows one assisted item. Use **Po polsku** on another question without opening **Hint** and confirm an otherwise correct answer stays independent.
- Switch nicknames, then switch back. Inspect **Share** for only the selected round. No message needs to be sent.
- In two isolated browser profiles, create a bookmark, finish offline, reconnect and check the update. Verify that a challenge does not change the count and that revocation preserves all local history.
- On the actual Android phone, check the English voice and volume. The browser walkthrough used an emulated 320 px phone without speech and an 820 px tablet with a test speech adapter. It exercised mistakes, resuming, sharing previews, two profiles and a challenge on both. All 12 full lessons were completed in the tablet walkthrough. These checks do not test physical audio or measure a child's learning.

One useful check after a day away is to point to a different toy and ask the learner to ask whether Mia has it. Saying *Does Mia have a car?* without choices would be useful evidence for that one pattern. If *Does Mia has…?* comes back, replay just the two model lines in lesson 9 together.
