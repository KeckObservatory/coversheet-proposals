// Option lists, defaults and checks ported from PILogin/coversheet/share.inc and coversheet.inc.
// The checks only help the user: the API validates everything again.
import { config } from '../config.tsx';
import {
    AvoidDate, CadenceRun, ClassicalInstrument, Contact, CoverSheet, PAX, ProgramDetails,
    ProgramInformationInput, ProgramType, SemesterConfig, SpecificDate, SpecificTarget, Target,
} from '../api/proposals_api.ts';

export const TITLES = ['Dr.', 'Professor', 'Miss.', 'Mrs.', 'Mr.', 'Ms.']

export const CIT_PRIORITIES = ['Primary', 'Secondary']

export const CATEGORIES = ['Faculty/Professional Staff', 'PostDoc', 'Graduate Student', 'Undergraduate Student', 'Other']

export const PROGRAM_TYPE_DESCRIPTIONS: Record<ProgramType, string> = {
    Classical: 'A program requesting time that is flexible in scheduling',
    Cadence: 'A program requesting observations repeated over time, including twilight cadence',
    Specific: 'A program requiring specific dates or prioritized specific date options',
    ToO: 'A program that can interrupt other programs to access an event',
    Engineering: 'An engineering proposal request',
}

// Program types that link to a policy document (proposalType.php).
export const POLICY_TYPES: ProgramType[] = ['Cadence', 'ToO']

export interface Option<T> { label: string, value: T }

export const NIGHT_PORTIONS: Option<number>[] = [
    { label: '1/4 night', value: 0.25 },
    { label: '1/2 night', value: 0.5 },
    { label: '3/4 night', value: 0.75 },
    { label: '1 night', value: 1 },
]

// Cadence "Time Requested" also offers 1 hour.
export const CADENCE_TIMES: Option<number>[] = [...NIGHT_PORTIONS, { label: '1 hour', value: 0.1 }]

export const PAX_VALUES: PAX[] = ['-', 'P', 'A', 'X']
export const PAX_LABELS: Record<PAX, string> = { '-': 'not set', P: 'preferred', A: 'acceptable', X: 'cannot observe' }

export const QUARTERS: Option<number>[] = [
    { label: '1st', value: 1 }, { label: '2nd', value: 2 }, { label: '3rd', value: 3 }, { label: '4th', value: 4 },
]

export const range = (from: number, to: number, step = 1): number[] => {
    const out: number[] = []
    for (let v = from; v <= to + 1e-9; v += step) out.push(Math.round(v * 100) / 100)
    return out
}

export const BLOCKS = range(1, 15)
export const NIGHTS = range(1, 10)
export const DAY_RANGES = range(0, 10)
export const PRIORITIES = range(1, 10)
export const TOO_HOURS = range(0, 20)
export const ENG_HOURS = range(1, 12, 0.5)
export const ENG_TYPES = ['Instrument', 'Telescope']
// Engineering can also be requested on these, besides the semester's instruments.
export const ENG_EXTRA_INSTRUMENTS = ['PCS1', 'PCS2', 'SSC1', 'SSC2']

export const SUMMARY_MAX = 1000
export const TWILIGHT_PORTION = 4
export const KPFCC = 'KPF-CC'

// 0.25 -> "1/4 night", as convertTimeFloatToStr() does.
export const timeLabel = (value: number | null | undefined): string => {
    if (value === null || value === undefined) return ''
    if (Math.abs(value - 0.1) < 1e-6) return '1 hour'
    if (Math.abs(value - 0.2) < 1e-6) return '2 hours'
    const match = NIGHT_PORTIONS.find((p) => Math.abs(p.value - value) < 1e-6)
    return match ? match.label : String(value)
}

export const nightsLabel = (nights: number): string => `${Math.round(nights * 100) / 100} night${nights === 1 ? '' : 's'}`

export const quartersLabel = (quarters: number[]): string => {
    return quarters.length ? quarters.map((q) => `Q${q}`).join(' ') : 'any'
}

export const isStaffEmail = (email?: string): boolean => {
    return (email ?? '').trim().toLowerCase().endsWith(config.staff_email_domain)
}

// "2027A_E012" -> engineering. The letter after the underscore is fixed by step 1.
export const isEngineeringSemid = (semid: string): boolean => semid.split('_')[1]?.startsWith('E') ?? false

export const semesterOf = (semid: string): string => semid.split('_')[0]

// Cover sheets before 2021 used the old contact format and are read only (isOldFormatKtn()).
export const OLD_FORMAT_YEAR = 2021
export const isOldFormat = (semid: string): boolean => parseInt(semesterOf(semid).slice(0, 4), 10) < OLD_FORMAT_YEAR

