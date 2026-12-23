// In-browser stand-in for the Proposals API cover sheet routes (README.md section 3), enabled with
// VITE_MOCK_API=1. Data lives in localStorage; clear the "coversheet-mock-db" key to start over.
// It follows the README's rules (locking, permissions, KTN letters) closely enough to exercise the
// UI, but it is not a spec: the Python implementation is.
import { ApiError, Method, ObserverInfo, Params, UserInfo } from './api_root.tsx';
import {
    Contact, ContactType, CoverSheet, CoverSheetSummary, ProgramDetails, ProgramInformation,
    SemesterConfig, Stage, StatusEntry, Target,
} from './proposals_api.ts';
import { hstToday, getSemester } from '../date_utils.tsx';

const STORAGE_KEY = 'coversheet-mock-db'

// VITE_MOCK_STAFF=1 makes the mock user Keck staff (Engineering allowed).
const STAFF = import.meta.env.VITE_MOCK_STAFF === '1'

const USER: UserInfo = {
    Id: 9001, Title: 'Dr.', FirstName: 'Pat', LastName: 'Example', MiddleName: '',
    Email: STAFF ? 'pexample@keck.hawaii.edu' : 'pexample@example.edu', Phone: '808-555-0100',
    AllocInst: STAFF ? 'Keck' : 'UCSC', Affiliation: 'Example University', Category: 'Faculty/Professional Staff',
    admin: false, status: 'GOOD',
}

const OBSERVERS: (ObserverInfo & { Title: string, Category: string, Email: string })[] = [
    { Id: 9001, FirstName: USER.FirstName, LastName: USER.LastName, Affiliation: USER.Affiliation, AllocInst: USER.AllocInst, Title: 'Dr.', Category: 'Faculty/Professional Staff', Email: USER.Email },
    { Id: 9002, FirstName: 'Robin', LastName: 'Sample', Affiliation: 'Caltech', AllocInst: 'CIT', Title: 'Dr.', Category: 'PostDoc', Email: 'rsample@example.edu' },
    { Id: 9003, FirstName: 'Alex', LastName: 'Samuels', Affiliation: 'UH IfA', AllocInst: 'UH', Title: 'Mr.', Category: 'Graduate Student', Email: 'asamuels@example.edu' },
    { Id: 9004, FirstName: 'Jordan', LastName: 'Testa', Affiliation: 'UCLA', AllocInst: 'UCLA', Title: 'Professor', Category: 'Faculty/Professional Staff', Email: 'jtesta@example.edu' },
    { Id: 9005, FirstName: 'Casey', LastName: 'Tester', Affiliation: 'Swinburne', AllocInst: 'Swinburne', Title: 'Ms.', Category: 'Undergraduate Student', Email: 'ctester@example.edu' },
]

// From PILogin/coversheet/config/pcs_param_file_2027A.php
const MOON_PHASE = ['D', 'G-DL', 'B', 'G-DE', 'D', 'G-DL', 'B', 'G-DE', 'D', 'G-DL', 'B', 'G-DE', 'D', 'G-DL', 'B', 'G-DE', 'D', 'G-DL', 'B', 'G-DE', 'D', 'G-DL', 'B', 'G-DE', 'D']
const MOON_EPH = ['1-10 Feb', '11-14 Feb', '15-24 Feb', '25-28 Feb', '1-11 Mar', '12-15 Mar', '16-25 Mar', '26-30 Mar', '31 Mar - 9 Apr', '10-13 Apr', '14-24 Apr', '25-29 Apr', '30 Apr - 8 May', '9-13 May', '14-24 May', '25-29 May', '30 May - 7 Jun', '8-12 Jun', '13-23 Jun', '24-29 Jun', '30 Jun - 7 Jul', '8-12 Jul', '13-24 Jul', '25-28 Jul', '29-31 Jul']
const LST = ['08:45', '09:13', '09:41', '10:08', '10:38', '11:07', '11:35', '12:04', '12:34', '13:02', '13:31', '14:03', '14:30', '14:58', '15:29', '16:01', '16:29', '16:56', '17:28', '18:01', '18:29', '18:54', '19:28', '19:60', '20:13']

