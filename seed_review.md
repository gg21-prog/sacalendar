# Seed review: please check these

The seed (`supabase/migrations/0003_seed.sql`) was transcribed from the hand-marked
`data/Student Activities Marked Calender.pdf` (Jan–Mar 2027, red/blue/black ink and pencil).

- **Seeded as `confirmed`**: the text and the dates were both clear.
- **Seeded as `tentative`**: the text was readable but the span, owner or meaning was unclear. Every
  seeded event's *Details* field quotes what is written on paper, so you can compare it with the scan.
- **Not seeded** (section C): too unclear to place without guessing.

After checking, a club head (or the admin) can open each tentative event and edit it or mark it confirmed.
Every change is recorded in the audit log.

## A. Seeded as tentative: confirm dates / owner

| Event | Seeded as | Why it's uncertain |
|---|---|---|
| FinTech (FCC) | 1–2 Jan | A wavy line runs over the text, so it may be **struck out**. |
| XR Workshop (AR VR), VISHWA, E-Cell + FinTech | 4–6 Jan each | Written as one bracketed "( Tech … XR W/S + VISHWA + … E-Cell + Fin Tech" block underlined across 4–6 Jan. Individual dates per club unclear. A struck word ("VJTEH KOA"?) sits after VISHWA. |
| IEEE (Academic · Prof. Societies) | 8–9 Jan | Written on the 9th with a double arrow back to the 8th. Owning vertical assumed Academic (Professional Societies). |
| Tech competitions (Technical) | 10–16 Jan | The wavy line starts in the 10th's cell and ends on the 16th. The text is only over 12–14. |
| Tech Hackathon (Technical) | 22–24 Jan | Written across 22–23 and again on the 24th. Could be two separate entries. |
| Alumni (Acads) | 27–29 Jan | "Alumni" over "Acads" with an arrow 27→29. The exact meaning (alumni talk? alumni meet?) is unclear. |
| GLS (Academic) | 28 Jan | "GLS" isn't expanded (Guest Lecture Series?). Owning vertical assumed Academic because it is written in the Acads row. |
| Sports (Sports, no sub-club) | 1–3 Feb | Letters S·P·O·R·T·S across 1–3 Feb, interleaved with V·I·S·H·W·A. Possibly **Enthusia**; not stated. |
| VISHWA | 1–3 Feb | Same interleaved letters as above. |
| AI-DS Club inter-college | 4–6 Feb | "INTER COLLEGE" / "AIDS CLUB" with an arrow 4→6. The calendar writes **"AIDS"**. The app shows the sub-club as **AI-DS** (AI, Data Science & Emerging Tech). Rename it in Admin → Sub-clubs if you prefer another label. |
| Intra-college sports | 8–13 Feb | Pencil, arrow 8→13. |
| CoC Showcase | 8–13 Feb | Arrow 8→13. "Showcase" also appears in black on 16–17 (see section C). |
| AI-DS Workshop | 11–12 Feb | "AIDS W/S" with an arrow from the 11th. Something is struck out next to it ("D E"). |
| CoC Hackathon | 14–15 Feb | Written across the 14/15 boundary. |
| Cult. Fest (Cultural) | 19–20 Feb | The arrow **continues past the 20th**, so the end date is unknown. It is unclear which fest (Pratibimb / Rangvardhan?), so no sub-club is set. |
| Tech W/S / VISHWA W/S | 19–20 Feb | "Tech W/S" with an arrow 19↔20 and "VISHWA W/S" at the arrow's end. Could be one event or two. |
| CoC | 21 Feb | "COC" with arrows pointing into the 22nd. |
| Finale (Cultural · Media) | 25 Feb | Probably the **Media Week** finale; not stated. |
| Beach cleaning (Cultural · Social) | 6 Mar | Marked "???" on paper. |
| Acad + FCC + E-Cell Fest | 7–9 Mar | Joint item across Academic, FCC and E-Cell. Seeded under Technical · E-Cell. |
| EDC W/S-2 (cult.) | 13 Mar | "EDC" isn't expanded. No sub-club set. |
| Tech inter-college? | 18–19 Mar | Written with a question mark. |

## B. Seeded as an admin blackout (not an event)

| Blackout | Dates | Notes |
|---|---|---|
| MST (mid-semester tests?) | 26 Feb – 5 Mar | "MST" is written on 26, 27 and 28 Feb, and 1–5 Mar is hatched in red with "MST". It is treated as an **exam blackout** (grey band). Edit or delete it in Admin → Exams & holidays. |

## C. Not seeded: too unclear, please add manually if real

| Where | What's on paper | Why not seeded |
|---|---|---|
| 11–18 Jan, 15 Mar | Spaced letters "E N B A E N … B A" across the cells, and "E N" on 15 Mar | Possibly an **NBA (accreditation) visit**? The meaning and dates are unclear. If it is a visit, add it as a blackout. |
| 1–3 Feb | "M S T" with a wavy line through it | It may be struck out. It is also unclear whether it is the same MST as late Feb. |
| 1–4 Feb | "NEXUS" with an arrow to the 4th | No vertical or club indicated. |
| 4–6 Feb | "CML MARATHON" (?) | First word unclear. Unknown vertical (Sports?). |
| 7 Feb | "SPORTS" (pencil) / "Tech Event" (red, underlined) | Two inks overlapping. Unclear whether this is a sports event, a tech event, or both. |
| 12 Feb | "+ EDG COC" (blue + red) | "EDG"/"EDC" unclear. Possibly a CoC × EDC workshop. |
| 13 Feb | "A / cultural" with an arrow | Too fragmentary. |
| 14 Feb | "DLA", "Sports / Fit Fest", "Culture" (all struck out), "XR" (red) | The struck items are skipped. "XR" alone on the 14th is unclear. |
| 15 Feb | "Lab" (black, above Research Symposium) | Meaning unclear. |
| 16–17 Feb | "Showcase" (black) | Possibly a continuation of CoC Showcase. |
| 18 Feb | "Media Wk (cult." with a line towards the 19th | It may mark the start of a media week before the 23–25 Feb Media Week. Not duplicated. |
| 23–24 Feb, 26–28 Feb | "Edu Fare" / "Edu Fair" (black; struck out on 26–27, rewritten on 28) | Final dates unclear. Probably an Education Fair (Academic · Higher Studies). |
| 20 Mar | "ACADEMIC" (struck out) | Struck out. |
| 21–22 Mar | "FESTIVAL" (struck out) | Struck out. |

## D. Interpretation choices worth a glance

- **Mock Interview (31 Mar)** and **GLS** were left without a sub-club rather than guessing one.
- **Budget notes** written on paper ("Exp. 3K" on Cultural Media W/S, "No expenses" on Book Club (DLA)) are kept in
  the event details. Remove them if faculty shouldn't see them.
- **"DLA"** (Book Club (DLA)) isn't expanded. It is kept verbatim in the title.
- Short sub-club labels were added for compact chips (e.g. *Media*, *Literary*, *Prof. Societies*); the Academic clubs use their real names: *Axiom*, *Ascend*, *Crimson*, *Aspire*.
  Full names stay visible in the event drawer. Change them in Admin → Sub-clubs.
