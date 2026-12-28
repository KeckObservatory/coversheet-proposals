// Typed wrappers for the Proposals API cover sheet routes. The request and response shapes are
// the ones specified in README.md section 3; none of the new routes exist on the server yet.
import { config } from '../config.tsx';
import { del, get, post } from './api_root.tsx';
import { RawSemesterConfig, toSemesterConfig } from './semester_config.ts';
import { hstToday, nextSemester } from '../date_utils.tsx';

const URL = config.proposals_api_url

export type Stage = 'draft' | 'submitted'
export type ContactType = 'PI' | 'COI'
export const PROGRAM_TYPES = ['Classical', 'Cadence', 'Specific', 'ToO', 'Engineering'] as const
export type ProgramType = typeof PROGRAM_TYPES[number]
export type PAX = '-' | 'P' | 'A' | 'X'

// ---------------------------------------------------------------- semester configuration

export interface MoonPeriod {
    phase: string, // D, G-DL, B, G-DE
    dates: string, // "1-10 Feb", "31 Mar - 9 Apr"
    lstMidnight: string,
    start?: string, // ISO dates read from `dates`, when it can be read
    end?: string,
}

// Replaces pcs_param_file_<semester>.php.
export interface SemesterConfig {
    semester: string,
    previousSemester?: string,
    open: boolean, // accepting new cover sheets
    startDate: string,
    endDate: string,
    deadlines?: Record<string, string>, // stored, not enforced yet
    allocInsts: Record<string, string>, // AllocInst -> KTN letter
    instruments: Record<string, string>, // instrument -> short code
    telescopes: Record<string, string[]>,
    twilightInstruments: string[],
    moonPeriods: MoonPeriod[],
    instrumentNotAvailable: Record<string, { start: string, end: string }[]>, // ISO dates, inclusive
    programTypes: ProgramType[],
    defaultProprietaryPeriod: Record<string, number>, // "default" plus per-AllocInst overrides
    instructionsHtml?: string,
    availabilityHtml?: string,
    cadenceExampleHtml?: string,
}

// ---------------------------------------------------------------- cover sheet sections

export interface Contact {
    ID?: number,
    ObsId: number,
    Title?: string,
    FirstName: string,
    MiddleName?: string,
    LastName: string,
    Email?: string, // filled in by the API from the observers table
    Phone?: string,
    Address?: string,
    Category: string,
    // CIT programs only: 'Primary' | 'Secondary'. Sent with the PI, stored by the API in
    // ProgramInformation.Priority (as the PHP does).
    Priority?: string | null,
}

export interface ProgramInformation {
    KTN: string,
    AllocInst: string,
    ProgramType: ProgramType | null,
    ProgramTitle: string,
    ProgramSummary: string,
    NightsToComplete: number | null,
    ProprietaryPeriod: number | null,
    PPJustification: string,
    SpecialRequests: string,
    KoaAccess: 0 | 1,
    KpfAccess: 0 | 1,
    SubmitterId: number,
}

export type ProgramInformationInput = Omit<ProgramInformation, 'KTN' | 'AllocInst' | 'SubmitterId'>

export interface ClassicalInstrument {
    ID?: number,
    Instrument: string,
    Portion: number, // fraction of a night: 0.25, 0.5, 0.75, 1
    Blocks: number, // number of such nights
    Total: number, // Portion * Blocks
    PAX: PAX[], // one per moon period
}

export interface AvoidDate {
    ID?: number,
    AvoidStartDate: string,
    AvoidEndDate: string,
}

export interface CadenceRun {
    ID?: number,
    Instrument: string,
    Date: string,
    DayRange: number, // +/- days
    Time: number, // 0.1 (1 hour), 0.25 ... 1
    Portion: number[], // preferred quarters of the night, 1-4 (none = any)
    Nights: number, // consecutive nights
}

export interface SpecificDate {
    ID?: number,
    Date: string,
    Portion: number[], // quarters 1-4
    Priority: number,
}

export interface SpecificTarget {
    ID?: number,
    Target: string,
    RA: string,
    DECL: string,
    Epoch: string,
    Instrument: string,
    Time: number,
    Nights: number, // number of observations
    dates: SpecificDate[],
}

export interface EngineeringRun {
    ID?: number,
    Date: string,
    Instrument: string,
    Hours: number,
    EngType: string,
}

export interface EngineeringAddition {
    ProjectSupport: 0 | 1,
    Project: string,
    DataPlan: string,
    PreviousStatus: string,
}