const SEMESTER_2027A: SemesterConfig = {
    semester: '2027A', previousSemester: '2026B', open: true, startDate: '2027-02-01', endDate: '2027-07-31',
    deadlines: { ALL: '2026-10-01' },
    allocInsts: { CIT: 'C', UCB: 'U', UCD: 'U', UCI: 'U', UCLA: 'U', UCR: 'U', UCSC: 'U', UCSB: 'U', UCSD: 'U', 'UC-lbnl': 'U', 'UC-llnl': 'U', UCM: 'U', UH: 'H', NASA: 'N', 'JWST-Joint': 'J', Keck: 'K', Subaru: 'S', Swinburne: 'W', 'Yale(CIT)': 'Y', 'ANU-AAL': 'Z', Northwestern: 'O', 'Notre Dame': 'D', NOIRLab: 'R' },
    instruments: { HIRESr: 'Hr', HIRESb: 'Hb', KPF: 'KPF', 'KPF-CC': 'KCC', 'LRIS-ADC': 'LA', 'LRISp-ADC': 'LpA', MOSFIRE: 'M', 'OSIRIS-NGS': 'O', 'OSIRIS-LGS': 'OL', DEIMOS: 'D', KCWI: 'K', NIRSPEC: 'NS', 'NIRC2-NGS': 'N2', 'NIRC2-LGS': 'N2L', 'SCALES-NGS': 'SL', 'SCALES-LGS': 'SL' },
    telescopes: {
        k1: ['HIRESr', 'HIRESb', 'KPF', 'KPF-CC', 'LRIS-ADC', 'LRISp-ADC', 'MOSFIRE', 'OSIRIS-NGS', 'OSIRIS-LGS'],
        k2: ['DEIMOS', 'KCWI', 'NIRSPEC', 'NIRC2-NGS', 'NIRC2-LGS', 'SCALES-NGS', 'SCALES-LGS'],
    },
    twilightInstruments: ['NIRC2-NGS', 'OSIRIS-NGS'],
    moonPeriods: MOON_PHASE.map((phase, i) => ({ phase, dates: MOON_EPH[i], lstMidnight: LST[i] })),
    programTypes: ['Classical', 'Cadence', 'Specific', 'ToO', 'Engineering'],
    defaultProprietaryPeriod: { default: 18, NASA: 12, 'JWST-Joint': 12 },
    instructionsHtml: '<p>(Mock) Instructions from config/Instructions.html go here.</p>',
    availabilityHtml: '<p>(Mock) Instrument availability and scheduling notes from config/Availability2027A.html go here.</p>',
    cadenceExampleHtml: '<p>(Mock) The cadence example from config/CadenceExample.html goes here.</p>',
}
const SEMESTER_2026B: SemesterConfig = {
    ...SEMESTER_2027A, semester: '2026B', previousSemester: '2026A', open: false,
    startDate: '2026-08-01', endDate: '2027-01-31', deadlines: { ALL: '2026-04-01' },
}
const SEMESTERS: Record<string, SemesterConfig> = { '2027A': SEMESTER_2027A, '2026B': SEMESTER_2026B }

// The real userinfo is always fetched from the server; this makes the mock act as that user.
// Call it before the first mock request, so a fresh database is seeded with this user's sheet.
export const setMockUser = (info: UserInfo) => {
    Object.assign(USER, info)
    OBSERVERS[0] = {
        Id: info.Id, FirstName: info.FirstName, LastName: info.LastName, Affiliation: info.Affiliation, AllocInst: info.AllocInst,
        Title: info.Title ?? '', Category: info.Category ?? '', Email: info.Email,
    }
}

interface StoredSheet {
    semid: string,
    stage: Stage,
    delFlag: 0 | 1,
    programInformation: ProgramInformation,
    pi: Contact | null,
    cois: Contact[],
    programDetails: ProgramDetails | null,
    targets: Target[],
    history: StatusEntry[],
    saved: { pi: boolean, cois: boolean, programInformation: boolean, programDetails: boolean, targets: boolean },
}

