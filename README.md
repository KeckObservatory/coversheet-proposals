# Cover Sheet (React port of `PILogin/coversheet.php`)

Observers use the WMKO Observing Proposal Cover Sheet to propose a program for the next
semester. This directory holds a React + TypeScript + Vite rebuild of the PHP page, using
`../observing request/observing-request` as the template (MUI, dayjs, `fetch` to the app server
REST APIs, **no database calls in the browser**). The app is built (section 4); the Proposals API
routes it calls (section 3) do not exist yet, so for now it runs against a mock API in the browser.

This README covers **phase 1**: the observer-facing form and the Proposals API routes it needs.
Phase 2 (TAC review, approval and scheduling) is covered only where phase 1 has to prepare for it.

- Swagger: https://vm-suappserver.keck.hawaii.edu/api/proposals/swagger/
- API source: `../OperationAPIs/proposals.py` (routes), `../OperationAPIs/proposals_functions.py`
  (logic), `../OperationAPIs/docs/proposals_api.yaml` (spec)
- PHP source being replaced: `PILogin/coversheet.php`, `PILogin/coversheet/coversheet.inc`,
  `PILogin/coversheet/share.inc`, `PILogin/coversheet/*Proposal.php`,
  `PILogin/coversheet/config/pcs_param_file_<semester>.php`

---

## 1. What the PHP page does today

One long form posts everything at once to `coversheet.php` (`submitRequest()` in
`coversheet.inc`). Every post is a full submit: there is no draft state.

| Section | Tables written (database `proposals`) | Notes |
|---|---|---|
| New KTN | `KTN` (per-semester counter), `Status` | `getKtn()` reads, then increments the counter (not atomic). |
| PI | `ContactInformation` (`Type='PI'`) | Only `ObsId` comes from the form. Email, Phone and Address are copied from `observers` on the server. Category required. `Priority` required only when `AllocInst=CIT`. |
| Collaborators | `ContactInformation` (`Type='COI'`) | Last-name lookup (`coversheetUtil.php`), each COI must have an `ObsId`. |
| Program info | `ProgramInformation` | `AllocInst, ProgramType, ProgramTitle, ProgramSummary (≤1000 chars), NightsToComplete, ProprietaryPeriod (default 18 months, 12 for NASA/JWST-Joint), PPJustification, SpecialRequests, KoaAccess (0/1), KpfAccess (0/1), Priority (CIT only), SubmitterId`. |
| Classical | `ClassicalInformation`, `DatesToAvoid`, `TargetList` | Per instrument: `Instrument, Portion (0.25/0.5/0.75/1), Blocks (1–15), Total, PAX` (one of P/A/X per moon period, joined with `:`). Avoid dates must fall inside the semester (A: Feb 1–Jul 31, B: Aug 1–Jan 31). Targets skipped if the only instrument is KPF-CC. |
| Cadence | `CadenceInformation`, `TargetList` | `Twilight=Yes`: one row per twilight instrument with fixed `Nights=1, DayRange=0, Portion=4, Time=0.1`. Otherwise rows of `Instrument, Date, DayRange, Time, Portion (quarters, joined with ':'), Nights`. |
| Specific | `SpecificInformation` + `SpecificNight` | Per target: `Target, RA, DECL, Epoch, Instrument, Time, Nights`; per date option: `Date, Portion, Priority`. Number of date options must be ≥ `Nights`. |
| ToO | `ToOInformation` (one row, `Type='proposed'`, **no DelFlag column**) | `tooHoursPartner`, `tooHoursInstitution` (0–20), `tooInstrument` (joined with `:`). ANU-AAL may not submit ToOs. |
| Engineering | `EngineeringInformation`, `EngineeringAddition` | Rows: `Date, Instrument, Hours, EngType`; addition: `ProjectSupport (0/1), Project, DataPlan, PreviousStatus`. KTN letter is `E`. Offered only when `AllocInst == KECK`. |
| After saving | email | `sendEmailToProcmail()` emails a `key=value` dump plus a server-made PDF (FPDF) to an archive address (hard-coded to `jmader@keck.hawaii.edu`) and, for UC programs, to `maskdb@ucolick.org`. |

Other behaviour:

- **KTN/SEMID format**: `<semester>_<institution letter><3-digit number>`, e.g. `2027A_U012`;
  engineering is `2027A_E012`. The letter comes from `allocating_institutions_assoc` in the
  semester parameter file. Existing routes check `len(semid) == 10`.
- If `AllocInst` changes so the letter no longer matches, the PHP renames the KTN in every table and
  adds a `Status` row `was <old KTN>`. (It misses `DatesToAvoid`, `EngineeringInformation` and
  `EngineeringAddition`.)
