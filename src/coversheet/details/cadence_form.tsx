import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { CadenceDetails, CadenceRun } from '../../api/proposals_api.ts';
import { CADENCE_TIMES, DAY_RANGES, emptyCadenceRun, instrumentOptions, NIGHTS, nightsLabel, updateAt, removeAt, cadenceSummary } from '../coversheet_utils.ts';
import { DateField, SectionTitle, SelectField } from '../form_parts.tsx';
import { AddButton, FormProps, QuarterChecks, RemoveButton } from './rows.tsx';

export function CadenceForm({ cfg, value, onChange, disabled }: FormProps<CadenceDetails>) {
    const instruments = instrumentOptions(cfg, 'Cadence')
    const runs = value.runs
    const setRuns = (next: CadenceRun[]) => onChange({ ...value, runs: next })
    const setRun = (idx: number, patch: Partial<CadenceRun>) => setRuns(updateAt(runs, idx, patch))

    return (
        <Box>
            <SectionTitle>Twilight observing</SectionTitle>
            <RadioGroup row value={value.Twilight} onChange={(e) => onChange({ ...value, Twilight: e.target.value === 'Yes' ? 'Yes' : 'No' })}>
                <FormControlLabel value="No" control={<Radio />} label="No, regular cadence runs" disabled={disabled} />
                <FormControlLabel value="Yes" control={<Radio />} label="Yes, a twilight cadence program" disabled={disabled} />
            </RadioGroup>

            {value.Twilight === 'Yes'
                ? (
                    <>
                        <Typography variant="body2" sx={{ mt: 1 }}>Choose the twilight instruments. Each one is requested as a single 0.1-night slot in the 4th quarter.</Typography>
                        <FormGroup row>
                            {cfg.twilightInstruments.map((inst) => (
                                <FormControlLabel
                                    key={inst}
                                    label={inst}
                                    control={
                                        <Checkbox
                                            checked={value.twilightInstruments.includes(inst)}
                                            disabled={disabled}
                                            onChange={(e) => onChange({
                                                ...value,
                                                twilightInstruments: e.target.checked ? [...value.twilightInstruments, inst] : value.twilightInstruments.filter((i) => i !== inst),
                                            })}
                                        />
                                    }
                                />
                            ))}
                        </FormGroup>
                    </>
                )
                : (
                    <>
                        <SectionTitle>Cadence runs</SectionTitle>
                        <Box sx={{ overflowX: 'auto' }}>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Instrument</TableCell>
                                        <TableCell>Date (HST)</TableCell>
                                        <TableCell>Range (+/- days)</TableCell>
                                        <TableCell>Time requested</TableCell>
                                        <TableCell>Part of night</TableCell>
                                        <TableCell>Consecutive nights</TableCell>
                                        <TableCell />
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {runs.map((r, i) => (
                                        <TableRow key={r.ID ?? `new-${i}`}>
                                            <TableCell><SelectField label="Instrument" value={r.Instrument} options={instruments} onChange={(v) => setRun(i, { Instrument: v })} disabled={disabled} minWidth={170} allowEmpty /></TableCell>
                                            <TableCell><DateField label="Date" value={r.Date} min={cfg.startDate} max={cfg.endDate} onChange={(v) => setRun(i, { Date: v })} disabled={disabled} /></TableCell>
                                            <TableCell><SelectField label="Days" value={r.DayRange} options={DAY_RANGES} onChange={(v) => setRun(i, { DayRange: v })} disabled={disabled} minWidth={80} /></TableCell>
                                            <TableCell><SelectField label="Time" value={r.Time} options={CADENCE_TIMES} onChange={(v) => setRun(i, { Time: v })} disabled={disabled} minWidth={110} /></TableCell>
                                            <TableCell><QuarterChecks value={r.Portion} onChange={(v) => setRun(i, { Portion: v })} disabled={disabled} /></TableCell>
                                            <TableCell><SelectField label="Nights" value={r.Nights} options={NIGHTS} onChange={(v) => setRun(i, { Nights: v })} disabled={disabled} minWidth={80} /></TableCell>
                                            <TableCell><RemoveButton disabled={disabled || runs.length === 1} onClick={() => setRuns(removeAt(runs, i))} /></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                        <AddButton disabled={disabled} label="Add run" onClick={() => setRuns([...runs, emptyCadenceRun()])} />
                        <CadenceSummary runs={runs} />
                    </>
                )}
        </Box>
    )
}

export const CadenceSummary = ({ runs }: { runs: CadenceRun[] }) => {
    const rows = cadenceSummary(runs)
    if (!rows.length) return null
    return (
        <Box sx={{ mt: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Instrument request summary</Typography>
            <Table size="small" sx={{ width: 'auto' }}>
                <TableHead><TableRow><TableCell>Instrument</TableCell><TableCell>Runs</TableCell><TableCell>Total time</TableCell></TableRow></TableHead>
                <TableBody>
                    {rows.map(([inst, count, time]) => (
                        <TableRow key={inst}><TableCell>{inst}</TableCell><TableCell align="center">{count}</TableCell><TableCell>{nightsLabel(time)}</TableCell></TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    )
}