interface Db { counter: Record<string, number>, nextId: number, sheets: Record<string, StoredSheet> }

const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ')

const contactFor = (obsid: number, category?: string, extra: Partial<Contact> = {}): Contact => {
    const o = OBSERVERS.find((x) => x.Id === obsid)
    if (!o) throw new ApiError('OBSERVER_NOT_FOUND', String(obsid))
    return {
        ObsId: o.Id, Title: o.Title, FirstName: o.FirstName, MiddleName: '', LastName: o.LastName, Email: o.Email,
        Phone: '808-555-0100', Address: '123 Example St\nHilo, HI 96720', Category: category ?? o.Category, ...extra,
    }
}

// A submitted 2026B sheet, so copying and the read-only view can be tried straight away.
const seed = (): Db => {
    const semid = '2026B_U007'
    return {
        counter: { '2026B': 8, '2027A': 1 },
        nextId: 100,
        sheets: {
            [semid]: {
                semid, stage: 'submitted', delFlag: 0,
                programInformation: {
                    KTN: semid, AllocInst: 'UCSC', ProgramType: 'Classical', ProgramTitle: 'Example: spectroscopy of nearby galaxies',
                    ProgramSummary: 'A mock program used to try out the cover sheet form.', NightsToComplete: 1, ProprietaryPeriod: 18,
                    PPJustification: '', SpecialRequests: '', KoaAccess: 1, KpfAccess: 0, SubmitterId: USER.Id,
                },
                pi: { ...contactFor(USER.Id), ID: 1 },
                cois: [{ ...contactFor(9003, 'Graduate Student'), ID: 2 }],
                programDetails: {
                    type: 'Classical',
                    instruments: [{ ID: 3, Instrument: 'KCWI', Portion: 0.5, Blocks: 2, Total: 1, PAX: MOON_PHASE.map((p) => (p === 'D' ? 'P' : p === 'B' ? 'X' : 'A')) }],
                    avoidDates: [{ ID: 4, AvoidStartDate: '2026-12-20', AvoidEndDate: '2026-12-31' }],
                },
                targets: [{ ID: 5, Target: 'NGC 1234', RA: '03:12:45.0', DECL: '+12:34:56.0', Epoch: '2000', Priority: 1 }],
                history: [{ Status: 'created', ModificationTime: '2026-03-01 10:00:00', SubmitterID: USER.Id }, { Status: 'submitted', ModificationTime: '2026-03-20 10:00:00', SubmitterID: USER.Id }],
                saved: { pi: true, cois: true, programInformation: true, programDetails: true, targets: true },
            },
        },
    }
}

const load = (): Db => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
        try { return JSON.parse(raw) as Db } catch { /* fall through to a fresh database */ }
    }
    const db = seed()
    save(db)
    return db
}
const save = (db: Db) => localStorage.setItem(STORAGE_KEY, JSON.stringify(db))

const semidLetter = (semid: string) => semid.split('_')[1][0]
const semesterOf = (semid: string) => semid.split('_')[0]
const isEngineering = (semid: string) => semidLetter(semid) === 'E'
const semesterStarted = (semester: string) => getSemester(hstToday()) >= semester

const isSubmitter = (s: StoredSheet) => s.programInformation.SubmitterId === USER.Id
const isPi = (s: StoredSheet) => s.pi?.ObsId === USER.Id
const isCoi = (s: StoredSheet) => s.cois.some((c) => c.ObsId === USER.Id)

// Contributors (submitter, PI, COIs) may read, list and edit the sheet.
const isContributor = (s: StoredSheet) => isSubmitter(s) || isPi(s) || isCoi(s)
// Owners (submitter, PI) may also submit, set back to draft and delete.
const isOwner = (s: StoredSheet) => isSubmitter(s) || isPi(s)