- Updates soft-delete (`DelFlag=1`) all rows of a section, then `insertUpdateCheck()` reuses rows
  whose values match. This keeps row IDs stable, which matters because the `*_TAC` tables point at
  them (`ClassicalID`, `CadenceID`, ...).
- Who may view or edit: the submitter (`ProgramInformation.SubmitterId`) or the PI
  (`ContactInformation.Type='PI'` by `ObsId`/`Email`).
- Read-only: coversheets from before 2021 (old contact format) are locked. Deadline locking exists
  in `config/dates.php` but is commented out.
- Also provided: **copy** a coversheet into the current semester (`access=copy`, `createCopy()`), and
  **delete** (`deleteKTN.php` sets `ProgramInformation.DelFlag=1`).
- Classical PAX cells are coloured by `proposals.InstrumentUnavailable` (`isInstrumentAvailable.php`).
- Semester settings live in `pcs_param_file_<semester>.php`: `obs_semester, previous_obs_semester,
  moon_phase, moon_eph, lst_midnight, instruments_assoc, allocating_institutions_assoc,
  telescopes_assoc, twilight_instruments`. Help text lives in `config/Instructions.html`,
  `Availability<semester>.html`, `CadenceExample.html`.

---

## 2. The new workflow (MUI `Stepper`)

Each step saves on its own and unlocks the next one. Once a semid exists, the page URL carries it
(`?semid=2027A_U012`), so a draft can be reopened later and the stepper resumes at the first step
that has not been saved.

| # | Step | Route called | Unlocks when |
|---|---|---|---|
| 1 | Start: semester and AllocInst, from the semester config; AllocInst defaults to `userinfo.AllocInst`. Keck staff (`userinfo.Email` ends in `@keck.hawaii.edu`) also see an "engineering program" checkbox, which gives an `E` semid. Instead of starting blank, the user can **copy** one of their past coversheets (listed with `getProgramIDs?type=coversheet`, no semester). Once the sheet exists, AllocInst can still be changed here, which gives the sheet a new semid. | `POST startCoverSheet` or `POST copyCoverSheet` → `semid`; later `POST updateAllocInstitution` → new `semid` | a semid comes back |
| 2 | PI: defaults to the logged-in user; last-name lookup to change it | `POST updateContactInformation` (`type=PI`) | it saves |
| 3 | Collaborators (COIs) | `POST updateContactInformation` (`type=COI`) | it saves (an empty list is allowed) |
| 4 | Program info: title, summary, program type, PP, KOA/KPF access, special requests. For an engineering sheet (checkbox in step 1) the type is fixed to Engineering. Otherwise Engineering is not offered. | `POST updateProgramInformation` | it saves |
| 5 | Program details: a different form for each type (Classical / Cadence / Specific / ToO / Engineering) | `POST updateProgramDetails` | it saves |
| 6 | Priority targets (Classical and Cadence only. Specific keeps its targets in step 5, and ToO and Engineering have none, so the step is skipped) | `POST updateTargetList` | it saves |
| 7 | Review & submit: read-only view of the whole sheet, printable to PDF, then submit or save as draft | `POST submitCoverSheet` (`stage=submitted\|draft`) | — |

**Editing rules** (the API enforces them, the UI only reflects them):

- Editable only while `Stage == 'draft'`.
- A submitted sheet is read-only. The user can set it back to draft, edit it and submit again.
- Once the coversheet's semester has started, i.e. `getSemester(today) >= semester of the semid`,
  nothing is editable and the stage cannot be changed. This is the **only** date lock for now.
  Per-institution deadlines stay in the semester config but are not enforced. Keep the date check
  in one function (`cover_sheet_lock_reason()`), so adding deadline locking later is a one-place change.
- Pre-2021 coversheets are always read-only.

---

## 3. Steps to complete the Proposals API

All new routes follow the existing pattern: a method on the `Proposals` class in `proposals.py`
plus a pure function in `proposals_functions.py` (no Flask imports), an `@app.route`, and an entry in
`docs/proposals_api.yaml`. Use parameterized queries everywhere. The PHP built SQL by string
concatenation, and table or column names put into f-strings must come from a fixed whitelist.

### 3.1 Prerequisites in `proposals.py`

1. **Allow external access to the new routes.** `Proposals.__init__` returns `INTERNAL_USE_ONLY`
   for any call not in the `check` list (matched by substring). Observers are external, so add the
   new method names (e.g. `"cover_sheet"`, `"update_contact_information"`,
   `"update_program_information"`, `"update_program_details"`, `"update_target_list"`, `"update_alloc_inst"`,
   `"get_semester_config"`). Be careful: matching is by substring.
