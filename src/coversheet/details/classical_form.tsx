import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { ClassicalDetails, get_instrument_availability, MoonPeriod, PAX } from '../../api/proposals_api.ts';
import { keckColors } from '../../theme.tsx';import { BLOCKS, emptyAvoidDate, emptyClassicalInstrument, instrumentOptions, NIGHT_PORTIONS, nightsLabel, PAX_VALUES, updateAt, removeAt, moonColor } from '../coversheet_utils.ts';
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
            <Typography variant="body2">P = preferred, A = acceptable, X = cannot observe.</Typography>
            <MoonLegend />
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

// Key to the P/A/X table colours, as on the PHP page.
const MOON_LEGEND: [phase: string, text: string][] = [
    ['B', 'Bright B (<32% of night without moon, including full moon)'],
    ['G', 'Grey DE = dark early, DL = dark late (between 32-68% of night without moon)'],
    ['D', 'Dark D (>68% of night without moon, including new moon)'],
]

function MoonLegend() {
    return (
        <Box sx={{ display: 'inline-block', border: '1px solid #888', mt: 1, fontSize: 13 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, px: 1, py: '2px' }}>Color indications are as follows:</Typography>
            {MOON_LEGEND.map(([phase, text]) => (
                <Box key={phase} sx={{ bgcolor: moonColor(phase), px: 1, py: '2px', borderTop: '1px solid #888' }}>{text}</Box>
            ))}
            <Box sx={{ px: 1, py: '2px', borderTop: '1px solid #888', color: '#c00', bgcolor: '#fff' }}>
                Red background indicates instrument may not be available
            </Box>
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
    // TODO: pick one layout and drop the toggle; both are kept for now so they can be compared.
    const [layout, setLayout] = useState<'vertical' | 'horizontal'>('vertical')
    // Horizontal puts 25 dropdowns in a row; compact ones keep the table inside the page width.
    const compact = layout === 'horizontal'

    const instrumentHeader = (i: number) => (
        <>
            {cols[i].Instrument || `Instrument ${i + 1}`}<br />{nightsLabel(cols[i].Total)}
            {!disabled && (
                <Stack direction="row" justifyContent="center" alignItems="center" spacing={0.5} className="no-print">
                    <Typography variant="caption">set all:</Typography>
                    {(['P', 'A', 'X'] as PAX[]).map((p) => (
                        <Button key={p} size="small" variant="outlined" sx={{ minWidth: 26, p: 0 }} onClick={() => fillColumn(i, p)} title={`Set every period to ${p}`}>{p}</Button>
                    ))}
                </Stack>
            )}
        </>
    )
    const paxCell = (col: number, period: number) => {
        const c = cols[col]
        const unavailable = availability[c.Instrument]?.[period] === false
        return (
            <TableCell key={`${col}-${period}`} align="center" className="pax-cell" sx={{ bgcolor: unavailable ? UNAVAILABLE : '#fff', p: '2px' }}>
                <SelectField
                    label=""
                    value={c.PAX[period] ?? '-'}
                    options={PAX_VALUES.map((p) => ({ value: p, label: p }))}
                    onChange={(p) => setPax(col, period, p)}
                    disabled={disabled}
                    minWidth={compact ? 36 : 56}
                    compact={compact}
                />
            </TableCell>
        )
    }

    // Horizontal: moon periods across, instruments down. The instrument column stays put while
    // the 25 periods scroll sideways.
    const sticky = { position: 'sticky', left: 0, zIndex: 1 } as const
    const periodHeaderRow = (title: string, text: (m: MoonPeriod) => string) => (
        <TableRow>
            <TableCell sx={{ ...sticky, whiteSpace: 'nowrap' }}>{title}</TableCell>
            {cfg.moonPeriods.map((m, p) => (
                <TableCell key={p} align="center" className="pax-cell" sx={{ bgcolor: moonColor(m.phase), fontSize: 11, lineHeight: 1.2, p: '2px' }}>{text(m)}</TableCell>
            ))}
        </TableRow>
    )

    return (
        <Box sx={{ mt: 1 }}>
            <ToggleButtonGroup size="small" exclusive value={layout} onChange={(_, v) => v && setLayout(v)} className="no-print" sx={{ mb: 1 }}>
                <ToggleButton value="vertical">Vertical</ToggleButton>
                <ToggleButton value="horizontal">Horizontal</ToggleButton>
            </ToggleButtonGroup>
            <Box sx={{ overflowX: 'auto' }}>
                {layout === 'vertical' ? (
                    <Table size="small" sx={{ width: 'auto' }}>
                        <TableHead>
                            <TableRow>
                                <TableCell>Moon</TableCell>
                                <TableCell>Dates</TableCell>
                                <TableCell>LST @ midnight</TableCell>
                                {cols.map((_, i) => <TableCell key={i} align="center">{instrumentHeader(i)}</TableCell>)}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {cfg.moonPeriods.map((m, period) => (
                                <TableRow key={period}>
                                    <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase) }}>{m.phase}</TableCell>
                                    <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase), whiteSpace: 'nowrap' }}>{m.dates}</TableCell>
                                    <TableCell className="pax-cell" align="center" sx={{ bgcolor: moonColor(m.phase) }}>{m.lstMidnight}</TableCell>
                                    {cols.map((_, col) => paxCell(col, period))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                ) : (
                    <Table size="small" sx={{ width: 'auto' }}>
                        <TableHead>
                            {periodHeaderRow('Moon', (m) => m.phase)}
                            {periodHeaderRow('Dates', (m) => m.dates)}
                            {periodHeaderRow('LST @ midnight', (m) => m.lstMidnight)}
                        </TableHead>
                        <TableBody>
                            {cols.map((_, col) => (
                                <TableRow key={col}>
                                    <TableCell align="center" sx={{ ...sticky, bgcolor: keckColors.tableHeader, fontWeight: 700, minWidth: 140 }}>{instrumentHeader(col)}</TableCell>
                                    {cfg.moonPeriods.map((_, period) => paxCell(col, period))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </Box>
        </Box>
    )
}
