import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { SpecificDate, SpecificDetails, SpecificTarget } from '../../api/proposals_api.ts';
import { emptySpecificDate, emptySpecificTarget, instrumentOptions, NIGHT_PORTIONS, NIGHTS, nightsLabel, PRIORITIES, updateAt, removeAt, specificSummary } from '../coversheet_utils.ts';
import { DateField, SelectField } from '../form_parts.tsx';
import { AddButton, FormProps, QuarterChecks, RemoveButton } from './rows.tsx';

export function SpecificForm({ cfg, value, onChange, disabled }: FormProps<SpecificDetails>) {
    const instruments = instrumentOptions(cfg, 'Specific')
    const targets = value.targets
    const setTargets = (next: SpecificTarget[]) => onChange({ ...value, targets: next })
    const setTarget = (idx: number, patch: Partial<SpecificTarget>) => setTargets(updateAt(targets, idx, patch))
    const setDate = (t: number, d: number, patch: Partial<SpecificDate>) => setTarget(t, { dates: updateAt(targets[t].dates, d, patch) })

    return (
        <Box>
            <Typography variant="body2" sx={{ my: 1 }}>
                For each target give the number of observations it needs and at least that many date options, with a priority
                for each date.
            </Typography>
            <Stack spacing={2}>
                {targets.map((t, i) => (
                    <Paper key={t.ID ?? `new-${i}`} variant="outlined" sx={{ p: 1.5 }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography sx={{ fontWeight: 700 }}>Target {i + 1}</Typography>
                            <RemoveButton title="Remove target" disabled={disabled || targets.length === 1} onClick={() => setTargets(removeAt(targets, i))} />
                        </Stack>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                            <TextField size="small" label="Target name" value={t.Target} inputProps={{ maxLength: 40 }} onChange={(e) => setTarget(i, { Target: e.target.value })} disabled={disabled} />
                            <TextField size="small" label="RA" placeholder="hh:mm:ss.ss" value={t.RA} inputProps={{ maxLength: 12 }} onChange={(e) => setTarget(i, { RA: e.target.value })} disabled={disabled} sx={{ width: 130 }} />
                            <TextField size="small" label="DEC" placeholder="+dd:mm:ss.ss" value={t.DECL} inputProps={{ maxLength: 12 }} onChange={(e) => setTarget(i, { DECL: e.target.value })} disabled={disabled} sx={{ width: 130 }} />
                            <TextField size="small" label="Epoch" value={t.Epoch} inputProps={{ maxLength: 7 }} onChange={(e) => setTarget(i, { Epoch: e.target.value })} disabled={disabled} sx={{ width: 90 }} />
                            <SelectField label="Instrument" value={t.Instrument} options={instruments} onChange={(v) => setTarget(i, { Instrument: v })} disabled={disabled} minWidth={170} allowEmpty />
                            <SelectField label="Time per observation" value={t.Time} options={NIGHT_PORTIONS} onChange={(v) => setTarget(i, { Time: v })} disabled={disabled} minWidth={170} />
                            <SelectField label="Observations" value={t.Nights} options={NIGHTS} onChange={(v) => setTarget(i, { Nights: v })} disabled={disabled} minWidth={110} />
                        </Stack>
                        <Table size="small" sx={{ mt: 1, width: 'auto' }}>
                            <TableHead>
                                <TableRow><TableCell>Date option (HST)</TableCell><TableCell>Part of night</TableCell><TableCell>Priority</TableCell><TableCell /></TableRow>
                            </TableHead>
                            <TableBody>
                                {t.dates.map((d, j) => (
                                    <TableRow key={d.ID ?? `new-${j}`}>
                                        <TableCell><DateField label="Date" value={d.Date} min={cfg.startDate} max={cfg.endDate} onChange={(v) => setDate(i, j, { Date: v })} disabled={disabled} /></TableCell>
                                        <TableCell><QuarterChecks value={d.Portion} onChange={(v) => setDate(i, j, { Portion: v })} disabled={disabled} /></TableCell>
                                        <TableCell><SelectField label="Priority" value={d.Priority} options={PRIORITIES} onChange={(v) => setDate(i, j, { Priority: v })} disabled={disabled} minWidth={90} /></TableCell>
                                        <TableCell><RemoveButton disabled={disabled} onClick={() => setTarget(i, { dates: removeAt(t.dates, j) })} /></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <AddButton disabled={disabled} label="Add date option" onClick={() => setTarget(i, { dates: [...t.dates, emptySpecificDate(Math.min(t.dates.length + 1, 10))] })} />
                    </Paper>
                ))}
            </Stack>
            <AddButton disabled={disabled} label="Add target" onClick={() => setTargets([...targets, emptySpecificTarget()])} />
            <SpecificSummary targets={targets} />
        </Box>
    )
}

export const SpecificSummary = ({ targets }: { targets: SpecificTarget[] }) => {
    const rows = specificSummary(targets)
    if (!rows.length) return null
    return (
        <Box sx={{ mt: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Instrument request summary</Typography>
            <Table size="small" sx={{ width: 'auto' }}>
                <TableHead><TableRow><TableCell>Instrument</TableCell><TableCell>Targets</TableCell><TableCell>Observations</TableCell><TableCell>Total time</TableCell></TableRow></TableHead>
                <TableBody>
                    {rows.map(([inst, count, nights, time]) => (
                        <TableRow key={inst}><TableCell>{inst}</TableCell><TableCell align="center">{count}</TableCell><TableCell align="center">{nights}</TableCell><TableCell>{nightsLabel(time)}</TableCell></TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    )
}