2. **Authenticate writes with the encrypted cookie.** `self.obsid` comes from
   `get_obsid_from_cookie()`, which reads the **base64-encoded, unencrypted** `observer` cookie and
   can be forged. For every write route use `get_observer_id()` (AES-encrypted `keckID` cookie)
   and return `NOT_AUTHENTICATED` if it is missing.
3. **Add permission helpers** in `proposals_functions.py`. Two roles, checked against the
   coversheet's own rows:
   - **Contributors**: the submitter (`ProgramInformation.SubmitterId`), the PI and every COI
     (`ContactInformation` rows of this KTN with `Type='PI'`/`'COI'`, `DelFlag=0`, by `ObsId`).
     They may read, list and edit the sheet.
   - **Owners**: the submitter and the PI. They may also submit, set back to draft and delete.

   `can_edit_cover_sheet(db, obsid, semid) -> (bool, reason)` is true when the caller is a
   contributor, Keck staff (`is_keck_staff_email`) or a coversheet admin (`gAdminIds` in the PHP
   config), **and** the sheet is a draft, **and** its semester has not started, **and** it is not
   old format. `is_cover_sheet_owner(db, obsid, semid)` gates `submitCoverSheet` and
   `deleteCoverSheet`. Do not reuse `is_authorized_for_program()`: it also lets in scheduled
   observers, who are not on the coversheet.
4. **POST bodies are JSON.** `__init__` already calls `request.json.get("hash")` on every POST, so
   the client must send `Content-Type: application/json`, or the call fails before reaching the
   route.
5. **Use transactions** for multi-table writes: `db.start_transaction()`,
   `commit_transaction()`, `rollback_transaction()` already exist in `db_conn.py`.
6. Keep returning the house shape: `{"success": "SUCCESS"|"ERROR", "message": CODE, "details": ..., "data": ...}`.

### 3.2 Schema changes (`proposals` database)

| Change | Why |
|---|---|
| `ProgramInformation.Stage ENUM('draft','submitted') NOT NULL DEFAULT 'draft'`; backfill existing rows to `'submitted'` | The draft/submit workflow. Also write a `Status` row on every stage change (`created`, `submitted`, `draft`, `updated`) to keep the history. |
| `ProgramInformation.SubmitTime DATETIME NULL` | When it was last submitted (TAC and deadline reports). |
| Check `ProgramInformation.ProgramType` allows NULL/'' | `startCoverSheet` creates the row before the type is chosen. |
| `UPDATE proposals.KTN SET KTN = LAST_INSERT_ID(KTN + 1) WHERE Semester=%s` (insert the row if missing) | Atomic KTN numbering, which replaces the racy read-then-update in `getKtn()`. |
| New `proposals.SemesterConfig (Semester PK, Config JSON, ModificationTime)` (or a MongoDB collection) | Replaces `pcs_param_file_<semester>.php`; see 3.3. |

**Hide drafts from existing readers (decided).** Because step 1 creates `ProgramInformation` rows
straight away, unfinished drafts would otherwise appear wherever `ProgramInformation` is read:
`getAllProposals`, TACTools (`approvedList.php`, `scheduler.inc`, `schedTool`, `viewKTN.php`),
`coverSheets.php`. Hide them, but keep the setting switchable:

- Add `proposals.hide_drafts: true` to `config.live.ini`.
- Add one SQL-fragment helper in `proposals_functions.py`, e.g. `stage_filter(alias="p")`. It
  returns `" and p.Stage='submitted'"` when `hide_drafts` is on and `""` when it is off. Use it in
  every reader *except* the coversheet's own routes and `getProgramIDs?type=coversheet`: contributors
  must always see their own drafts.
- The PHP TACTools query the database directly. Until phase 2 replaces them, they need the same
  `Stage` condition added by hand (or a `proposals.SubmittedProgramInformation` view to read from).
- Abandoned drafts are not cleaned up automatically. An admin removes them with
  `deleteCoverSheet` (a soft delete).

### 3.3 New routes

#### `GET getSemesterConfiguration?semester=2027A`
Returns the semester definition that replaces the PHP parameter file. **Shape as built** (sample,
Dec 2026; full copy in `src/api/mock_semester_config.ts`):
```json
{ "semester": "2027A", "previousSemester": "2026B",
  "institutions": [ { "CIT": "C" }, { "UCB": "U" }, "..." ],
  "instruments": [ { "HIRESr": "Hr" }, { "KPF-CC": "KCC" }, "..." ],
  "telescopes": [ { "k1": ["HIRESr", "..."] }, { "k2": ["DEIMOS", "..."] }, { "subaru": ["FOCAS", "..."] } ],
  "twilightInstruments": ["NIRC2-NGS", "OSIRIS-NGS"],
  "moonPeriods": [ { "phase": "D", "dates": "1-10 Feb", "lst_midnight": "08:45" },
                   { "phase": "G-DE", "dates": "25-28 Feb", "lst_midnight": 608 }, "..." ],
  "instrumentNotAvailable": [ { "NIRSPEC": [ { "StartDate": "Sun, 25 Apr 2027 00:00:00 GMT",
                                               "EndDate": "Sat, 29 May 2027 00:00:00 GMT" } ] }, "..." ] }
```
`src/api/semester_config.ts` (`toSemesterConfig`) turns it into the `SemesterConfig` the forms use:

