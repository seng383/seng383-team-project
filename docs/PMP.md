# Project Management Plan (PMP)

> The purpose of this PMP is to practice planning and tracking work in Jira. Keep it short: most of the content is a summary of what you set up in Jira.
> Keep this file at `docs/PMP.md`. Each section is one Jira epic (PMP-1 … PMP-6); mark the epic Done when the section is complete.
> Save screenshots in `docs/img/`.

| Section | Content | Required by |
|---|---|---|
| PMP-1 | Project, Jira setup, team and roles | Week 6 |
| PMP-2 | Work packages (epics) and sprint plan | Week 6 |
| PMP-3 | Progress review: mid-term (v0.1) | Mid-term evaluation (Week 8 / 9) |
| PMP-4 | Progress review: v0.2 | Week 10 |
| PMP-5 | Progress review: final (v1.0) | Final evaluation |
| PMP-6 | Retrospective | Final evaluation |

---

## PMP-1. Project and Team

### Project and Jira Setup

**Project in one sentence:**  
A web-based, AI-assisted child development platform that enables parents, specialists, and children to manage shared schedules, tasks, and development records, with role-based AI summaries to support human decisions.

**Jira project key:** TF383  
**Jira board link:** https://batinabis.atlassian.net/jira/software/projects/TF383/boards/2/backlog  

### Team and Roles

| Name | Jira / GitHub username | Role |
|---|---|---|
| Batin Abis | GitHub: `bbatinn`; Jira: Batin |Full-Stack Developer  |
| Mert Akdemir | GitHub: `akdemirmert`; Jira: Mert Akdemir |Full-Stack Developer  |
| Burak Tunahan Mazman | GitHub:`buraktnhn1` Jira: Burak Tunahan Mazman |Full-Stack Developer |

---

## PMP-2. Plan

### Work Packages (Epics)

> One row per Jira epic. Number of tasks = how many tasks you created under that epic.

In Jira each work package is one epic: PMP-1 … PMP-6 (TF383-1 … TF383-6), M1 … M8 (TF383-7 … TF383-14), and the two extra epics the workflow guide allows, SRS (TF383-55) and DESIGN (TF383-56). Every task belongs to one epic and has one assignee. The M1–M8 tasks cover the functional requirements in `docs/SRS.md` (FR-M1-01 … FR-M8-09).

| Epic | Owner | Number of tasks | Planned sprint(s) |
|---|---|---|---|
| PMP-1 – Project, Jira setup, team and roles (TF383-1) | Batın Abiş | 4 | Sprint 1 |
| PMP-2 – Work packages (epics) and sprint plan (TF383-2) | Mert Akdemir | 2 | Sprint 1 |
| PMP-3 – Progress review: mid-term (v0.1) (TF383-3) | Batın Abiş | 1 | Sprint 2 |
| PMP-4 – Progress review: v0.2 (TF383-4) | Mert Akdemir | 1 | Sprint 4 |
| PMP-5 – Progress review: final (v1.0) (TF383-5) | Batın Abiş | 3 | Sprints 5–6 |
| PMP-6 – Retrospective (TF383-6) | Batın Abiş | 1 | Sprint 5 |
| SRS – Software requirements specification (TF383-55) | Mert Akdemir | 2 | Sprints 1–2 |
| DESIGN – Design document and walking skeleton (TF383-56) | Mert Akdemir | 2 | Sprints 1–2 |
| M1 – Login and roles (TF383-7) | Mert Akdemir | 2 | Sprint 2 |
| M2 – Linking specialists (TF383-8) | Mert Akdemir | 3 | Sprint 2 |
| M3 – Weekly schedule (TF383-9) | Batın Abiş | 2 | Sprint 2 |
| M4 – Tasks (TF383-10) | Mert Akdemir | 3 | Sprint 3 |
| M5 – Specialist entries (TF383-11) | Batın Abiş | 3 | Sprint 4 |
| M6 – Documents (TF383-12) | Batın Abiş | 2 | Sprint 2 |
| M7 – Weekly statistics (TF383-13) | Batın Abiş | 1 | Sprint 4 |
| M8 – Role-based AI summary (TF383-14) | Mert Akdemir | 2 | Sprint 4 |

### Sprint Plan

> One row per Jira sprint. Align sprints with the weekly schedule.

