import dayjs, { Dayjs } from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { config } from './config.tsx';

dayjs.extend(utc)
dayjs.extend(timezone)

export const hstNow = (): Dayjs => dayjs().tz(config.timezone)

export const hstToday = (): string => hstNow().format(config.date_format)

// `hour` o'clock HST on `date`, whatever the browser's timezone is.
export const hstTime = (date: string, hour: number): Dayjs => {
    return dayjs.tz(`${date} ${String(hour).padStart(2, '0')}:00`, config.timezone)
}

// Dates are always ISO YYYY-MM-DD, which dayjs parses as local midnight.
export const parseDate = (date: string): Dayjs => dayjs(date)

export const formatDate = (date: Dayjs): string => date.format(config.date_format)

export const addDays = (date: string, days: number): string => formatDate(parseDate(date).add(days, 'day'))

export const isValidDate = (date?: string | null): date is string => {
    return !!date && /^\d{4}-\d{2}-\d{2}$/.test(date) && dayjs(date).isValid()
}

// Whole days from today (HST) until `date`; negative once it has passed.
export const daysUntil = (date: string): number => parseDate(date).diff(dayjs(hstToday()), 'day')

// Semester for an HST date: Feb-Jul is A, Aug-Jan is B (Jan belongs to the previous year's B).
export const getSemester = (date: string): string => {
    const d = parseDate(date)
    const month = d.month() + 1
    if (month === 1) return `${d.year() - 1}B`
    return month >= 8 ? `${d.year()}B` : `${d.year()}A`
}

// The semester after the one `date` falls in: 2026B -> 2027A, 2027A -> 2027B.
export const nextSemester = (date: string): string => {
    const current = getSemester(date)
    const year = parseInt(current.slice(0, 4), 10)
    return current.endsWith('A') ? `${year}B` : `${year + 1}A`
}

export const daysInRange = (start: Dayjs, numDays: number): Dayjs[] => {
    return Array.from({ length: numDays }, (_, idx) => start.add(idx, 'day'))
}
