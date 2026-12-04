# ML-H4 five-session phone test kit

Tests hypothesis ML-H4 in `prd-tad-adr-mvp-gtm-msme-launch.md` (rev 0.6.0): quicker phone browsing helps a visitor reach a listing. Related criteria: ML-V12 (phone sheet) and ML-F12 (map-first phone layout, gated by this test). Budget: 3 active hours, $0, no paid tools.

## Rules from the PRD

| Item | Rule |
|---|---|
| ML-H4 pass | At least 4 of 5 visitors reach a listing within 30 seconds at 360 px. |
| ML-F12 gate | The phone sheet is on for public visitors only at 3 of 5 or more. Below 3, keep the current layout and do not wire the sheet (restore the previous Design System pin in `owners.json`). |
| 3 of 5 | Sheet may stay on. ML-H4 is not passed. Record it as "gate met, hypothesis not passed". |

## Setup

- Demo: `https://demo.msme-launch.pages.dev` (six fictional businesses; fixtures only, no real founders).
- Format: moderated, in person or by voice call with the participant's own phone. Any phone whose browser width is about 360 px. Record the real device and browser.
- Reset before each session: clear the site's data in the phone browser (so no earlier shortlist remains), open a blank tab, then place the phone ready with the demo address typed but not loaded.
- Roles: one moderator, who reads the script and keeps time. A second observer is optional.
- Tools: a phone or wrist stopwatch and a printed copy of the results table. Nothing else.

## Participants (five, one session each)

Include a person only if all are true:

- Adult who browses local small businesses (cafes, shops, services) on a phone at least monthly.
- Has not seen, used or been shown the demo, and does not know the team.
- Has no stake in the product (not a founder in the pilot, not a relative of the team).

Aim for a mix of ages and for both Android and iPhone. Do not repeat a participant. Replace anyone who has prior exposure, and note the replacement.

## Script (read aloud, do not paraphrase)

Opening:
"Thank you. We are testing a web page, not you. There are no wrong answers. You can stop at any time. I will time how long it takes, and I will take notes on a paper form. I will not record your face or voice and I will not ask for your name. Is it all right to start?" (Wait for a yes. Record "consent: yes" on the form. If no, end politely and replace.)

Task:
"Please load the page that is typed in your browser. Imagine you are looking for a food business in Tiong Bahru. Find one and open its page. Say 'done' when you are on it. Please think aloud if you can."

While the participant works, say only: "Whatever you would normally do is fine." Do not name or point to any control, tab, map, list, filter or button. Do not answer questions about how it works.

Optional second task (not timed, run only after the timed task):
"Now suppose you want to keep this business to look at again later. Show me what you would do."

Close: "Thank you. What, if anything, was confusing?" Write the answer in the notes column in the participant's words.

## Stopwatch rules

- Start: when the moderator finishes the word "Tiong Bahru" in the task, before the page loads.
- Stop: when a business page is open on the screen (the page shows a single business with its name as the heading and the address bar ends in `#listing/` followed by the business name). Landing in the right area is not a stop.
- Any business counts as a listing, since the task names a type and an area and the demo has one food business in Tiong Bahru. Record whether it was the Tiong Bahru one.
- Over 30.0 seconds, or the participant gives up, or asks the moderator for help: record the time, mark the session a miss.
- A phone or network fault (page not loading within 10 seconds, browser crash): stop the clock, discard the session, and replace it. Note the fault.
- Do not restart a stopwatch mid-session. Round to the nearest whole second.

## What to observe (tick on the form; do not coach)

- Route taken: board list first, or map first.
- Sheet used: dragged or tapped the list sheet that sits over the map (yes/no).
- Shortlist used: tapped a Save control or opened "My shortlist" (yes/no; usually only in the optional task).
- Hesitations over 5 seconds, wrong taps, scrolling back and forth, pinch-zoom, rotating the phone, a control that is off-screen.
- Anything the participant says about what they expected to happen.

## Results table (copy per test round)

| # | Device and browser | Time to first listing (s) | Reached in 30 s (Y/N) | Used sheet (Y/N) | Used shortlist (Y/N) | Confusion notes |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |

## Pass or fail

1. Count the rows with "Reached in 30 s" = Y. Call it N. Only rows of 30.0 seconds or less count.
2. N is out of five valid sessions. Do not add or drop sessions to move the result.
3. Result:

| N | ML-H4 | Phone sheet (ML-F12) |
|---|---|---|
| 4 or 5 | Pass | Keep on |
| 3 | Not passed | Keep on (PRD gate met); plan a follow-up fix and a rerun |
| 0 to 2 | Fail | Switch off: keep the current layout, restore the previous `owners.json` pin |

Also report the median time and how many of the N used the sheet. With a sample of five this is a go/no-go signal, not a statistic.

## Privacy

- No video, no photo of faces, no voice recording, no screenshots of the participant's phone beyond the demo page.
- No name, email, phone number, location or any personal data. Participants are "P1" to "P5".
- Consent is verbal, read from the opening line and ticked "consent: yes" on the form. A participant may stop at any time and their form is destroyed.
- The demo collects no analytics and the shortlist lives only on the participant's device. Clear the browser's site data at the end of each session.
- Keep the paper forms private to the operator. Publish only the table above with P-numbers and the decision.
- No incentive paid in cash or through a paid tool. A thank-you in kind is fine.

## Decision this feeds

Record the date, N, median time and the row below in the PRD planning record, then:

- N of 4 or 5: ML-H4 passes. Keep ML-F12 on. Record which of ML-V10 to ML-V14 the sessions exercised; the delivered rating stays `spec-complete` for the rest.
- N of 3: keep the sheet on, ML-H4 stays open, and write one fix for the most common confusion.
- N of 0 to 2: switch the phone sheet off by restoring the previous Design System pin in `owners.json`, keep the current layout, and log the confusion notes as the next design input.

## Checks made before writing this kit (4 December 2026, headless Chromium at 360 x 740, touch on)

- The demo loads (HTTP 200, about 0.4 s) with no page errors or horizontal scroll.
- The board lists three of six fixtures for the board date; the area and category lists are Food & drink, Retail, Services and Joo Chiat, Queenstown, Tiong Bahru.
- One tap on a business name opens its page (`#listing/common-loaf`) from the board and from the map sheet.
- On the map, the sheet starts at half height and the first listing sits just below the visible screen until the sheet is expanded (one tap on its handle) or the list is scrolled. Watch for this in sessions.
- Not checked: real phones, iOS Safari, and the save and empty states.