- `institutions`, `instruments`, `telescopes` and `instrumentNotAvailable` are maps on the
  deployed route (the first sample sent lists of one-key objects; both are accepted).
  `institutions` becomes `allocInsts`.
- `lst_midnight` is a string for some periods and minutes after midnight for others (608 = 10:08);
  both become `"HH:MM"`. **API fix wanted:** send one format.
- `instrumentNotAvailable` dates are read as UTC calendar dates (in HST they'd be the day before).
  A P/A/X cell is red when a range overlaps the moon period's `dates` (read as `"1-10 Feb"` or
  `"31 Mar - 9 Apr"`; January is the next year in a B semester). This replaces the
  `getInstrumentAvailability` route.

**Not in the response; derived in the client until the API sends them:**

| Field | Client default |
|---|---|
| `startDate`, `endDate` | From the semester: A is Feb 1 - Jul 31, B is Aug 1 - Jan 31. |
| `open` | True until the semester starts (HST). No way yet to close a semester early or open one late. |
| `programTypes` | All five. |
| `defaultProprietaryPeriod` | 18 months, 12 for NASA and JWST-Joint. |
| `deadlines`, `instructionsHtml`, `availabilityHtml`, `cadenceExampleHtml` | None, so the help panels don't show. |

`semester` is always sent: when the app has none, it asks for the next semester (2027A during
2026B). Phase 2 adds an admin route (`updateSemesterConfig`) so the scheduler stops editing PHP
files.

#### `POST startCoverSheet` — body `{semester, allocinst, engineering: false}`
1. Check that the semester exists in `SemesterConfig`, is open, and has not started, and that
   `allocinst` is a key of `allocInsts`.
2. `engineering: true` is allowed only if the caller's `observers.Email` ends in
   `@keck.hawaii.edu` (checked on the server).
3. Get the next KTN number atomically and build `semid`: the institution letter, or `E` for
   engineering.
4. Insert `ProgramInformation (KTN, AllocInst, SubmitterId=<cookie obsid>, Stage='draft', ProprietaryPeriod=<default for allocinst>)`
   with `ProgramType='Engineering'` when engineering, and a `Status` row `created`.
5. Return `{success, semid}`.

#### `POST updateAllocInstitution` — body `{semid, allocinst}` → `{success, semid}`
Changes the allocating institution of a draft:
1. Check editability and that `allocinst` is valid for the semester.
2. Update `ProgramInformation.AllocInst`.
3. For a non-engineering sheet whose letter changes, rename the KTN with `rename_cover_sheet()`
   (3.5). Keep the number and swap the letter, as the PHP does, e.g. `2027A_U012` → `2027A_C012`.
   The number comes from the semester-wide counter, so the new semid can't already exist (check
   anyway and fail with `SEMID_EXISTS`).
4. If the `ProprietaryPeriod` still has the old institution's default, reset it to the new
   default.

Return the **new** semid. The UI replaces `?semid=` in the URL with it. Engineering sheets keep
their `E` semid; only `AllocInst` changes.

#### `GET getCoverSheet?semid=`
Everything needed to draw the stepper and the review page, in one call. **As deployed** (Dec 2026) the sheet
comes wrapped, `{"success": "SUCCESS", "semid": ..., "coversheet": {"ProgramInformation": {...}}}`,
with only the `ProgramInformation` row, named after its table. `src/api/cover_sheet.ts`
(`toCoverSheet`) reads each section under its table name (`ProgramInformation`,
`ContactInformation` with a `Type` column, `TargetList`, `Status`) or the camelCase name below, turns
NULL text columns into `''`, and works out whatever is missing (stage, lock reason, permissions,
`completed`) from the data and the logged in user. The server must still enforce the rules. The
target shape is still the one below. An unknown semid gives
`{"success": "ERROR", "msg": "SEMID_NOT_FOUND_ERROR", "message": "Semid … not found", "coversheet": {}}`;
the client takes `msg` as the error code when it is there, `message` otherwise.
```json
{ "success": "SUCCESS", "semid": "2027A_U012", "semester": "2027A",
  "stage": "draft", "editable": true, "lockReason": null,
  "permissions": { "canEdit": true, "canDelete": true, "canChangeStage": true },
  "completed": { "pi": true, "cois": true, "programInformation": true, "programDetails": false, "targets": false },
  "programInformation": { "AllocInst": "UCSC", "ProgramType": "Classical", "ProgramTitle": "...", "...": "..." },
  "pi": { "ObsId": 1234, "Title": "Dr.", "FirstName": "...", "Category": "...", "Priority": null, "...": "..." },
  "cois": [ { "ID": 55, "ObsId": 2345, "Category": "PostDoc", "...": "..." } ],
  "programDetails": { "type": "Classical", "instruments": [], "avoidDates": [] },
  "targets": [ { "ID": 9, "Target": "M31", "RA": "...", "DECL": "...", "Epoch": "2000", "Priority": 1 } ],
  "history": [ { "Status": "created", "ModificationTime": "...", "SubmitterID": 1234 } ] }
```
Readers: anyone allowed by `can_edit_cover_sheet` ignoring stage and date (contributors, staff,
admins). `permissions.canChangeStage` and `canDelete` are true only for owners (3.1).
Phase 2 will reuse this route for the TAC and add a `tac` block (latest `*_TAC` rows).

