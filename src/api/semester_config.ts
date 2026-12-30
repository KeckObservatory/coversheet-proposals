// Turns the Proposals API's getSemesterConfiguration response into the SemesterConfig the forms use.
// The response leaves out a few fields (dates, open, program types, proprietary periods); they
// are derived here until the API sends them.
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { hstToday } from '../date_utils.tsx';
import { MoonPeriod, PROGRAM_TYPES, SemesterConfig } from './proposals_api.ts';

dayjs.extend(utc)

// GET proposals/getSemesterConfiguration?semester=2027A, as the server sends it.
export interface RawSemesterConfig {
    semester: string,
    previousSemester?: string,
    // The deployed route sends maps ({"CIT": "C", ...}); the first sample sent lists of one-key
    // objects ([{"CIT": "C"}, ...]). Both are accepted.
    institutions: OneOrMany<string>, // AllocInst -> KTN letter
    instruments: OneOrMany<string>, // instrument -> short code
    telescopes: OneOrMany<string[]>, // {"k1": ["HIRESr", ...]}
    twilightInstruments: string[],
    // lst_midnight is "08:45" for some periods and minutes after midnight (608 = 10:08) for others.
    moonPeriods: { phase: string, dates: string, lst_midnight: string | number }[],
    // {"KPF": [{"StartDate": "Mon, 01 Feb 2027 00:00:00 GMT", "EndDate": "..."}]}
    instrumentNotAvailable?: OneOrMany<{ StartDate: string, EndDate: string }[]>,
}

type OneOrMany<T> = Record<string, T> | Record<string, T>[]

// Not in the response yet. The PHP rules: 18 months, 12 for NASA and JWST-Joint.
const DEFAULT_PROPRIETARY_PERIOD = { default: 18, NASA: 12, 'JWST-Joint': 12 }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n: number) => String(n).padStart(2, '0')

// A map as is; a list of one-key objects flattened in order: [{a: 1}, {b: 2}] -> {a: 1, b: 2}.
const flatten = <T,>(v: OneOrMany<T> = {}): Record<string, T> => (Array.isArray(v) ? Object.assign({}, ...v) : { ...v })

const lstText = (v: string | number): string => (typeof v === 'number' ? `${pad(Math.floor(v / 60))}:${pad(v % 60)}` : v)

// "Sat, 31 Jul 2027 00:00:00 GMT" -> "2027-07-31". Read as UTC: in HST it would be the day before.
const gmtDate = (s: string): string => dayjs.utc(s).format('YYYY-MM-DD')

// A is Feb 1 - Jul 31, B is Aug 1 - Jan 31 of the next year.
export const semesterDates = (semester: string): { startDate: string, endDate: string } => {
    const year = parseInt(semester.slice(0, 4), 10)
    return semester.endsWith('A')
        ? { startDate: `${year}-02-01`, endDate: `${year}-07-31` }
        : { startDate: `${year}-08-01`, endDate: `${year + 1}-01-31` }
}

// "1-10 Feb", "31 Mar - 9 Apr" -> ISO start and end, or undefined if the text can't be read.
export const moonPeriodRange = (semester: string, dates: string): { start: string, end: string } | undefined => {
    const m = dates.trim().match(/^(\d{1,2})\s*([A-Za-z]{3})?\s*-\s*(\d{1,2})\s*([A-Za-z]{3})$/)
    if (!m) return undefined
    const endMonth = MONTHS.indexOf(m[4].toLowerCase())
    const startMonth = m[2] ? MONTHS.indexOf(m[2].toLowerCase()) : endMonth
    if (startMonth < 0 || endMonth < 0) return undefined
    const year = parseInt(semester.slice(0, 4), 10)
    // January belongs to a B semester's second calendar year.
    const yearOf = (month: number) => (semester.endsWith('B') && month === 0 ? year + 1 : year)
    const iso = (month: number, day: string) => `${yearOf(month)}-${pad(month + 1)}-${pad(parseInt(day, 10))}`
    return { start: iso(startMonth, m[1]), end: iso(endMonth, m[3]) }
}

export const toSemesterConfig = (raw: RawSemesterConfig): SemesterConfig => {
    const { startDate, endDate } = semesterDates(raw.semester)
    const unavailable = flatten(raw.instrumentNotAvailable)
    const moonPeriods: MoonPeriod[] = raw.moonPeriods.map((m) => ({
        phase: m.phase,
        dates: m.dates,
        lstMidnight: lstText(m.lst_midnight),
        ...moonPeriodRange(raw.semester, m.dates),
    }))
    return {
        semester: raw.semester,
        previousSemester: raw.previousSemester,
        open: hstToday() < startDate, // until the API says otherwise: open until the semester starts
        startDate,
        endDate,
        allocInsts: flatten(raw.institutions),
        instruments: flatten(raw.instruments),
        telescopes: flatten(raw.telescopes),
        twilightInstruments: raw.twilightInstruments ?? [],
        moonPeriods,
        instrumentNotAvailable: Object.fromEntries(Object.entries(unavailable).map(([inst, ranges]) => [
            inst, ranges.map((r) => ({ start: gmtDate(r.StartDate), end: gmtDate(r.EndDate) })),
        ])),
        programTypes: [...PROGRAM_TYPES],
        defaultProprietaryPeriod: DEFAULT_PROPRIETARY_PERIOD,
    }
}