export const defaultProprietaryPeriod = (cfg: SemesterConfig, allocInst: string): number => {
    return cfg.defaultProprietaryPeriod[allocInst] ?? cfg.defaultProprietaryPeriod.default ?? 18
}

// Semester instruments, without KPF-CC for program types that can't use it (Cadence, as in the PHP).
export const instrumentOptions = (cfg: SemesterConfig, type: ProgramType): string[] => {
    const names = Object.keys(cfg.instruments)
    if (type === 'Cadence') return names.filter((i) => i !== KPFCC)
    if (type === 'Engineering') return [...names, ...ENG_EXTRA_INSTRUMENTS]
    return names
}

// "LRISp-ADC" -> "LRISp", "NIRC2-NGS+NIRSPEC" -> "NIRC2": the name getActiveInstruments uses.
export const instrumentBase = (instrument: string): string => instrument.split(/[-+]/)[0]

// ToO programs can't use the NIRC2 pupil modes (NIRC2p...), NIRC2 with NIRSPEC, or KPF-CC.
export const tooExcluded = (instrument: string): boolean => instrument.startsWith('NIRC2p') || instrument.includes('+NIRSPEC') || instrument === KPFCC

// ToO instruments: the semester's Keck instruments whose base name is active, less the excluded
// modes. `active` is getActiveInstruments' list; without it (the route failed), the semester's k1
// and k2 instruments are used instead.
export const tooInstrumentOptions = (cfg: SemesterConfig, active?: string[]): string[] => {
    const keck = [...(cfg.telescopes.k1 ?? []), ...(cfg.telescopes.k2 ?? [])]
    return Object.keys(cfg.instruments)
        .filter((i) => (active ? active.includes(instrumentBase(i)) : keck.includes(i)))
        .filter((i) => !tooExcluded(i))
}

export const telescopeOf = (cfg: SemesterConfig, instrument: string): string => {
    return Object.entries(cfg.telescopes).find(([, list]) => list.includes(instrument))?.[0] ?? ''
}

// Per moon period, false when one of the instrument's unavailable ranges overlaps it. Periods whose
// dates couldn't be read count as available.
export const instrumentAvailability = (cfg: SemesterConfig, instrument: string): boolean[] => {
    const ranges = cfg.instrumentNotAvailable[instrument] ?? []
    return cfg.moonPeriods.map((m) => !(m.start && m.end && ranges.some((r) => r.start <= m.end! && r.end >= m.start!)))
}

export const withinSemester = (cfg: SemesterConfig, date: string): boolean => date >= cfg.startDate && date <= cfg.endDate

// ---------------------------------------------------------------- blank rows

export const emptyClassicalInstrument = (cfg: SemesterConfig): ClassicalInstrument => ({
    Instrument: '', Portion: 1, Blocks: 1, Total: 1, PAX: cfg.moonPeriods.map(() => '-' as PAX),
})
export const emptyAvoidDate = (): AvoidDate => ({ AvoidStartDate: '', AvoidEndDate: '' })
export const emptyCadenceRun = (): CadenceRun => ({ Instrument: '', Date: '', DayRange: 0, Time: 1, Portion: [], Nights: 1 })
export const emptySpecificDate = (priority = 1): SpecificDate => ({ Date: '', Portion: [], Priority: priority })
export const emptySpecificTarget = (): SpecificTarget => ({
    Target: '', RA: '', DECL: '', Epoch: '2000', Instrument: '', Time: 1, Nights: 1, dates: [emptySpecificDate()],
})
export const emptyTarget = (priority = 1): Target => ({ Target: '', RA: '', DECL: '', Epoch: '2000', Priority: priority })

export const emptyDetails = (type: ProgramType, cfg: SemesterConfig): ProgramDetails => {
    switch (type) {
        case 'Classical': return { type, instruments: [emptyClassicalInstrument(cfg)], avoidDates: [] }
        case 'Cadence': return { type, Twilight: 'No', twilightInstruments: [], runs: [emptyCadenceRun()] }
        case 'Specific': return { type, targets: [emptySpecificTarget()] }
        case 'ToO': return { type, tooHoursPartner: 0, tooHoursInstitution: 0, tooInstrument: [] }
        case 'Engineering': return {
            type, runs: [{ Date: '', Instrument: '', Hours: 1, EngType: 'Instrument' }],
            addition: { ProjectSupport: 0, Project: '', DataPlan: '', PreviousStatus: '' },
        }
    }
}

// ---------------------------------------------------------------- which steps apply

// Priority targets are entered for Classical and Cadence. Classical needs none when the only
// instrument is KPF-CC (its targets go to the KPF-CC target submission page).
export const usesTargetList = (type: ProgramType | null): boolean => type === 'Classical' || type === 'Cadence'

export const targetsRequired = (details: ProgramDetails | null): boolean => {
    if (!details) return false
    if (details.type === 'Cadence') return true
    if (details.type === 'Classical') return details.instruments.some((i) => i.Instrument && i.Instrument !== KPFCC)
    return false
}