export interface ClassicalDetails { type: 'Classical', instruments: ClassicalInstrument[], avoidDates: AvoidDate[] }
export interface CadenceDetails { type: 'Cadence', Twilight: 'Yes' | 'No', twilightInstruments: string[], runs: CadenceRun[] }
export interface SpecificDetails { type: 'Specific', targets: SpecificTarget[] }
export interface ToODetails { type: 'ToO', tooHoursPartner: number, tooHoursInstitution: number, tooInstrument: string[] }
export interface EngineeringDetails { type: 'Engineering', runs: EngineeringRun[], addition: EngineeringAddition }

export type ProgramDetails = ClassicalDetails | CadenceDetails | SpecificDetails | ToODetails | EngineeringDetails

export interface Target {
    ID?: number,
    Target: string,
    RA: string,
    DECL: string,
    Epoch: string,
    Priority: number,
}

export interface StatusEntry {
    Status: string,
    ModificationTime: string,
    SubmitterID: number,
}

export interface CoverSheet {
    semid: string,
    semester: string,
    stage: Stage,
    editable: boolean,
    lockReason: string | null,
    permissions: { canEdit: boolean, canDelete: boolean, canChangeStage: boolean },
    completed: { pi: boolean, cois: boolean, programInformation: boolean, programDetails: boolean, targets: boolean },
    programInformation: ProgramInformation,
    pi: Contact | null,
    cois: Contact[],
    programDetails: ProgramDetails | null,
    targets: Target[],
    history: StatusEntry[],
}

// One row of getProgramIDs?type=coversheet
export interface CoverSheetSummary {
    KTN: string,
    semid: string,
    AllocInst: string,
    ProgramType: ProgramType | null,
    ProgramTitle: string,
    Stage?: Stage,
}

interface Success { success: 'SUCCESS' }
interface SemidResult extends Success { semid: string, warnings?: string[] }

// ---------------------------------------------------------------- routes

// With no semester, the one cover sheets are being written for: the next one.
export const get_semester_config = (semester?: string): Promise<SemesterConfig> => {
    return get<RawSemesterConfig>(URL + '/getSemesterConfiguration', { semester: semester ?? nextSemester(hstToday()) })
        .then(toSemesterConfig)
}

export const get_cover_sheet = (semid: string): Promise<CoverSheet> => {
    return get(URL + '/getCoverSheet', { semid })
}

// All cover sheets the user submitted or is PI of; every semester when `semester` is left out.
export const get_my_cover_sheets = (obsid: number, semester?: string): Promise<CoverSheetSummary[]> => {
    return get<{ programs?: CoverSheetSummary[] }>(URL + '/getProgramIDs', { obsid, semester, type: 'coversheet' })
        .then((res) => res.programs ?? [])
}

// allocinst "Engineering" makes an Engineering sheet (E semid).
export const start_cover_sheet = (semester: string, allocinst: string): Promise<SemidResult> => {
    return post(URL + '/startCoverSheet', { semester, allocinst })
}

export const copy_cover_sheet = (semid: string, semester: string, allocinst?: string): Promise<SemidResult> => {
    return post(URL + '/copyCoverSheet', { semid, semester, allocinst })
}

// Returns the new semid when the KTN letter changes.
export const update_alloc_inst = (semid: string, allocinst: string): Promise<SemidResult> => {
    return post(URL + '/updateAllocInst', { semid, allocinst })
}

export const update_contact_information = (semid: string, type: ContactType, contacts: Contact[]): Promise<Success> => {
    return post(URL + '/updateContactInformation', { semid, type, contacts })
}

export const update_program_information = (semid: string, info: ProgramInformationInput): Promise<Success> => {
    return post(URL + '/updateProgramInformation', { semid, info })
}

export const update_program_details = (semid: string, details: ProgramDetails): Promise<Success & { kpfcc?: boolean }> => {
    const { type, ...rest } = details
    return post(URL + '/updateProgramDetails', { semid, programType: type, details: rest })
}

export const update_target_list = (semid: string, targets: Target[]): Promise<Success> => {
    return post(URL + '/updateTargetList', { semid, targets })
}

export const submit_cover_sheet = (semid: string, stage: Stage): Promise<Success & { missing?: string[] }> => {
    return post(URL + '/submitCoverSheet', { semid, stage })
}

export const delete_cover_sheet = (semid: string): Promise<Success> => {
    return del(URL + '/deleteCoverSheet', { semid })
}
