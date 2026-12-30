// Turns the Proposals API's getCoverSheet response into the CoverSheet the forms use.
// As deployed (Dec 2026) the sheet holds its tables' rows, under the table names:
//   {"success": "SUCCESS", "semid": "2027A_K091", "coversheet": {"ProgramInformation": {...},
//    "ContactInformation": [...], "ClassicalInformation": [...], "TargetList": [...]}}
// Sections are read under their table name or the README's camelCase name; anything missing is
// derived here: stage, lock reason and permissions from ProgramInformation and the user, and the
// stepper's "completed" flags from the data. The server still enforces every rule.
import { getSemester, hstToday } from '../date_utils.tsx';
import { usesTargetList } from '../coversheet/coversheet_utils.ts';
import {
    AvoidDate, ClassicalInstrument, Contact, CoverSheet, fromDetailsPayload, paxFromString, ProgramDetails, ProgramDetailsPayload,
    ProgramInformation, ProgramType, Stage, StatusEntry, Target,
} from './proposals_api.ts';

type Raw = Record<string, unknown>

// `{ProgramInformation: ...}` or `{programInformation: ...}`
const section = <T,>(raw: Raw, ...names: string[]): T | undefined => {
    for (const n of names) if (raw[n] !== undefined && raw[n] !== null) return raw[n] as T
    return undefined
}

// The table row has NULLs and extra columns (DelFlag, ModificationTime, Stage, Priority).
const toProgramInformation = (row: Raw, semid: string): ProgramInformation => ({
    KTN: String(row.KTN ?? semid),
    AllocInst: String(row.AllocInst ?? ''),
    ProgramType: (row.ProgramType as ProgramInformation['ProgramType']) ?? null,
    ProgramTitle: String(row.ProgramTitle ?? ''),
    ProgramSummary: String(row.ProgramSummary ?? ''),
    NightsToComplete: (row.NightsToComplete as number | null) ?? null,
    ProprietaryPeriod: (row.ProprietaryPeriod as number | null) ?? null,
    PPJustification: String(row.PPJustification ?? ''),
    SpecialRequests: String(row.SpecialRequests ?? ''),
    KoaAccess: row.KoaAccess ? 1 : 0,
    KpfAccess: row.KpfAccess ? 1 : 0,
    SubmitterId: Number(row.SubmitterId ?? 0),
})

// The PI and COIs, from `pi`/`cois` or one ContactInformation list with a Type column.
const contacts = (raw: Raw): { pi: Contact | null, cois: Contact[] } => {
    const pi = section<Contact>(raw, 'pi', 'PI')
    const cois = section<Contact[]>(raw, 'cois', 'COI', 'COIs')
    const rows = live(section<(Contact & { Type?: string })[]>(raw, 'ContactInformation', 'contactInformation'))
    return {
        pi: pi ?? rows.find((r) => r.Type === 'PI') ?? null,
        cois: cois ?? rows.filter((r) => r.Type === 'COI'),
    }
}

const semesterStarted = (semester: string) => getSemester(hstToday()) >= semester

// Table rows carry DelFlag; soft-deleted rows are not part of the sheet.
const live = <T,>(rows: T[] | undefined): T[] => (rows ?? []).filter((r) => !(r as Raw).DelFlag)

const num = (v: unknown, fallback = 0): number => {
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? '')) // Total comes as "1.00 nights"
    return Number.isFinite(n) ? n : fallback
}

