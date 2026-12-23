// Non-component helpers shared by the step forms.
import { useState } from 'react';
import { ApiError } from '../api/api_root.tsx';
import { keckColors } from '../theme.tsx';

const LOCK_MESSAGES: Record<string, string> = {
    SUBMITTED: 'This cover sheet has been submitted and is read only. The submitter or the PI can set it back to draft on the review step to change it.',
    SEMESTER_STARTED: 'The semester has started, so this cover sheet can no longer be changed.',
    OLD_FORMAT: 'Cover sheets from before 2021 use the old contact format and are read only. Copy it to a new semester instead.',
    NOT_AUTHORIZED: 'Only the submitter, the PI or a collaborator (COI) can change this cover sheet.',
}

export const lockMessage = (reason: string | null): string => (reason ? LOCK_MESSAGES[reason] ?? `This cover sheet is read only (${reason}).` : '')

// Turns API error codes into something a person can act on.
export const errorMessage = (err: unknown): string => {
    if (err instanceof ApiError) {
        switch (err.code) {
            case 'NOT_AUTHENTICATED': return 'Your login has expired. Please log in again.'
            case 'NOT_AUTHORIZED': return 'You do not have permission to do that.'
            case 'NOT_EDITABLE': return lockMessage(typeof err.details === 'string' ? err.details : null) || 'This cover sheet is read only.'
            case 'INCOMPLETE': return `The cover sheet is not complete: ${String(err.details ?? '')}`
            default: return err.message
        }
    }
    return err instanceof Error ? err.message : String(err)
}

// Wraps an async action with busy and error state, for the save buttons.
export function useAction() {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string>()
    const run = async (action: () => Promise<void>) => {
        setBusy(true)
        setError(undefined)
        try {
            await action()
        } catch (err) {
            setError(errorMessage(err))
        } finally {
            setBusy(false)
        }
    }
    return { busy, error, setError, run }
}

export const tableBodySx = { bgcolor: keckColors.tableBody }