#### `POST updateContactInformation` — body `{semid, type: "PI"|"COI", contacts: [...]}`
- `contacts` items: `{ID?, ObsId, Category, Title?, MiddleName?}` plus `Priority` for a CIT PI.
- On the server, copy `FirstName, LastName, Email, Phone, Address` (Street/City/State/Zip, as
  `getObserverInfoById()` does) from `keckOperations.observers`. Do not trust names or emails sent
  by the client. (`schedule/getObserverInfo` does not return Email to external callers anyway.)
- `PI`: exactly one contact. `COI`: zero or more, no duplicate ObsIds, not the PI.
- Write as described in 3.4.

#### `POST updateProgramInformation` — body `{semid, info: {...}}`
- Fields: `ProgramType, ProgramTitle, ProgramSummary (≤1000), NightsToComplete, ProprietaryPeriod,
  PPJustification, SpecialRequests, KoaAccess, KpfAccess`.
- Required: `ProgramTitle, ProgramSummary, ProgramType, ProprietaryPeriod`.
- Engineering is decided in step 1 and is tied to the `E` semid. An `E` sheet must have
  `ProgramType=Engineering`, and any other sheet must not (`TYPE_NOT_ALLOWED`). This keeps
  `updateProgramInformation` from ever renaming the KTN. `ToO` is not allowed for ANU-AAL.
- **If the type changes**, soft-delete the old type's detail rows and clear `TargetList` when the
  new type doesn't use it, so the review page and email never show stale data.

#### `POST updateProgramDetails` — body `{semid, programType, data}`
`programType` must match `ProgramInformation.ProgramType`. Validation follows 1 and `share.inc`:

| Type | Rest of the body |
|---|---|
| Classical | `data: [{ID?, Instrument, Portion, Blocks, Total, PAX: "P:A:-:X:..." (one per moon period, joined with `:`; sent and received as a string)}], avoidDates: [{ID?, AvoidStartDate, AvoidEndDate}]` (avoid dates next to `data`, not in it). Avoid dates must be ordered and inside the semester. |
| Cadence | `data: {Twilight: "Yes"\|"No", twilightInstruments?: [...], runs?: [{ID?, Instrument, Date, DayRange, Time, Portion: [1-4,...], Nights}]}`. Twilight instruments must come from `twilightInstruments`. |
| Specific | `data: [{ID?, Target, RA, DECL, Epoch, Instrument, Time, Nights, dates: [{ID?, Date, Portion, Priority}]}]`. `dates.length` must be ≥ `Nights`. |
| ToO | `data: {tooHoursPartner, tooHoursInstitution, tooInstrument: [...]}`. Hours 0–20, at least one instrument. |
| Engineering | `data: {runs: [{ID?, Date, Instrument, Hours, EngType}], addition: {ProjectSupport, Project, DataPlan, PreviousStatus}}` |

The forms keep these flat (`{type, instruments, avoidDates}` and so on); `toDetailsPayload` and
`fromDetailsPayload` in `proposals_api.ts` convert. `getCoverSheet` may send either shape.

Instruments must be keys of the semester's `instruments`. Return `kpfcc: true` when any instrument
is `KPF-CC`, so the UI can link to the KPF-CC target submission page.

#### `POST updateTargetList` — body `{semid, targets: [{ID?, Target, RA, DECL, Epoch, Priority}]}`
Step 6, kept separate from `updateProgramDetails`. Classical and Cadence only. Can be empty when the
only Classical instrument is KPF-CC.

#### `POST submitCoverSheet` — body `{semid, stage: "submitted"|"draft"}`
Owners only (submitter or PI, 3.1); COIs can edit but not submit or reopen.
- `submitted`: run every validator again, and return `INCOMPLETE` with a list of missing pieces if
  any fail. Then set `Stage`, `SubmitTime`, write a `Status` row and send the archive email (3.6).