// ClassicalInformation rows (+ DatesToAvoid), as getCoverSheet sends them:
//   {"ID": 16449, "Instrument": "KCWI", "Portion": 1.0, "Blocks": 1, "Total": "1", "PAX": "P:-:A:X:...",
//    "Type": "proposed", "KTN": ..., "DelFlag": 0, "ModificationTime": ...}
// Only the form's columns are kept, so the extra ones aren't sent back on save. Rows whose Type is
// not "proposed" (TAC allocations, if they ever appear here) are left out.
const classicalFromTables = (raw: Raw): ProgramDetails | null => {
    const rows = live(section<Raw[]>(raw, 'ClassicalInformation'))
        .filter((r) => r.Type === undefined || r.Type === null || r.Type === 'proposed')
    const dates = live(section<Raw[]>(raw, 'DatesToAvoid'))
    if (!rows.length && !dates.length) return null
    const instruments: ClassicalInstrument[] = rows.map((r) => {
        const Portion = num(r.Portion)
        const Blocks = num(r.Blocks)
        return {
            ID: r.ID as number | undefined,
            Instrument: String(r.Instrument ?? ''),
            Portion,
            Blocks,
            Total: num(r.Total, Portion * Blocks),
            PAX: paxFromString(r.PAX as string),
        }
    })
    const avoidDates: AvoidDate[] = dates.map((d) => ({
        ID: d.ID as number | undefined,
        AvoidStartDate: String(d.AvoidStartDate ?? ''),
        AvoidEndDate: String(d.AvoidEndDate ?? ''),
    }))
    return { type: 'Classical', instruments, avoidDates }
}

// Details sent as table rows, by program type. Only Classical's tables have been seen so far.
const detailsFromTables = (raw: Raw, type: ProgramType | null): ProgramDetails | null => {
    if (type === 'Classical') return classicalFromTables(raw)
    return null
}

// `response` is the whole getCoverSheet body; `obsid` is the logged in user.
export const toCoverSheet = (response: Raw, obsid: number): CoverSheet => {
    const raw = (response.coversheet ?? response) as Raw
    const semid = String(raw.semid ?? response.semid ?? '')
    const semester = String(raw.semester ?? semid.split('_')[0])
    const infoRow = section<Raw>(raw, 'programInformation', 'ProgramInformation') ?? {}
    const programInformation = toProgramInformation(infoRow, semid)
    const { pi, cois } = contacts(raw)
    // Either the forms' shape ({type, ...}) or updateProgramDetails' ({programType, data}).
    const rawDetails = section<ProgramDetails | ProgramDetailsPayload>(raw, 'programDetails', 'ProgramDetails')
    const programDetails = rawDetails
        ? ('data' in rawDetails ? fromDetailsPayload(rawDetails) : rawDetails as ProgramDetails)
        : detailsFromTables(raw, programInformation.ProgramType)
    const targets = live(section<Target[]>(raw, 'targets', 'TargetList'))
    const history = section<StatusEntry[]>(raw, 'history', 'Status') ?? []
    const stage = (section<Stage>(raw, 'stage') ?? infoRow.Stage ?? 'draft') as Stage

    // The same rules as the mock (README 3.1), used only when the server doesn't send them.
    // Compared as numbers: userinfo and the tables don't agree on number vs string ids.
    const me = Number(obsid)
    const isOwner = Number(programInformation.SubmitterId) === me || Number(pi?.ObsId) === me
    const isContributor = isOwner || cois.some((c) => Number(c.ObsId) === me)
    const started = semesterStarted(semester)
    const derivedLock = parseInt(semester.slice(0, 4), 10) < 2021 ? 'OLD_FORMAT'
        : started ? 'SEMESTER_STARTED'
        : !isContributor ? 'NOT_AUTHORIZED'
        : stage === 'submitted' ? 'SUBMITTED'
        : null
    const lockReason = raw.lockReason !== undefined ? (raw.lockReason as string | null) : derivedLock
    const editable = typeof raw.editable === 'boolean' ? raw.editable : lockReason === null

    const p = programInformation
    return {
        semid,
        semester,
        stage,
        editable,
        lockReason,
        permissions: (raw.permissions as CoverSheet['permissions']) ?? {
            canEdit: editable,
            canDelete: isOwner && stage === 'draft' && !started,
            canChangeStage: isOwner && !started,
        },
        completed: (raw.completed as CoverSheet['completed']) ?? {
            pi: pi !== null,
            cois: pi !== null, // COIs are optional; the step counts as done once there is a PI
            programInformation: !!(p.ProgramTitle && p.ProgramSummary && p.ProgramType && p.ProprietaryPeriod !== null),
            programDetails: programDetails !== null,
            targets: targets.length > 0 || (p.ProgramType !== null && !usesTargetList(p.ProgramType)),
        },
        programInformation,
        pi,
        cois,
        programDetails,
        targets,
        history,
    }
}
