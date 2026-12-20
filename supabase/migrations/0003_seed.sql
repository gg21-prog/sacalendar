-- VJTI Student Activities Calendar — reference data and seed events.
-- Events were transcribed from the hand-marked Jan–Mar 2027 calendar (data/*.pdf).
-- Only clearly legible items are seeded. Anything with an unclear span or meaning is
-- 'tentative', and anything too unclear to place is NOT seeded: see seed_review.md.

-- Short names are display labels for chips (admins can edit them in the Admin panel).
-- Okabe–Ito colourblind-safe palette. The UI always pairs colour with icon + name.
insert into public.verticals (id, name, color, icon, sort) values
  ('academic',  'Academic',  '#0072B2', 'academic',  1),
  ('technical', 'Technical', '#E69F00', 'technical', 2),
  ('sports',    'Sports',    '#009E73', 'sports',    3),
  ('cultural',  'Cultural',  '#CC79A7', 'cultural',  4)
on conflict (id) do nothing;

insert into public.sub_clubs (vertical_id, name, short_name, sort) values
  ('academic', 'Research & Innovation', 'Axiom', 1),
  ('academic', 'Higher Studies & Competitive Exam', 'Ascend', 2),
  ('academic', 'Communication & Soft Skills', 'Crimson', 3),
  ('academic', 'Academic Support & Mentorship', 'Aspire', 4),
  ('academic', 'Professional Societies & Student Chapters', 'Prof. Societies', 5),

  ('technical', 'Community of Coders (Programming & Coding)', 'CoC', 1),
  ('technical', 'Robotics & Automation', 'SRA', 2),
  ('technical', 'AR VR', null, 3),
  ('technical', 'AI, Data Science & Emerging Tech', 'AI-DS', 4),
  ('technical', 'Innovation, Startup & Entrepreneurship', 'E-Cell', 5),
  ('technical', 'Fintech Club', 'FCC', 6),
  ('technical', 'VISHWA', null, 7),
  ('technical', 'VJTI Racing', null, 8),
  ('technical', 'AERO VJTI', null, 9),
  ('technical', 'BIS VJTI', null, 10),
  ('technical', 'GDSC', null, 11),
  ('technical', 'Digital VJTI', null, 12),
  ('technical', 'TEDx', null, 13),
  ('technical', 'VJMUN', null, 14),
  ('technical', 'Technovanza', null, 15),

  ('sports', 'Outdoor', null, 1),
  ('sports', 'Indoor', null, 2),
  ('sports', 'Fitness & Wellness', 'Fitness', 3),
  ('sports', 'Inclusive Sports', null, 4),
  ('sports', 'Enthusia (annual sports)', 'Enthusia', 5),

  ('cultural', 'Performing Arts', null, 1),
  ('cultural', 'Literary & Communication', 'Literary', 2),
  ('cultural', 'Fine Arts & Creative', 'Fine Arts', 3),
  ('cultural', 'Media & Creative Production', 'Media', 4),
  ('cultural', 'Social & Community', 'Social', 5),
  ('cultural', 'Pratibimb & Rangvardhan (annual cultural fest)', 'Pratibimb', 6),
  ('cultural', 'Rangawardhan', null, 7)
on conflict (vertical_id, name) do nothing;

-- club column = sub-club short_name, or its name when it has no short name; null = vertical-wide.
insert into public.events (title, vertical_id, sub_club_id, start_date, end_date, status, description, updated_by_vertical)
select s.title, s.vertical, c.id, s.sd::date, s.ed::date, s.status::public.event_status,
       null,  -- paper/note columns are kept below as transcription notes only (see seed_review.md)
       'seed'
from (values
  -- January 2027
  ('FinTech', 'technical', 'FCC', '2027-01-01', '2027-01-02', 'tentative', 'Fin Tech (arrow 1→2, wavy line over text)', 'A wavy line runs over the text; it may be struck out.'),
  ('XR Workshop', 'technical', 'AR VR', '2027-01-04', '2027-01-06', 'tentative', 'XR W/S + VISHWA + … ( Tech / E-Cell + Fin Tech', 'Part of a bracketed "Tech" block underlined across 4–6 Jan.'),
  ('VISHWA', 'technical', 'VISHWA', '2027-01-04', '2027-01-06', 'tentative', 'XR W/S + VISHWA + …', 'Part of the "Tech" block across 4–6 Jan.'),
  ('E-Cell + FinTech', 'technical', 'E-Cell', '2027-01-04', '2027-01-06', 'tentative', 'E-Cell + Fin Tech', 'Joint E-Cell and FCC item in the "Tech" block across 4–6 Jan.'),
  ('Cultural Media W/S', 'cultural', 'Media', '2027-01-07', '2027-01-07', 'confirmed', 'Cultural Media W/S, Exp. 3K', 'Note on paper: "Exp. 3K".'),
  ('Book Club (DLA) W/S', 'cultural', 'Literary', '2027-01-08', '2027-01-08', 'confirmed', 'W/S Book Club (DLA), NO expenses', 'Note on paper: "No expenses".'),
  ('IEEE', 'academic', 'Prof. Societies', '2027-01-08', '2027-01-09', 'tentative', 'IEEE (written on 9th, arrow spanning 8–9)', null),
  ('Tech competitions', 'technical', null, '2027-01-10', '2027-01-16', 'tentative', 'Tech competitions (wavy line 10→16)', null),
  ('Tech Hackathon', 'technical', null, '2027-01-22', '2027-01-24', 'tentative', 'Tech Hackathon (22–23, written again on 24)', null),
  ('Alumni (Acads)', 'academic', null, '2027-01-27', '2027-01-29', 'tentative', 'Alumni / Acads (arrow 27→29)', null),
  ('GLS', 'academic', null, '2027-01-28', '2027-01-28', 'tentative', 'GLS', 'Meaning of GLS and owning vertical to be confirmed.'),
  ('Pottery W/S', 'cultural', 'Fine Arts', '2027-01-30', '2027-01-30', 'confirmed', 'Pottery W/S cultural', null),
  ('FinTech', 'technical', 'FCC', '2027-01-30', '2027-01-30', 'confirmed', 'FIN TECH', null),
  ('FinTech Club', 'technical', 'FCC', '2027-01-31', '2027-01-31', 'confirmed', 'FIN TECH CLUB', null),

  -- February 2027
  ('Sports', 'sports', null, '2027-02-01', '2027-02-03', 'tentative', 'S·P·O·R·T·S letters across 1–3 Feb, interleaved with VISHWA', null),
  ('VISHWA', 'technical', 'VISHWA', '2027-02-01', '2027-02-03', 'tentative', 'V·I·S·H·W·A letters across 1–3 Feb, interleaved with SPORTS', null),
  ('AI-DS Club inter-college', 'technical', 'AI-DS', '2027-02-04', '2027-02-06', 'tentative', 'INTER COLLEGE / AIDS CLUB (arrow 4→6)', null),
  ('Intra-college sports', 'sports', null, '2027-02-08', '2027-02-13', 'tentative', 'INTRA COLLEGE SPORTS (pencil, arrow 8→13)', null),
  ('CoC Showcase', 'technical', 'CoC', '2027-02-08', '2027-02-13', 'tentative', 'COC Showcase (arrow 8→13)', null),
  ('Communication & Soft Skills (Acad)', 'academic', 'Crimson', '2027-02-08', '2027-02-08', 'confirmed', 'Acad. Comm. & Soft Skill', null),
  ('VISHWA', 'technical', 'VISHWA', '2027-02-09', '2027-02-09', 'confirmed', 'VISHWA', null),
  ('Last Minute Engg. (Acad)', 'academic', 'Aspire', '2027-02-10', '2027-02-10', 'confirmed', 'Acad Last minute Engg.', null),
  ('AI-DS Workshop', 'technical', 'AI-DS', '2027-02-11', '2027-02-12', 'tentative', 'AIDS W/S (arrow 11→12)', null),
  ('CoC Hackathon', 'technical', 'CoC', '2027-02-14', '2027-02-15', 'tentative', 'COC Hackathon (written across 14–15)', null),
  ('Research Symposium', 'academic', 'Axiom', '2027-02-15', '2027-02-15', 'confirmed', 'Research Symposium', null),
  ('VISHWA W/S', 'technical', 'VISHWA', '2027-02-16', '2027-02-17', 'confirmed', 'VISHWA W/S (arrow 16↔17)', null),
  ('GLS – E-Cell', 'technical', 'E-Cell', '2027-02-18', '2027-02-18', 'confirmed', 'GLS - ECell', null),
  ('Cult. Fest', 'cultural', null, '2027-02-19', '2027-02-20', 'tentative', 'cult. Fest →→ (19–20, arrow continues past 20)', 'Arrow continues past 20 Feb; end date to be confirmed.'),
  ('Tech W/S / VISHWA W/S', 'technical', 'VISHWA', '2027-02-19', '2027-02-20', 'tentative', 'Tech W/S ↔ VISHWA W/S (19–20)', null),
  ('CoC', 'technical', 'CoC', '2027-02-21', '2027-02-21', 'tentative', 'COC (arrows 21→22)', null),
  ('Public Speaking (Acad + Cult.)', 'academic', 'Crimson', '2027-02-22', '2027-02-22', 'confirmed', 'Acad Pub Speak + cult.', null),
  ('Media Week', 'cultural', 'Media', '2027-02-23', '2027-02-25', 'confirmed', 'Media Week (arrow 23→25)', null),
  ('Finale', 'cultural', 'Media', '2027-02-25', '2027-02-25', 'tentative', 'Finale (at the end of the Media Week arrow)', 'Probably the Media Week finale; to be confirmed.'),
  ('CAD Modelling W/S (VISHWA)', 'technical', 'VISHWA', '2027-02-25', '2027-02-25', 'confirmed', 'CAD Mod. W/S (VISHWA)', null),

  -- March 2027
  ('Beach cleaning', 'cultural', 'Social', '2027-03-06', '2027-03-06', 'tentative', 'Beach cleaning ???', 'Marked with "???" on paper.'),
  ('Acad + FCC + E-Cell Fest', 'technical', 'E-Cell', '2027-03-07', '2027-03-09', 'tentative', 'ACAD + FCC + E-Cell Fest (arrow 7→9)', 'Joint item across Academic, FCC and E-Cell.'),
  ('Cult. Cine', 'cultural', 'Media', '2027-03-10', '2027-03-10', 'confirmed', 'cult. cine', null),
  ('Technovanza', 'technical', 'Technovanza', '2027-03-11', '2027-03-14', 'confirmed', 'TECHNO-VANZA (11–13, continued on 14)', null),
  ('Cult. W/S – Open Stage', 'cultural', 'Performing Arts', '2027-03-12', '2027-03-12', 'confirmed', 'Cult. W/S. Open stage', null),
  ('EDC W/S-2 (cult.)', 'cultural', null, '2027-03-13', '2027-03-13', 'tentative', 'EDC (cult.) W/S-2', 'Meaning of EDC to be confirmed.'),
  ('XR', 'technical', 'AR VR', '2027-03-15', '2027-03-17', 'confirmed', '← XR → (15–17)', null),
  ('Book Club (cult.)', 'cultural', 'Literary', '2027-03-16', '2027-03-16', 'confirmed', 'Book Club (cult.)', null),
  ('Media Wk 3 (cult.)', 'cultural', 'Media', '2027-03-17', '2027-03-17', 'confirmed', 'Media wk 3 (cult.)', null),
  ('VJTI Got Talent', 'cultural', 'Performing Arts', '2027-03-18', '2027-03-19', 'confirmed', 'VJTI (cult.) got Talent (arrow 18→19)', null),
  ('Soft Skills W/S (Day)', 'academic', 'Crimson', '2027-03-18', '2027-03-18', 'confirmed', 'Soft Skills W/S (Day)', null),
  ('Tech inter-college?', 'technical', null, '2027-03-18', '2027-03-19', 'tentative', 'Tech Intercollege? (arrow 18→19)', 'Written with a question mark.'),
  ('Art Fest', 'cultural', 'Fine Arts', '2027-03-19', '2027-03-20', 'confirmed', 'Art Fest (arrow 19↔20)', null),
  ('World Forestry Day', 'cultural', 'Social', '2027-03-21', '2027-03-21', 'confirmed', 'World Forestry Day', null),
  ('World Water Day', 'cultural', 'Social', '2027-03-22', '2027-03-22', 'confirmed', 'World Water Day', null),
  ('VJMUN', 'technical', 'VJMUN', '2027-03-27', '2027-03-28', 'confirmed', 'VJMUN (27 and 28)', null),
  ('Mock Interview', 'academic', null, '2027-03-31', '2027-03-31', 'confirmed', 'Mock Interview', null)
) as s(title, vertical, club, sd, ed, status, paper, note)
left join public.sub_clubs c
  on c.vertical_id = s.vertical and coalesce(c.short_name, c.name) = s.club;

-- Admin blackout: MST (red hatching across 1–5 Mar, "MST" written on 26–28 Feb).
insert into public.blackouts (title, kind, start_date, end_date) values
  ('MST (mid-semester tests?)', 'exam', '2027-02-26', '2027-03-05');