export const usesKpfcc = (details: ProgramDetails | null): boolean => {
    if (!details) return false
    if (details.type === 'Classical') return details.instruments.some((i) => i.Instrument === KPFCC)
    if (details.type === 'Specific') return details.targets.some((t) => t.Instrument === KPFCC)
    return false
}

// ---------------------------------------------------------------- checks

const RA_DEC = /[0-9]{2}:[0-9]{2}:[0-9]{2}/ // checkTargetInfo() in coversheet.js
const EPOCH = /^[0-9]{4}/

export const checkCoordinates = (label: string, t: { RA: string, DECL: string, Epoch: string }): string[] => {
    const errors: string[] = []
    if (!RA_DEC.test(t.RA)) errors.push(`${label}: RA must look like hh:mm:ss.ss`)
    if (!RA_DEC.test(t.DECL)) errors.push(`${label}: DEC must look like +dd:mm:ss.ss`)
    if (!EPOCH.test(t.Epoch)) errors.push(`${label}: Epoch must be a year, e.g. 2000`)
    return errors
}

export const checkPi = (pi: Contact | null, allocInst: string): string[] => {
    if (!pi) return ['Choose a Principal Investigator']
    const errors: string[] = []
    if (!pi.Category) errors.push('PI category is required')
    if (allocInst === 'CIT' && !pi.Priority) errors.push('Caltech programs need a PI priority')
    return errors
}

export const checkCois = (cois: Contact[], pi: Contact | null): string[] => {
    const errors: string[] = []
    cois.forEach((c, i) => {
        if (!c.Category) errors.push(`Collaborator ${i + 1} (${c.FirstName} ${c.LastName}): category is required`)
        if (pi && c.ObsId === pi.ObsId) errors.push(`${c.FirstName} ${c.LastName} is already the PI`)
    })
    return errors
}

export const checkProgramInformation = (info: ProgramInformationInput, allocInst: string, semid: string): string[] => {
    const errors: string[] = []
    if (!info.ProgramTitle.trim()) errors.push('Title is required')
    if (!info.ProgramSummary.trim()) errors.push('Program summary is required')
    if (info.ProgramSummary.length > SUMMARY_MAX) errors.push(`Program summary must be under ${SUMMARY_MAX} characters`)
    if (!info.ProgramType) errors.push('Choose a program type')
    if (info.ProgramType === 'Engineering' && !isEngineeringSemid(semid)) errors.push('Only engineering cover sheets can be Engineering programs')
    if (info.ProgramType && info.ProgramType !== 'Engineering' && isEngineeringSemid(semid)) errors.push('Engineering cover sheets must be Engineering programs')
    if (info.ProgramType === 'ToO' && allocInst === 'ANU-AAL') errors.push('ANU-AAL applicants are not eligible to submit ToO proposals')
    if (info.ProprietaryPeriod === null || info.ProprietaryPeriod < 0) errors.push('Proprietary period is required')
    if (info.NightsToComplete !== null && info.NightsToComplete < 0) errors.push('Nights needed beyond this semester cannot be negative')
    return errors
}

export const checkDetails = (details: ProgramDetails, cfg: SemesterConfig): string[] => {
    const errors: string[] = []
    const inSemester = (label: string, date: string) => {
        if (!date) errors.push(`${label}: date is required`)
        else if (!withinSemester(cfg, date)) errors.push(`${label}: ${date} is outside semester ${cfg.semester}`)
    }
    switch (details.type) {
        case 'Classical':
            if (!details.instruments.length) errors.push('Add at least one instrument')
            details.instruments.forEach((r, i) => {
                if (!r.Instrument) errors.push(`Instrument ${i + 1}: choose an instrument`)
            })
            details.avoidDates.forEach((d, i) => {
                const label = `Dates to avoid ${i + 1}`
                inSemester(label, d.AvoidStartDate)
                inSemester(label, d.AvoidEndDate)
                if (d.AvoidStartDate && d.AvoidEndDate && d.AvoidEndDate < d.AvoidStartDate) errors.push(`${label}: start date must be before end date`)
            })
            break
        case 'Cadence':
            if (details.Twilight === 'Yes') {
                if (!details.twilightInstruments.length) errors.push('No instruments selected for the twilight program')
            }
            else {
                if (!details.runs.length) errors.push('Add at least one run')
                details.runs.forEach((r, i) => {
                    if (!r.Instrument) errors.push(`Run ${i + 1}: choose an instrument`)
                    inSemester(`Run ${i + 1}`, r.Date)
                })
            }
            break
        case 'Specific':
            if (!details.targets.length) errors.push('Add at least one target')
            details.targets.forEach((t, i) => {
                const label = `Target ${i + 1}${t.Target ? ` (${t.Target})` : ''}`
                if (!t.Target.trim()) errors.push(`${label}: name is required`)
                if (!t.Instrument) errors.push(`${label}: choose an instrument`)
                errors.push(...checkCoordinates(label, t))
                if (t.dates.length < 1) errors.push(`${label} does not have any date options`)
                else if (t.dates.length < t.Nights) errors.push(`${label} has ${t.dates.length} date options but requests ${t.Nights} observations`)
                t.dates.forEach((d, j) => inSemester(`${label}, date option ${j + 1}`, d.Date))
            })
            break
        case 'ToO':
            if (!details.tooInstrument.length) errors.push('Choose at least one instrument')
            for (const i of details.tooInstrument.filter(tooExcluded)) errors.push(`${i} is not offered for ToO programs; uncheck it`)
            if (details.tooHoursPartner + details.tooHoursInstitution <= 0) errors.push('Request some ToO hours')
            break
        case 'Engineering':
            if (!details.runs.length) errors.push('Add at least one engineering date')
            details.runs.forEach((r, i) => {
                if (!r.Instrument) errors.push(`Engineering ${i + 1}: choose an instrument`)
                inSemester(`Engineering ${i + 1}`, r.Date)
            })
            if (details.addition.ProjectSupport === 1 && !details.addition.Project.trim()) errors.push('Say which Keck project this request supports')
            break
    }
    return errors
}