- `draft`: allowed only before the semester starts. Write a `Status` row.

#### `DELETE deleteCoverSheet?semid=` (also accept `POST {semid}`)
As deployed, `semid` in the query string alone gives `MISSING_SEMID`, and `POST` gives 405. The
client sends `semid` in both the query string and a JSON body.
Soft delete: `ProgramInformation.DelFlag=1` plus a `Status` row `deleted by <obsid>`. Nothing is
ever hard-deleted.

- **Admins** (coversheet admin list or `@admin_route`) may delete any coversheet in any stage. This is
  how abandoned drafts get cleaned up. With `?semester=&stage=draft`, an admin list route
  (`getCoverSheets`, 3.8) finds the drafts.
- **Owners** (submitter or PI) may delete their own coversheet only while it is a **draft** and
  before the semester starts. To delete a submitted sheet, they set it back to draft first.
- Phase 2: deleting a sheet that has `*_TAC` rows needs a `force` flag.

### 3.4 Writing child rows (contacts, details, targets)

Do not port `insertUpdateCheck()`'s guess-by-matching-values. Each row the client sends back
carries the `ID` it was given by `getCoverSheet`:

1. Rows with an `ID` that belongs to this semid → `UPDATE ... SET ..., DelFlag=0 WHERE ID=%s AND KTN=%s`.
2. Rows without an `ID` → `INSERT`.
3. Rows of this semid and section whose `ID` was not sent → `DelFlag=1`.

This keeps IDs stable for the `*_TAC` foreign keys (`ClassicalID`, `CadenceID`, `SpecificID`) without
the PHP heuristics. `ToOInformation` has no `DelFlag`: upsert the single `Type='proposed'` row.
`SpecificNight.SpecificID` must be the parent's ID (use `cursor.lastrowid` for new parents).

### 3.5 Supporting routes

| Route | Status |
|---|---|
| `GET schedule/getObserverInfo?last=` | **Exists.** Use it for PI/COI last-name lookup. External callers get `Id, FirstName, LastName, Affiliation, AllocInst`, which is enough to pick someone, because the server fills in the rest. |
| `GET schedule/getSemester?date=yyyy-mm-dd` | **Exists.** Used by the UI to show the lock. The API checks the lock itself with `get_semester()`. |
| `GET proposals/getProgramIDs?type=coversheet&semester=` | **Exists.** "My coversheets" list for the landing page: every coversheet the caller is a contributor on (submitter, PI or COI, 3.1). Check that it includes COI sheets, and add `Stage` to its output. Without `semester` it returns the user's coversheets from every semester, which is the source list for "Copy a past coversheet" in step 1. |
| `POST proposals/copyCoverSheet {semid, semester, allocinst?}` → `{semid}` | **New, phase 1.** Port of `createCopy()`, details below. |
| `rename_cover_sheet(db, old, new)` (function in `proposals_functions.py`, not a route) | **New.** Used by `updateAllocInstitution`. Changes the KTN in **every** table that has one, inside one transaction: `ProgramInformation, ContactInformation, Status, TargetList, DatesToAvoid, ClassicalInformation, CadenceInformation, SpecificInformation, SpecificNight, ToOInformation, EngineeringInformation, EngineeringAddition` (the PHP misses the last three and `DatesToAvoid`). Writes `Status 'was <old>'`. Refuses if any `*_TAC` row exists for the old KTN. |
| `GET proposals/getCoverSheetPDF?semid=` | **New, needed only if the email keeps its PDF attachment** (3.6). |

#### `copyCoverSheet` details
- **Source**: any coversheet the caller may read (submitter, PI, COI or admin), from any semester,
  draft or submitted. `DelFlag=1` sources are refused.
- **Target**: `semester` must be open and not started. `allocinst` defaults to the source's. The
  engineering flag comes from the source's type, and only Keck staff may copy an Engineering sheet.
- **New sheet**: a new KTN from the counter, `Stage='draft'`, `SubmitterId=<caller>`, `Status`
  row `copied from <source semid>`.
- **What is copied**: `ProgramInformation` (AllocInst, ProgramType, Title, Summary, Priority,
  NightsToComplete, ProprietaryPeriod, PPJustification, SpecialRequests, KoaAccess, KpfAccess),
  contacts, targets and the type's detail rows (including `EngineeringAddition`, and
  `SpecificNight` re-linked to the new `SpecificInformation` IDs).
- **What is not copied**: `DatesToAvoid` and dated rows (Cadence `Date`, Specific night `Date`,
  Engineering `Date`). They belong to the old semester. Copy the rows with the dates cleared, so
  the user must fill them in again before submit validation passes. Also clear Classical `PAX`:
  it depends on the old semester's moon periods. (The PHP copied these as-is.)