const lockReason = (s: StoredSheet): string | null => {
    if (parseInt(semesterOf(s.semid).slice(0, 4), 10) < 2021) return 'OLD_FORMAT'
    if (semesterStarted(semesterOf(s.semid))) return 'SEMESTER_STARTED'
    if (!isContributor(s)) return 'NOT_AUTHORIZED'
    if (s.stage === 'submitted') return 'SUBMITTED'
    return null
}

const getSheet = (db: Db, semid: unknown): StoredSheet => {
    const s = typeof semid === 'string' ? db.sheets[semid] : undefined
    if (!s || s.delFlag) throw new ApiError('SEMID_NOT_FOUND', String(semid))
    if (!isContributor(s)) throw new ApiError('NOT_AUTHORIZED')
    return s
}

const editableSheet = (db: Db, semid: unknown): StoredSheet => {
    const s = getSheet(db, semid)
    const reason = lockReason(s)
    if (reason) throw new ApiError('NOT_EDITABLE', reason)
    return s
}

const addStatus = (s: StoredSheet, status: string) => s.history.push({ Status: status, ModificationTime: now(), SubmitterID: USER.Id })

// Keep IDs of rows sent back with one, give new rows a fresh ID (README 3.4).
const withIds = <T extends { ID?: number }>(db: Db, rows: T[]): T[] => rows.map((r) => (r.ID ? r : { ...r, ID: db.nextId++ }))

const nextKtn = (db: Db, semester: string): number => {
    const n = db.counter[semester] ?? 1
    db.counter[semester] = n + 1
    return n
}

const buildSemid = (semester: string, letter: string, num: number) => `${semester}_${letter}${String(num).padStart(3, '0')}`

const toCoverSheet = (s: StoredSheet): CoverSheet => {
    const reason = lockReason(s)
    const started = semesterStarted(semesterOf(s.semid))
    return {
        semid: s.semid, semester: semesterOf(s.semid), stage: s.stage, editable: reason === null, lockReason: reason,
        permissions: {
            canEdit: reason === null,
            canDelete: isOwner(s) && s.stage === 'draft' && !started,
            canChangeStage: isOwner(s) && !started,
        },
        completed: s.saved,
        programInformation: s.programInformation, pi: s.pi, cois: s.cois, programDetails: s.programDetails,
        targets: s.targets, history: s.history,
    }
}

const cfgFor = (semester: string): SemesterConfig => {
    const cfg = SEMESTERS[semester]
    if (!cfg) throw new ApiError('SEMESTER_NOT_FOUND', semester)
    return cfg
}

