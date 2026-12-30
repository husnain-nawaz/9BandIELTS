# 9BandIELTS student practice reference

Use this note when resuming student-side practice work in this repository. It records what we verified in the signed-in Alfa IELTS app and how that workflow maps to 9BandIELTS. The visual direction is 9BandIELTS's own light-red theme, typography, layout and components.

## What was verified

We opened a sample in all 14 modules across Academic and General Training. We submitted one Listening attempt and one original Writing response, then reopened the lists and confirmed that both entries showed as practised. The Speaking review included an existing score report. The Reading review covered exercises and their Submit controls in both tracks.

The student selects a track and module, then browses a paginated question list. The list shows a stable question reference, title, source, bookmark and practice status. Search covers title, content and question number. Filters include practice status, bookmark and source, with book, question type or category where applicable. We observed 10 entries per page and a distinct URL when selecting a question. One list entry can contain several numbered items.

| Module | Student exercise |
| --- | --- |
| Listening Parts 1–4 | Audio, timing, numbered item groups, inline gaps, single or multiple choices, matching, answer review and an optional transcript. A review item can link to the relevant audio position when that timing is available. |
| Reading Academic and General | Passage and questions in side-by-side panes on desktop, with a readable mobile layout. Items include matching headings, dropdowns, statements and short answers. |
| Writing Task 1 Academic and General, Task 2 | Academic Task 1 can have a chart or diagram. General Task 1 is a letter. Task 2 is an essay. Show the prompt alongside the response editor, with timing and word count. Alfa opens a separate AI scoring step after submitting the response. |
| Speaking Parts 1–3 | Part 1 uses short interview prompts, Part 2 uses a cue card with one minute of preparation and up to two minutes of speaking, and Part 3 uses follow-up prompts on the Part 2 topic. The reference includes prompt media, recording, transcripts and a score report. |
| Vocabulary Builder and Grammar | Vocabulary is grouped into searchable band or topic packs with mastered-word counts. Grammar opens numbered rules and reference material. |

## Completion and data ownership

- Keep question browsing, active exercise state and saved attempts separate. Opening Answer or Script in Alfa left personal history empty. Submitting Listening created a score and a persistent practice marker.
- Save a submitted attempt with its question ID and revision, learner ID, response, duration and status. Key-based marking can return a result immediately. For Writing and Speaking, distinguish a submitted response from feedback that is pending, ready or failed. Keep bookmarks independent of attempts.
- Published question content, filter metadata, prompts, numbered items and answer keys belong in the existing 9BandIELTS `_QB` database. Question audio, video and images belong in the Hostinger `IELTS-QUESTION_BANK` folder. Learner attempts, scores, preferences and bookmarks belong in `_all`. All services use 9BandIELTS's own resources.
- Use independently authored or appropriately licensed material. This reference describes the behavior and content structure observed in the student interface.

## Current project and next implementation

ApexPanel already supports track and module selection, question examples, media attachments, drafts, publishing and archiving. Student practice currently renders the published sets for a module and checks objective answers in the browser. Writing has a text response and word count. Speaking has notes and optional prompt media.

Build the searchable, paginated question browser and a dedicated route for the selected exercise. Add the skill-specific practice controls, then connect attempts, results and progress filters to persistent storage. Verify completion by confirming the saved attempt and practice state after reopening the question.

- [Alfa IELTS practice dashboard](https://app.alfaielts.com/dashboard)
- [Alfa IELTS practice app overview](https://alfaielts.com/ielts-practice-app)
