import React from 'react';
import dayjs from 'dayjs';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Stage } from '../api/proposals_api.ts';
import { config } from '../config.tsx';

export const SectionTitle = ({ children }: { children: React.ReactNode }) => (
    <Typography variant="h6" sx={{ textDecoration: 'underline', mt: 2, mb: 1 }}>{children}</Typography>
)

export const ErrorList = ({ errors, title }: { errors: string[], title?: string }) => {
    if (!errors.length) return null
    return (
        <Alert severity="error" sx={{ my: 1 }}>
            {title && <strong>{title}</strong>}
            <ul style={{ margin: 0, paddingLeft: 20 }}>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </Alert>
    )
}

export const StageChip = ({ stage }: { stage?: Stage }) => {
    if (!stage) return null
    return stage === 'submitted'
        ? <Chip size="small" color="success" label="Submitted" />
        : <Chip size="small" color="warning" label="Draft" />
}

interface SaveBarProps {
    label?: string,
    busy: boolean,
    error?: string,
    errors?: string[], // client-side checks; the button stays enabled so the list can be shown
    disabled?: boolean,
    onSave: () => void,
    children?: React.ReactNode, // extra buttons
}

export const SaveBar = ({ label = 'Save and continue', busy, error, errors = [], disabled, onSave, children }: SaveBarProps) => (
    <Box className="no-print" sx={{ mt: 2 }}>
        <ErrorList errors={errors} title="Please fix the following:" />
        {error && <Alert severity="error" sx={{ my: 1 }}>{error}</Alert>}
        <Stack direction="row" spacing={1} alignItems="center">
            <Button variant="contained" onClick={onSave} disabled={disabled || busy}>{label}</Button>
            {busy && <CircularProgress size={20} />}
            {children}
        </Stack>
    </Box>
)

interface SelectProps<T extends string | number> {
    label: string,
    value: T | '' | null | undefined,
    options: (T | { label: string, value: T })[],
    onChange: (value: T) => void,
    disabled?: boolean,
    error?: boolean,
    minWidth?: number,
    allowEmpty?: boolean,
    compact?: boolean, // trims the padding, for one-letter values in tight grids
}

// Shrinks the select's side padding and pulls the arrow in.
const compactSx = {
    '& .MuiSelect-select': { pl: '6px', pr: '18px !important' },
    '& .MuiSelect-icon': { right: 0 },
}

export function SelectField<T extends string | number>({ label, value, options, onChange, disabled, error, minWidth = 140, allowEmpty, compact }: SelectProps<T>) {
    const opts = options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o }))
    return (
        <TextField
            select
            size="small"
            label={label}
            value={value ?? ''}
            disabled={disabled}
            error={error}
            onChange={(e) => {
                const match = opts.find((o) => String(o.value) === e.target.value)
                if (match) onChange(match.value)
            }}
            sx={{ minWidth, bgcolor: '#fff', ...(compact ? compactSx : {}) }}
        >
            {allowEmpty && <MenuItem value=""><em>Select...</em></MenuItem>}
            {opts.map((o) => <MenuItem key={String(o.value)} value={String(o.value)}>{o.label}</MenuItem>)}
        </TextField>
    )
}

interface DateFieldProps {
    label: string,
    value: string,
    onChange: (value: string) => void,
    min?: string,
    max?: string,
    disabled?: boolean,
}

// YYYY-MM-DD in and out. Opens on `min` (the semester start) when empty, like the PHP calendar.
export const DateField = ({ label, value, onChange, min, max, disabled }: DateFieldProps) => (
    <DatePicker
        label={label}
        value={value ? dayjs(value) : null}
        onChange={(d) => onChange(d && d.isValid() ? d.format(config.date_format) : '')}
        minDate={min ? dayjs(min) : undefined}
        maxDate={max ? dayjs(max) : undefined}
        referenceDate={min ? dayjs(min) : undefined}
        format={config.date_format}
        disabled={disabled}
        slotProps={{ textField: { size: 'small', sx: { width: 165, bgcolor: '#fff' } } }}
    />
)