- **Rules ported from `createCopy()`**: NASA/JWST-Joint `ProprietaryPeriod` 18 → 12. Pre-2021
  sources copy the PI only. Contacts without an `ObsId` are skipped and listed as `warnings` in the
  response.
- **Instruments** not in the target semester's `instruments` are kept but returned as `warnings`,
  and submit validation rejects them until they are changed.

### 3.6 Submission email (keep; **TODO**, separate OperationAPIs branch)

The email stays. It will be built on a separate branch of `../OperationAPIs/` and is not part of
the first pass. Until it lands, `submitCoverSheet` calls a `notify_submission(db, semid)` stub that
does nothing, so plugging the email in only touches that one function. Notes for that branch:

Port `sendEmailToProcmail()` into `proposals_functions.py` using `common.send_email` (it may need
attachment support added). Send only on `stage=submitted`, and not from dev hosts (`-dev-` in
`gethostname()`, as the KPF-CC code checks). Move the archive address and the UC address
(`maskdb@ucolick.org`, for `AllocInst` starting `UC`) into `config.live.ini` instead of hard-coding
them. If downstream procmail parsers rely on the exact `key=value` body (`PI_FirstName=`,
`Instrument_1=`, `Telescope_1=`, `T1_Target=`, ...), keep it byte-for-byte compatible.

For the PDF attachment, the closest port of the FPDF code is **`fpdf2`** (pip). It isn't in
`requirements.txt` yet. Otherwise, drop the attachment and include a link to the review page.

### 3.7 Swagger and tests

- Add every new route to `docs/proposals_api.yaml` under the `Proposals/CoverSheets` tag. The
  swagger UI is configured with `supportedSubmitMethods: ["get"]`, so POST routes will show up but
  can't be tried from the UI (fine for writes).
- Add `test/proposals_coversheet_test.py`: start → contacts → program info → details → targets →
  submit → draft → delete, against a test semester in `SemesterConfig`. Cover the lock rules (stage,
  semester started, wrong user, Engineering for non-staff, ToO for ANU-AAL).

### 3.8 Phase 2 preparation (TAC)

- `getCoverSheet` should have room for a `tac` block and an `isAdmin`/`role` flag, so the TAC pages can
  use the same reader.
- `getCoverSheets?semester=&stage=&allocinst=` (admin) for the TAC list. It replaces
  `TACTools/approvedList.php`.
- `deleteCoverSheet` and `submitCoverSheet` take `@admin_route`-style overrides for the TAC.
- Stable child-row IDs (3.4) are what `*_TAC` approvals hang off.

---

## 4. The React app

### Running

```bash
npm install
VITE_MOCK_API=1 npm run dev                     # mock API, no server needed (http://localhost:5173)
VITE_MOCK_API=1 VITE_MOCK_STAFF=1 npm run dev   # mock user is Keck staff (Engineering allowed)
npm run dev        # real API: /api/* is proxied to vm-suappserver (see vite.config.ts, KECK_COOKIE)
npm run build      # type-check + production build into dist/
npm run lint
make install       # rsync dist/ to /www/observers/coversheet/<version>
```

As in observing-request, the login cookie belongs to the keck.hawaii.edu hosts. To test against
the real API, start the dev server with `KECK_COOKIE='<cookie header>'`, and if the proxy reports
certificate errors use `NODE_EXTRA_CA_CERTS`.

**Mock API** (`src/api/mock_api.tsx`): it answers every route in section 3 from `localStorage`
(key `coversheet-mock-db`; delete it to start over), with a seeded submitted `2026B_U007` to copy
from. It follows the README's rules (locking at semester start, owner-only draft delete, KTN letters,
rename on AllocInst change, server-side contact details), so it doubles as an executable sketch of
the API. When the real routes exist, run without `VITE_MOCK_API` and nothing else changes: every
call goes through `apiRequest()` in `src/api/api_root.tsx`.

### Layout