const handlers: Record<string, (params: Params, body: Record<string, unknown>) => unknown> = {
    'GET /api/schedule/getObserverInfo': (params) => {
        const last = String(params.last ?? '').toLowerCase()
        return OBSERVERS.filter((o) => o.LastName.toLowerCase().startsWith(last))
            .map(({ Id, FirstName, LastName, Affiliation, AllocInst }) => ({ Id, FirstName, LastName, Affiliation, AllocInst }))
    },

    'GET /api/schedule/getSemester': (params) => ({ semester: getSemester(String(params.date)) }),

    'GET /api/proposals/getSemesterConfig': (params) => cfgFor(params.semester ? String(params.semester) : '2027A'),

    'GET /api/proposals/getProgramIDs': (params) => {
        const db = load()
        const programs: CoverSheetSummary[] = Object.values(db.sheets)
            .filter((s) => !s.delFlag && isContributor(s))
            .filter((s) => !params.semester || semesterOf(s.semid) === params.semester)
            .sort((a, b) => b.semid.localeCompare(a.semid))
            .map((s) => ({
                KTN: s.semid, semid: s.semid, AllocInst: s.programInformation.AllocInst, ProgramType: s.programInformation.ProgramType,
                ProgramTitle: s.programInformation.ProgramTitle, Stage: s.stage,
            }))
        return { success: 'SUCCESS', obsid: USER.Id, num: programs.length, programs }
    },

    'GET /api/proposals/getCoverSheet': (params) => toCoverSheet(getSheet(load(), params.semid)),

    'POST /api/proposals/startCoverSheet': (_params, body) => {
        const db = load()
        const semester = String(body.semester)
        const allocinst = String(body.allocinst)
        const cfg = cfgFor(semester)
        if (!cfg.open || semesterStarted(semester)) throw new ApiError('SEMESTER_CLOSED', semester)
        if (!(allocinst in cfg.allocInsts)) throw new ApiError('INVALID_ALLOCINST', allocinst)
        const engineering = body.engineering === true
        if (engineering && !USER.Email.endsWith('@keck.hawaii.edu')) throw new ApiError('NOT_AUTHORIZED', 'Engineering programs are for Keck staff')
        const semid = buildSemid(semester, engineering ? 'E' : cfg.allocInsts[allocinst], nextKtn(db, semester))
        db.sheets[semid] = {
            semid, stage: 'draft', delFlag: 0,
            programInformation: {
                KTN: semid, AllocInst: allocinst, ProgramType: engineering ? 'Engineering' : null, ProgramTitle: '', ProgramSummary: '',
                NightsToComplete: null, ProprietaryPeriod: cfg.defaultProprietaryPeriod[allocinst] ?? cfg.defaultProprietaryPeriod.default,
                PPJustification: '', SpecialRequests: '', KoaAccess: 0, KpfAccess: 0, SubmitterId: USER.Id,
            },
            pi: null, cois: [], programDetails: null, targets: [], history: [],
            saved: { pi: false, cois: false, programInformation: false, programDetails: false, targets: false },
        }
        addStatus(db.sheets[semid], 'created')
        save(db)
        return { success: 'SUCCESS', semid }
    },

    'POST /api/proposals/copyCoverSheet': (_params, body) => {
        const db = load()
        const src = getSheet(db, body.semid)
        const semester = String(body.semester)
        const cfg = cfgFor(semester)
        if (!cfg.open || semesterStarted(semester)) throw new ApiError('SEMESTER_CLOSED', semester)
        const allocinst = body.allocinst ? String(body.allocinst) : src.programInformation.AllocInst
        if (!(allocinst in cfg.allocInsts)) throw new ApiError('INVALID_ALLOCINST', allocinst)
        const engineering = src.programInformation.ProgramType === 'Engineering'
        const semid = buildSemid(semester, engineering ? 'E' : cfg.allocInsts[allocinst], nextKtn(db, semester))
        const warnings: string[] = []
        const fresh = <T extends { ID?: number }>(rows: T[]): T[] => rows.map((r) => ({ ...r, ID: db.nextId++ }))
        // Dates and PAX belong to the old semester, so they are cleared (README copyCoverSheet details).
        let details: ProgramDetails | null = src.programDetails ? JSON.parse(JSON.stringify(src.programDetails)) : null
        if (details?.type === 'Classical') details = { ...details, instruments: fresh(details.instruments.map((r) => ({ ...r, PAX: cfg.moonPeriods.map(() => '-' as const) }))), avoidDates: [] }
        if (details?.type === 'Cadence') details = { ...details, runs: fresh(details.runs.map((r) => ({ ...r, Date: '' }))) }
        if (details?.type === 'Specific') details = { ...details, targets: fresh(details.targets.map((t) => ({ ...t, dates: fresh(t.dates.map((d) => ({ ...d, Date: '' }))) }))) }
        if (details?.type === 'Engineering') details = { ...details, runs: fresh(details.runs.map((r) => ({ ...r, Date: '' }))) }
        if (details) warnings.push('Dates (and Classical P/A/X preferences) were not copied: enter them for the new semester.')
        const pp = src.programInformation.ProprietaryPeriod
        db.sheets[semid] = {
            semid, stage: 'draft', delFlag: 0,
            programInformation: {
                ...src.programInformation, KTN: semid, AllocInst: allocinst, SubmitterId: USER.Id,
                ProprietaryPeriod: (allocinst === 'NASA' || allocinst === 'JWST-Joint') && pp === 18 ? 12 : pp,
            },
            pi: src.pi ? { ...src.pi, ID: db.nextId++ } : null,
            cois: fresh(src.cois),
            programDetails: details,
            targets: fresh(src.targets),
            history: [],
            saved: { ...src.saved, programDetails: false },
        }
        addStatus(db.sheets[semid], `copied from ${src.semid}`)
        save(db)
        return { success: 'SUCCESS', semid, warnings }
    },

    'POST /api/proposals/updateAllocInst': (_params, body) => {
        const db = load()
        const s = editableSheet(db, body.semid)
        const cfg = cfgFor(semesterOf(s.semid))
        const allocinst = String(body.allocinst)
        if (!(allocinst in cfg.allocInsts)) throw new ApiError('INVALID_ALLOCINST', allocinst)
        const oldDefault = cfg.defaultProprietaryPeriod[s.programInformation.AllocInst] ?? cfg.defaultProprietaryPeriod.default
        if (s.programInformation.ProprietaryPeriod === oldDefault) {
            s.programInformation.ProprietaryPeriod = cfg.defaultProprietaryPeriod[allocinst] ?? cfg.defaultProprietaryPeriod.default
        }
        s.programInformation.AllocInst = allocinst
        let semid = s.semid
        if (!isEngineering(s.semid)) {
            const [sem, code] = s.semid.split('_')
            const newSemid = `${sem}_${cfg.allocInsts[allocinst]}${code.slice(1)}`
            if (newSemid !== s.semid) {
                if (db.sheets[newSemid]) throw new ApiError('SEMID_EXISTS', newSemid)
                delete db.sheets[s.semid]
                addStatus(s, `was ${s.semid}`)
                s.semid = newSemid
                s.programInformation.KTN = newSemid
                db.sheets[newSemid] = s
                semid = newSemid
            }
        }
        save(db)
        return { success: 'SUCCESS', semid }
    },

    'POST /api/proposals/updateContactInformation': (_params, body) => {
        const db = load()
        const s = editableSheet(db, body.semid)
        const type = body.type as ContactType
        const contacts = (body.contacts ?? []) as Contact[]
        // Names and contact details always come from the observers table, never from the client.
        const rows = contacts.map((c) => ({ ...contactFor(c.ObsId, c.Category, { Priority: c.Priority ?? null }), ID: c.ID }))
        if (type === 'PI') {
            if (rows.length !== 1) throw new ApiError('INVALID_INPUT', 'exactly one PI')
            s.pi = withIds(db, rows)[0]
            s.cois = s.cois.filter((c) => c.ObsId !== s.pi?.ObsId)
            s.saved.pi = true
        }
        else {
            if (new Set(rows.map((r) => r.ObsId)).size !== rows.length) throw new ApiError('INVALID_INPUT', 'duplicate collaborator')
            if (rows.some((r) => r.ObsId === s.pi?.ObsId)) throw new ApiError('INVALID_INPUT', 'the PI is not a collaborator')
            s.cois = withIds(db, rows)
            s.saved.cois = true
        }
        addStatus(s, 'updated')
        save(db)
        return { success: 'SUCCESS' }
    },

    'POST /api/proposals/updateProgramInformation': (_params, body) => {
        const db = load()
        const s = editableSheet(db, body.semid)
        const info = body.info as ProgramInformation
        if ((info.ProgramType === 'Engineering') !== isEngineering(s.semid)) throw new ApiError('TYPE_NOT_ALLOWED', String(info.ProgramType))
        if (info.ProgramType === 'ToO' && s.programInformation.AllocInst === 'ANU-AAL') throw new ApiError('TYPE_NOT_ALLOWED', 'ToO')
        if (info.ProgramType !== s.programInformation.ProgramType) {
            // A new type makes the old details (and maybe the target list) meaningless.
            s.programDetails = null
            s.saved.programDetails = false
            if (info.ProgramType !== 'Classical' && info.ProgramType !== 'Cadence') {
                s.targets = []
                s.saved.targets = false
            }
        }
        s.programInformation = { ...s.programInformation, ...info, KTN: s.semid, AllocInst: s.programInformation.AllocInst, SubmitterId: s.programInformation.SubmitterId }
        s.saved.programInformation = true
        addStatus(s, 'updated')
        save(db)
        return { success: 'SUCCESS' }
    },

    'POST /api/proposals/updateProgramDetails': (_params, body) => {
        const db = load()
        const s = editableSheet(db, body.semid)
        if (body.programType !== s.programInformation.ProgramType) throw new ApiError('TYPE_MISMATCH', String(body.programType))
        const details = { ...(body.details as object), type: body.programType } as ProgramDetails
        if (details.type === 'Classical') { details.instruments = withIds(db, details.instruments); details.avoidDates = withIds(db, details.avoidDates) }
        if (details.type === 'Cadence' || details.type === 'Engineering') details.runs = withIds(db, details.runs as { ID?: number }[]) as never
        if (details.type === 'Specific') details.targets = withIds(db, details.targets).map((t) => ({ ...t, dates: withIds(db, t.dates) }))
        s.programDetails = details
        s.saved.programDetails = true
        addStatus(s, 'updated')
        save(db)
        const kpfcc = details.type === 'Classical' ? details.instruments.some((i) => i.Instrument === 'KPF-CC')
            : details.type === 'Specific' ? details.targets.some((t) => t.Instrument === 'KPF-CC') : false
        return { success: 'SUCCESS', kpfcc }
    },

    'POST /api/proposals/updateTargetList': (_params, body) => {
        const db = load()
        const s = editableSheet(db, body.semid)
        s.targets = withIds(db, (body.targets ?? []) as Target[])
        s.saved.targets = true
        addStatus(s, 'updated')
        save(db)
        return { success: 'SUCCESS' }
    },

    'POST /api/proposals/submitCoverSheet': (_params, body) => {
        const db = load()
        const s = getSheet(db, body.semid)
        const stage = body.stage as Stage
        if (!isOwner(s)) throw new ApiError('NOT_AUTHORIZED', 'only the submitter or the PI may submit or reopen a cover sheet')
        if (semesterStarted(semesterOf(s.semid))) throw new ApiError('NOT_EDITABLE', 'SEMESTER_STARTED')
        if (stage === 'submitted') {
            const missing = Object.entries(s.saved)
                .filter(([key, done]) => !done && !(key === 'targets' && s.programInformation.ProgramType !== 'Classical' && s.programInformation.ProgramType !== 'Cadence'))
                .map(([key]) => key)
            if (missing.length) throw new ApiError('INCOMPLETE', missing.join(', '))
        }
        s.stage = stage
        addStatus(s, stage === 'submitted' ? 'submitted' : 'draft')
        save(db)
        return { success: 'SUCCESS' }
    },

    'DELETE /api/proposals/deleteCoverSheet': (params) => {
        const db = load()
        const s = getSheet(db, params.semid)
        if (!isOwner(s) || s.stage !== 'draft' || semesterStarted(semesterOf(s.semid))) throw new ApiError('NOT_AUTHORIZED', 'owners may delete their own drafts before the semester starts')
        s.delFlag = 1
        addStatus(s, `deleted by ${USER.Id}`)
        save(db)
        return { success: 'SUCCESS' }
    },

    'GET /api/proposals/getInstrumentAvailability': (params) => {
        const cfg = cfgFor(String(params.semester))
        // Pretend LRIS is away for a few periods, so the PAX colouring shows up.
        const away = String(params.instrument).startsWith('LRIS') ? [4, 5, 6] : []
        return { success: 'SUCCESS', available: cfg.moonPeriods.map((_, i) => !away.includes(i)) }
    },
}

export const mockRequest = async <T,>(method: Method, url: string, params: Params, body: unknown): Promise<T> => {
    // A little latency, so loading states are visible.
    await new Promise((resolve) => setTimeout(resolve, 150))
    const handler = handlers[`${method} ${url}`]
    if (!handler) throw new Error(`Mock API: no handler for ${method} ${url}`)
    const result = handler(params, (body ?? {}) as Record<string, unknown>)
    // Copy, so callers can't change the stored data by mutating what they get back.
    return JSON.parse(JSON.stringify(result)) as T
}