export const checkTargets = (targets: Target[], required: boolean): string[] => {
    const errors: string[] = []
    if (required && !targets.length) errors.push('Add at least one priority target')
    targets.forEach((t, i) => {
        const label = `Target ${i + 1}${t.Target ? ` (${t.Target})` : ''}`
        if (!t.Target.trim()) errors.push(`${label}: name is required`)
        errors.push(...checkCoordinates(label, t))
    })
    return errors
}

// Everything missing before the sheet can be submitted (the API checks the same list).
export const checkCoverSheet = (sheet: CoverSheet, cfg: SemesterConfig): string[] => {
    const info = sheet.programInformation
    const errors = [
        ...checkPi(sheet.pi, info.AllocInst),
        ...checkCois(sheet.cois, sheet.pi),
        ...checkProgramInformation(info, info.AllocInst, sheet.semid),
    ]
    if (!sheet.programDetails) errors.push('Program details have not been entered')
    else {
        if (sheet.programDetails.type !== info.ProgramType) errors.push('Program details are for a different program type: enter them again')
        errors.push(...checkDetails(sheet.programDetails, cfg))
        if (usesTargetList(info.ProgramType)) errors.push(...checkTargets(sheet.targets, targetsRequired(sheet.programDetails)))
    }
    return errors
}

// ---------------------------------------------------------------- shared helpers

export const updateAt = <T,>(list: T[], idx: number, patch: Partial<T>): T[] => list.map((row, i) => (i === idx ? { ...row, ...patch } : row))
export const removeAt = <T,>(list: T[], idx: number): T[] => list.filter((_, i) => i !== idx)

// The PHP stored names HTML-escaped, so some come back as e.g. "M&uuml;ller".
export const decodeEntities = (text: string): string => {
    if (!text.includes('&')) return text
    const doc = new DOMParser().parseFromString(text, 'text/html')
    return doc.documentElement.textContent ?? text
}

// Runs and total nights per instrument (updateCadenceSummary() in coversheet.js).
export const cadenceSummary = (runs: CadenceRun[]): [string, number, number][] => {
    const sums = new Map<string, [number, number]>()
    for (const r of runs) {
        if (!r.Instrument) continue
        const [count, time] = sums.get(r.Instrument) ?? [0, 0]
        sums.set(r.Instrument, [count + 1, time + r.Time * r.Nights])
    }
    return [...sums.entries()].map(([inst, [count, time]]) => [inst, count, Math.round(time * 100) / 100])
}

// Targets, observations and total nights per instrument (getInfoStats()).
export const specificSummary = (targets: SpecificTarget[]): [string, number, number, number][] => {
    const sums = new Map<string, [number, number, number]>()
    for (const t of targets) {
        if (!t.Instrument) continue
        const [count, nights, time] = sums.get(t.Instrument) ?? [0, 0, 0]
        sums.set(t.Instrument, [count + 1, nights + t.Nights, time + t.Nights * t.Time])
    }
    return [...sums.entries()].map(([inst, [count, nights, time]]) => [inst, count, nights, Math.round(time * 100) / 100])
}

// Moon phase row colours from addPAXtoPDF() (B = bright, D = dark, others grey).
export const moonColor = (phase: string): string => (phase === 'B' ? 'rgb(178,224,236)' : phase === 'D' ? 'rgb(81,188,216)' : 'rgb(230,230,230)')