| Sprint | Weeks | Sprint goal | Ends with |
|---|---|---|---|
| Sprint 1 | 4–5 | SRS draft, PMP sections 1–2, walking skeleton | Walking skeleton (v0.0), Week 5 |
| Sprint 2 | 6–7 | Final SRS and design document, PMP section 3, M1, M2, M3 and M6 | PMP section 3, Week 7 |
| Sprint 3 | 8 | M4 and the first E2E test in CI | Release v0.1, mid-term (Week 8) |
| Sprint 4 | 9–10 | PMP section 4, M5, M7 and M8, branch coverage ≥ 40 %, E2E tests for 3 critical flows | Release v0.2, Week 10 |
| Sprint 5 | 11–12 | PMP sections 5–6, branch coverage ≥ 60 %, an E2E test for each of M1–M8, final report | Release v1.0, Week 12 |
| Sprint 6 | 13 | Presentation and live demo | Final presentation, Week 13 |

### Tasks per Sprint

Who does what in each sprint, as assigned in Jira on 31 October 2026.

| Sprint | Mert Akdemir | Batın Abiş |
|---|---|---|
| Sprint 1 | PMP-1 section (TF383-18), PMP-2 (TF383-35, TF383-36), SRS draft (TF383-19), walking skeleton v0.0 (TF383-22) | Jira project, GitHub connection, team and roles (TF383-15 … TF383-17), SRS review with the test team (TF383-21) |
| Sprint 2 | M1 (TF383-37, TF383-38), M2 (TF383-39 … TF383-41), final SRS (TF383-29), design document (TF383-31) | M3 (TF383-42, TF383-43), M6 (TF383-50, TF383-51), PMP-3 (TF383-57) |
| Sprint 3 | M4 (TF383-44, TF383-45) | M4 (TF383-46) |
| Sprint 4 | M8 (TF383-53, TF383-54), PMP-4 (TF383-58) | M5 (TF383-47 … TF383-49), M7 (TF383-52) |
| Sprint 5 | v1.0 release (TF383-32) | PMP-5 (TF383-59), PMP-6 (TF383-60), final report (TF383-33) |
| Sprint 6 | – | Presentation and live demo (TF383-34) |

---

## PMP-3. Progress Review: Mid-term (v0.1)

State on 15 November 2026, the last day of Sprint 2 (weeks 6–7). Release v0.1 (M1–M4) is shown to the instructor in class in week 8.

**Jira board screenshot:**  

| Epic | Planned for this point | Status (Done / In progress / Not started) |
|---|---|---|
| PMP-1 – Project, Jira setup, team and roles | Section 1 | Done |
| PMP-2 – Work packages (epics) and sprint plan | Section 2 | Done |
| PMP-3 – Progress review: mid-term (v0.1) | This section | In progress |
| SRS – Software requirements specification | Final SRS (week 6) | Done |
| DESIGN – Design document and walking skeleton | Design document (week 6), walking skeleton v0.0 | Done |
| M1 – Login and roles | Release v0.1 | Done |
| M2 – Linking specialists | Release v0.1 | Done |
| M3 – Weekly schedule | Release v0.1 | Done |
| M4 – Tasks | Release v0.1 | In progress |
| M6 – Documents | Pulled forward into Sprint 2 (not part of v0.1) | In progress |
| M5, M7, M8 | Release v0.2 (Sprint 4) | Not started |
| PMP-4, PMP-5, PMP-6 | Later sprints | Not started |

**Changes to the plan (if any):**

- M4 moved from Sprint 3 (week 8) into Sprint 2, so that all of v0.1 (M1–M4) is finished by the end of week 7 and ready for the live demo in week 8.
- M6 was pulled forward into Sprint 2 on 31 October. Its backend (upload, list, view and download) is done, but it is not needed for v0.1, so its screens move to Sprint 3.
- Sprint 1 closed late. The walking skeleton PR was merged on 4 November instead of by 1 November, the v0.0 tag followed on 10 November, and Sprint 2 started late because of this.
- The AI provider changed from GitHub Models to the Gemini API (TF383-53, merged with M2). Mock mode is unchanged, so tests and CI still need no API key.

---

## PMP-4. Progress Review: v0.2

State on 12 December 2026 (catching up Sprint 3 and Sprint 4 deliverables for Release v0.2: M1–M8, branch coverage ≥ 40 %, and E2E tests).

**Jira board screenshot:**  
![Jira board after Sprint 4 / v0.2](img/jira-board-v0.2.png)