```
src/
  config.tsx                    API URLs, login/homepage/KPF-CC/policy links, mock switch
  user.tsx                      loads userinfo; isStaff = email ends in @keck.hawaii.edu
  App.tsx                       ?semid=2027A_U012 opens a sheet, ?view=new starts one, no params = my cover sheets
  api/api_root.tsx              fetch wrapper (credentials, JSON body, {"success":"ERROR"} -> ApiError), userinfo, observer lookup, getSemester
  api/proposals_api.ts          types + wrappers for every route in 3.3 / 3.5 (the request/response contract)
  api/mock_api.tsx              in-browser mock of those routes
  api/semester_config.ts        getSemesterConfiguration response -> SemesterConfig (3.3)
  api/mock_semester_config.ts   sample getSemesterConfiguration responses for the mock
  coversheet/
    coversheet_page.tsx         loads getSemesterConfiguration + getCoverSheet, owns the MUI Stepper
    my_cover_sheets.tsx         landing page: getProgramIDs?type=coversheet, all semesters, with stage
    start_step.tsx              step 1: start (AllocInst, Engineering? for staff), copy a past sheet, change AllocInst, delete draft
    contact_step.tsx            steps 2-3: PI (defaults to the user; CIT priority) and collaborators
    observer_lookup.tsx         last-name lookup (schedule/getObserverInfo?last=)
    program_info_step.tsx       step 4: data access, title, summary (1000 chars), PP, program type
    details_step.tsx            step 5: picks the form below for the program type
    details/classical_form.tsx  instruments, P/A/X grid by moon period (availability colouring), dates to avoid
    details/cadence_form.tsx    twilight or cadence runs + summary
    details/specific_form.tsx   targets with date options + summary
    details/too_form.tsx        partner / institution hours, instruments
    details/engineering_form.tsx project support, data plan, previous status, dates
    targets_step.tsx            step 6 (Classical/Cadence only): priority targets
    review_step.tsx             step 7: Print / save as PDF, Submit, Set back to draft, Delete draft
    cover_sheet_view.tsx        read-only whole sheet (review page and printout), laid out like createPDF()
    coversheet_utils.ts         option lists, defaults and checks ported from share.inc / coversheet.inc
    form_parts.tsx, form_utils.ts  shared inputs, save bar, error messages
  print.css                     @media print: hides the app bar, stepper and buttons
```

- The stepper unlocks a step once every step before it has been saved (`getCoverSheet.completed`).
  Read-only sheets open on the review step and every step can be viewed.
- "Priority targets" is only shown for Classical and Cadence (and before a type is chosen).
- Lock state comes from `getCoverSheet.editable` / `lockReason`; the checks in
  `coversheet_utils.ts` only help the user, and the API must validate everything again.
- PDF: "Print / save as PDF" on the review step uses the browser's print dialog with `print.css`.
- The CIT PI **Priority** is `Primary`/`Secondary` (as in the PHP). It is sent with the PI contact
  and the API stores it in `ProgramInformation.Priority`.

---

## 5. Decisions

| Topic | Decision |
|---|---|
| Who may edit | Everyone on the coversheet: submitter, PI and COIs. Only the submitter and PI may submit, set back to draft or delete (3.1). |
| Semester config | Its own route, `getSemesterConfiguration?semester=`, which also carries instrument availability (3.3). |
| Engineering | Asked in step 1 (Keck staff only), which fixes the `E` semid. The program type can't move a sheet in or out of Engineering. |
| AllocInst | Can be changed after step 1 with `updateAllocInstitution`, which renames the semid (same number, new letter). |
| Priority targets | A separate step and route, `updateTargetList`. |
| Locking | Only when the semester starts, for now. Deadlines are stored but not enforced. The check lives in one function so it is easy to change. |
| Copy | In phase 1 (`copyCoverSheet`), from any of the user's past coversheets. |
| Drafts | Hidden from existing readers (`hide_drafts: true`, 3.2). Admins clean up abandoned drafts with the soft-delete `deleteCoverSheet`. |
| Submission email | Kept. Built later on a separate OperationAPIs branch (TODO below). |
| Deadline locking | Wanted, but later (TODO below). |

## 6. TODO (later)

- [ ] **Submission email** (separate `../OperationAPIs/` branch): replace the `notify_submission()`
  stub with the port of `sendEmailToProcmail()` (3.6). Still to decide on that branch: keep the PDF
  attachment (`fpdf2`) or send a link, and which archive address replaces
  `jmader@keck.hawaii.edu`.
- [ ] **Deadline locking**: in `cover_sheet_lock_reason()`, also lock after
  `SemesterConfig.deadlines[<AllocInst or ALL>]`. Decide whether admins and the TAC can bypass it.
  Show the deadline on step 1 and the review step.
- [ ] **PHP TACTools**: add the `Stage='submitted'` filter (or read from the view) until phase 2
  replaces them (3.2).
- [ ] **Proposals API routes** (section 3): until they exist the app only works with
  `VITE_MOCK_API=1`. `src/api/proposals_api.ts` is the request/response contract.
- [ ] **KOA info link**: `config.koa_info_url` points at a guess for where `PILogin/coversheet/KOA.html`
  is served. Check it.
- [ ] **Help text**: load `Instructions.html`, `Availability<semester>.html` and `CadenceExample.html`
  into `SemesterConfig` (`instructionsHtml`, `availabilityHtml`, `cadenceExampleHtml`) with the
  pcs_param_file conversion script.
