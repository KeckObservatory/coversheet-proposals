import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { ClassicalDetails, get_instrument_availability, PAX } from '../../api/proposals_api.ts';
import { BLOCKS, emptyAvoidDate, emptyClassicalInstrument, instrumentOptions, NIGHT_PORTIONS, nightsLabel, PAX_VALUES, updateAt, removeAt, moonColor } from '../coversheet_utils.ts';
import { DateField, SectionTitle, SelectField } from '../form_parts.tsx';
import { AddButton, FormProps, RemoveButton } from './rows.tsx';

const UNAVAILABLE = '#ff9b9b'

export function ClassicalForm({ cfg, value, onChange, disabled }: FormProps<ClassicalDetails>) {
    const instruments = instrumentOptions(cfg, 'Classical')
    const rows = value.instruments
    const setRows = (next: ClassicalDetails['instruments']) => onChange({ ...value, instruments: next })

    const setRow = (idx: number, patch: Partial<ClassicalDetails['instruments'][number]>) => {
        const row = { ...rows[idx], ...patch }
        row.Total = Math.round(row.Portion * row.Blocks * 100) / 100
        setRows(updateAt(rows, idx, row))
    }

    return (
        <Box>
            <SectionTitle>Instruments</SectionTitle>
            <Table size="small" sx={{ maxWidth: 900 }}>
                <TableHead>
                    <TableRow>
                        <TableCell>Instrument</TableCell>
                        <TableCell>Portion of night</TableCell>
                        <TableCell>Number of nights</TableCell>
                        <TableCell>Total time requested</TableCell>
                        <TableCell />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((r, i) => (
                        <TableRow key={r.ID ?? `new-${i}`}>
                            <TableCell><SelectField label="Instrument" value={r.Instrument} options={instruments} onChange={(v) => setRow(i, { Instrument: v })} disabled={disabled} minWidth={180} allowEmpty /></TableCell>
                            <TableCell><SelectField label="Portion" value={r.Portion} options={NIGHT_PORTIONS} onChange={(v) => setRow(i, { Portion: v })} disabled={disabled} /></TableCell>
                            <TableCell><SelectField label="Nights" value={r.Blocks} options={BLOCKS} onChange={(v) => setRow(i, { Blocks: v })} disabled={disabled} minWidth={90} /></TableCell>
                            <TableCell>{nightsLabel(r.Total)}</TableCell>
                            <TableCell><RemoveButton disabled={disabled || rows.length === 1} onClick={() => setRows(removeAt(rows, i))} /></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <AddButton disabled={disabled} label="Add instrument" onClick={() => setRows([...rows, emptyClassicalInstrument(cfg)])} />

            <SectionTitle>Scheduling preferences (P/A/X)</SectionTitle>
            <Typography variant="body2">P = preferred, A = acceptable, X = cannot observe. Red cells are periods when the instrument is not available.</Typography>
            <PaxGrid cfg={cfg} value={value} onChange={onChange} disabled={disabled} />

            <SectionTitle>Dates to avoid</SectionTitle>
            <Typography variant="body2" sx={{ mb: 1 }}>Optional. Dates must be inside semester {cfg.semester} ({cfg.startDate} to {cfg.endDate}).</Typography>
            <Stack spacing={1}>
                {value.avoidDates.map((d, i) => (
                    <Stack key={d.ID ?? `new-${i}`} direction="row" spacing={1} alignItems="center">
                        <DateField label="From" value={d.AvoidStartDate} min={cfg.startDate} max={cfg.endDate} disabled={disabled} onChange={(v) => onChange({ ...value, avoidDates: updateAt(value.avoidDates, i, { AvoidStartDate: v }) })} />
                        <Typography>to</Typography>
                        <DateField label="To" value={d.AvoidEndDate} min={d.AvoidStartDate || cfg.startDate} max={cfg.endDate} disabled={disabled} onChange={(v) => onChange({ ...value, avoidDates: updateAt(value.avoidDates, i, { AvoidEndDate: v }) })} />
                        <RemoveButton disabled={disabled} onClick={() => onChange({ ...value, avoidDates: removeAt(value.avoidDates, i) })} />
                    </Stack>
                ))}
            </Stack>
            <AddButton disabled={disabled} label="Add dates to avoid" onClick={() => onChange({ ...value, avoidDates: [...value.avoidDates, emptyAvoidDate()] })} />
        </Box>
    )
}

// Availability per instrument and moon period, from proposals.InstrumentUnavailable.
function useAvailability(semester: string, instruments: string[]): Record<string, boolean[]> {
    const [availability, setAvailability] = useState<Record<string, boolean[]>>({})
    const key = instruments.join('|')
    useEffect(() => {
        let stale = false
        const missing = instruments.filter((i) => i && !(i in availability))
        Promise.all(missing.map((i) => get_instrument_availability(semester, i).then((a) => [i, a] as const).catch(() => [i, []] as const)))
            .then((found) => { if (!stale && found.length) setAvailability((prev) => ({ ...prev, ...Object.fromEntries(found) })) })
        return () => { stale = true }
        // Only refetch when the set of instruments changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [semester, key])
    return availability
}

export function PaxGrid({ cfg, value, onChange, disabled }: FormProps<ClassicalDetails>) {
    const cols = value.instruments
    const availability = useAvailability(cfg.semester, cols.map((c) => c.Instrument))

    const setPax = (col: number, period: number, pax: PAX) => {
        const next = cols.map((c, i) => (i === col ? { ...c, PAX: c.PAX.map((p, j) => (j === period ? pax : p)) } : c))
        onChange({ ...value, instruments: next })
    }
    const fillColumn = (col: number, pax: PAX) => {
        const next = cols.map((c, i) => (i === col ? { ...c, PAX: cfg.moonPeriods.map(() => pax) } : c))
        onChange({ ...value, instruments: next })
    }

    return (
        <Box sx={{ overflowX: 'auto', mt: 1 }}>
            <Table size="small" sx={{ width: 'auto' }}>
                <TableHead>
                    <TableRow>
                        <TableCell>Moon</TableCell>
                        <TableCell>Dates</TableCell>
                        <TableCell>LST @ midnight</TableCell>
                        {cols.map((c, i) => (
                            <TableCell key={i} align="center">
                                {c.Instrument || `Instrument ${i + 1}`}<br />{nightsLabel(c.Total)}
                                {!disabled && (
                                    <Stack direction="row" justifyContent="center" alignItems="center" spacing={0.5} className="no-print">
                                        <Typography variant="caption">set all:</Typography>
                                        {(['P', 'A', 'X'] as PAX[]).map((p) => (
                                            <Button key={p} size="small" variant="outlined" sx={{ minWidth: 26, p: 0 }} onClick={() => fillColumn(i, p)} title={`Set every period to ${p}`}>{p}</Button>
                                        ))}
                                    </Stack>
                                )}
                            </TableCell>
                        ))}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {cfg.moonPeriods.map((m, period) => (
                        <TableRow key={period}>
                            <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase) }}>{m.phase}</TableCell>
                            <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase), whiteSpace: 'nowrap' }}>{m.dates}</TableCell>
                            <TableCell className="pax-cell" align="center" sx={{ bgcolor: moonColor(m.phase) }}>{m.lstMidnight}</TableCell>
                            {cols.map((c, col) => {
                                const unavailable = availability[c.Instrument]?.[period] === false
                                return (
                                    <TableCell key={col} align="center" className="pax-cell" sx={{ bgcolor: unavailable ? UNAVAILABLE : '#fff', p: '2px' }}>
                                        <SelectField
                                            label=""
                                            value={c.PAX[period] ?? '-'}
                                            options={PAX_VALUES.map((p) => ({ value: p, label: p }))}
                                            onChange={(p) => setPax(col, period, p)}
                                            disabled={disabled}
                                            minWidth={56}
                                        />
                                    </TableCell>
                                )
                            })}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    )
}