| Epic | Planned for this point | Status (Done / In progress / Not started) |
|---|---|---|
| PMP-1 – Project, Jira setup, team and roles | Section 1 | Done |
| PMP-2 – Work packages (epics) and sprint plan | Section 2 | Done |
| PMP-3 – Progress review: mid-term (v0.1) | Section 3 | Done |
| PMP-4 – Progress review: v0.2 | This section | Done |
| SRS – Software requirements specification | Final SRS (week 6) | Done |
| DESIGN – Design document and walking skeleton | Design document (week 6), walking skeleton v0.0 | Done |
| M1 – Login and roles | Release v0.1 | Done |
| M2 – Linking specialists | Release v0.1 | Done |
| M3 – Weekly schedule | Release v0.1 | Done |
| M4 – Tasks | Release v0.1 | Done |
| M5 – Specialist entries | Release v0.2 (Sprint 4) | Done |
| M6 – Documents | Release v0.2 (Sprint 3) | Done |
| M7 – Weekly statistics | Release v0.2 (Sprint 4) | Done |
| M8 – Role-based AI summary | Release v0.2 (Sprint 4) | Done |
| PMP-5 – Progress review: final (v1.0) | Sprint 5 (Week 11–12) | In progress |
| PMP-6 – Retrospective | Sprint 5 (Week 12) | Not started |

**Changes to the plan (if any):**

- Sprint 3 (M6 Documents) and Sprint 4 (M5 Specialist entries, M7 Weekly statistics, M8 Role-based AI summary, PMP-4) slipped past their original end dates (22 November and 6 December) and were completed together on 12 December 2026.
- Some tasks have another assignee or sprint in Jira than in the tables of section 2, which show the plan of 31 October: TF383-47 … TF383-49 (M5) and TF383-51 (M6) are assigned to Burak Tunahan Mazman and TF383-58 (PMP-4) to Batın Abiş, M4 was finished in Sprint 2, and M6 moved to Sprint 3.
- All mandatory modules M1–M8 are implemented. Branch coverage is 90 % in the backend and 85 % in the frontend, above both the 40 % v0.2 target and the 60 % v1.0 target, and Playwright E2E tests cover every module M1–M8.
- The five pull requests of 12 December (#15–#19) changed the same files, so they were brought together and tested as one on the branch `TF383-32-release-v1.0`. The review of M5–M8 there found and fixed four problems: a file that only claimed to be a PDF was accepted, Turkish letters in file names were lost, the seed had no tasks in the current week for the statistics, and some source links of the AI summary did not lead to their record.

---

## PMP-5. Progress Review: Final (v1.0)

State on 20 December 2026, the last day of Sprint 5 (weeks 11–12). Release v1.0 is tagged and is shown in the final evaluation on 21 December.

**Jira board screenshot:**  
![Jira board at v1.0, last day of Sprint 5](img/jira-board-v1.0.jpg)

| Epic | Planned for this point | Status (Done / In progress / Not started) |
|---|---|---|
| PMP-1 … PMP-4 | Weeks 5–10 | Done |
| SRS, DESIGN | Weeks 4–6 | Done |
| M1 … M8 | Releases v0.1, v0.2 and v1.0 | Done |
| PMP-5 – Progress review: final (v1.0) | v1.0 tag and this section (Week 12), final report | In progress (final report open) |
| PMP-6 – Retrospective | Week 12 | Done |

**Changes to the plan (if any):**

- The release branch was merged on 14 December and `main` was tagged `v1.0` the same day, after a test with a fixed date was corrected (#21).
- M5–M8 came together on `main` on 12 December instead of in Week 10. The `v0.2` tag was added on 20 December to that commit.
- Remaining work: presentation and live demo on 21 December (TF383-34), and the final report with the demo video link and the declaration of AI tool use (TF383-33), due on WebOnline by 3 January 2027.

---

## PMP-6. Retrospective

- What worked well in using Jira:
  - The same epics for everyone (PMP-1 … PMP-6, M1 … M8) and one task for each small group of requirements made it clear who does what. The SRS names the Jira task of every requirement, so nothing from M1–M8 was forgotten.
  - The issue key in every branch name and commit message connects a task to its code. A reviewer can go from a pull request to the task and to the requirement.
  - Writing a progress review for each release showed the delays in time to change the plan: M4 moved forward for v0.1, and the screens of M6 moved behind it.
- What we would do differently:
  - Spread the work over the sprints. Sprint 1 closed late, and M5, M7 and M8 were finished together on 12 December, six days after the end of Sprint 4. Smaller weekly goals would have shown this earlier.
  - Review pull requests within a day or two. M1 and M2 waited from 7 to 13 November, and the work that built on them waited too.
  - Merge one module before starting the next. The branches of M5–M8 were all started from the same version of `main` and changed the same files, so they could not be merged one after another without conflicts.
  - Move a task on the board on the day its state changes, so the board shows the real progress between the reviews.
