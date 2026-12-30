import { config } from '../config.tsx';

export type Params = Record<string, string | number | boolean | undefined>
export type Method = 'GET' | 'POST' | 'DELETE'

// An error the API reported on purpose, e.g. {"success": "ERROR", "message": "NOT_EDITABLE"}.
// `code` is the message code, so callers can react to specific ones.
export class ApiError extends Error {
    code: string
    details?: unknown
    constructor(code: string, details?: unknown) {
        super(typeof details === 'string' && details ? `${code}: ${details}` : code)
        this.code = code
        this.details = details
    }
}

export const buildUrl = (url: string, params: Params): string => {
    // URLSearchParams encodes params, so user-controlled values never get spliced into the URL.
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) query.set(key, String(value))
    }
    const qs = query.toString()
    return qs ? `${url}?${qs}` : url
}

const checkResponse = async <T,>(res: Response, url: string): Promise<T> => {
    const text = await res.text()
    let json: unknown
    try {
        json = text ? JSON.parse(text) : undefined
    } catch {
        json = undefined
    }
    if (!res.ok) {
        if (res.status === 404) console.error('404 error. API not found', url)
        const message = (json as { message?: string } | undefined)?.message ?? (text || res.statusText)
        throw new Error(`Request failed with status ${res.status}: ${message}`)
    }
    // The house error shape is a 200 with success "ERROR" (sometimes wrapped in a list).
    const body = Array.isArray(json) && json.length === 1 ? json[0] : json
    if (body && typeof body === 'object' && 'success' in body && body.success === 'ERROR') {
        // Some routes put the code in `msg` and a sentence in `message`
        // ({"msg": "SEMID_NOT_FOUND_ERROR", "message": "Semid 2027A_U012 not found"}); others put
        // the code in `message`.
        const err = body as { message?: string, msg?: string, details?: unknown }
        if (err.msg) throw new ApiError(err.msg, err.details ?? err.message)
        throw new ApiError(err.message ?? 'ERROR', err.details)
    }
    if (body && typeof body === 'object' && 'status' in body && body.status === 'ERROR') {
        const err = body as { message?: string, msg?: string }
        throw new ApiError(err.message ?? err.msg ?? 'ERROR')
    }
    return json as T
}

// Every call goes through here, so the mock backend can stand in for the whole API.
export const apiRequest = async <T,>(method: Method, url: string, params: Params = {}, body?: unknown): Promise<T> => {
    if (config.mock_api || config.mock_routes.includes(`${method} ${url}`)) {
        const { mockRequest } = await import('./mock_api.tsx')
        return mockRequest<T>(method, url, params, body)
    }
    return serverRequest<T>(method, url, params, body)
}

// Always goes to the real server, even in mock mode.
export const serverRequest = async <T,>(method: Method, url: string, params: Params = {}, body?: unknown): Promise<T> => {
    // The login cookie identifies the user, so it has to go with every request.
    const init: RequestInit = { method, credentials: 'include' }
    if (body !== undefined) {
        // The Proposals API reads request.json on every POST, so the content type matters.
        init.headers = { 'Content-Type': 'application/json' }
        init.body = JSON.stringify(body)
    }
    const res = await fetch(buildUrl(url, params), init)
    return checkResponse<T>(res, url)
}

export const get = <T,>(url: string, params: Params = {}) => apiRequest<T>('GET', url, params)
export const post = <T,>(url: string, body: unknown) => apiRequest<T>('POST', url, {}, body)
// deleteCoverSheet answers MISSING_SEMID when semid is only in the query string, so the params go
// in a JSON body as well.
export const del = <T,>(url: string, params: Params) => apiRequest<T>('DELETE', url, params, params)

// The observers table row for the logged in user, from config.userinfo_url.
export interface UserInfo {
    Id: number, // observer id (ObsId)
    Title?: string,
    FirstName: string,
    MiddleName?: string,
    LastName: string,
    Email: string,
    Phone?: string,
    AllocInst: string,
    Affiliation?: string,
    Category?: string,
    admin: boolean,
    status: string, // "GOOD" when the cookie is valid
}

// Never mocked: the login cookie is real even when the Proposals routes are not.
export const get_user_info = (): Promise<UserInfo> => serverRequest('GET', config.userinfo_url)

// schedule/getObserverInfo?last= matches LastName by prefix. External callers get these columns
// only (no Email): the API fills in contact details from the observers table when saving.
export interface ObserverInfo {
    Id: number,
    FirstName: string,
    LastName: string,
    Affiliation?: string,
    AllocInst?: string,
}

export const get_observers_by_last_name = (last: string): Promise<ObserverInfo[]> => {
    return get<ObserverInfo[]>(config.schedule_api_url + '/getObserverInfo', { last })
        .then((rows) => (Array.isArray(rows) ? rows.filter((r) => r.Id) : []))
}

// schedule/getActiveInstruments: Keck's instruments in service, by base name ("LRIS", "NIRC2"),
// not the semester config's mode names ("LRIS-ADC", "NIRC2-NGS").
export interface ActiveInstrument {
    Instrument: string,
    TelNr: number, // 1 or 2
    ScienceLocation?: string,
    StorageLocation?: string,
}

export const get_active_instruments = (): Promise<ActiveInstrument[]> => {
    return get<ActiveInstrument[]>(config.schedule_api_url + '/getActiveInstruments')
        .then((rows) => (Array.isArray(rows) ? rows : []))
}

// Semester for an HST date, e.g. "2027A".
export const get_semester = (date: string): Promise<string> => {
    return get<{ semester: string }>(config.schedule_api_url + '/getSemester', { date }).then((r) => r.semester)
}
