import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { EngineeringAddition, EngineeringDetails, EngineeringRun } from '../../api/proposals_api.ts';
import { ENG_HOURS, ENG_TYPES, instrumentOptions, telescopeOf, updateAt, removeAt } from '../coversheet_utils.ts';
import { DateField, SectionTitle, SelectField } from '../form_parts.tsx';
import { AddButton, FormProps, RemoveButton } from './rows.tsx';

const TEXT_MAX = 2000

export function EngineeringForm({ cfg, value, onChange, disabled }: FormProps<EngineeringDetails>) {
    const instruments = instrumentOptions(cfg, 'Engineering')
    const runs = value.runs
    const add = value.addition
    const setRuns = (next: EngineeringRun[]) => onChange({ ...value, runs: next })
    const setRun = (idx: number, patch: Partial<EngineeringRun>) => setRuns(updateAt(runs, idx, patch))
    const setAdd = (patch: Partial<EngineeringAddition>) => onChange({ ...value, addition: { ...add, ...patch } })

    return (
        <Box>
            <SectionTitle>Engineering request</SectionTitle>
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography>Does this request support a Keck project?</Typography>
                <RadioGroup row value={String(add.ProjectSupport)} onChange={(e) => setAdd({ ProjectSupport: e.target.value === '1' ? 1 : 0 })}>
                    <FormControlLabel value="1" control={<Radio size="small" />} label="Yes" disabled={disabled} />
                    <FormControlLabel value="0" control={<Radio size="small" />} label="No" disabled={disabled} />
                </RadioGroup>
                {add.ProjectSupport === 1 && (
                    <TextField size="small" label="Which project?" value={add.Project} onChange={(e) => setAdd({ Project: e.target.value })} disabled={disabled} sx={{ minWidth: 280 }} />
                )}
            </Stack>
            <Stack spacing={2} sx={{ mt: 2, maxWidth: 900 }}>
                <TextField
                    label="Plan for data reduction, analysis and reporting"
                    value={add.DataPlan}
                    onChange={(e) => setAdd({ DataPlan: e.target.value.slice(0, TEXT_MAX) })}
                    disabled={disabled}
                    helperText={`${add.DataPlan.length} / ${TEXT_MAX}`}
                    multiline
                    minRows={5}
                />
                <TextField
                    label="Status and progress from previous engineering time"
                    value={add.PreviousStatus}
                    onChange={(e) => setAdd({ PreviousStatus: e.target.value.slice(0, TEXT_MAX) })}
                    disabled={disabled}
                    helperText={`${add.PreviousStatus.length} / ${TEXT_MAX}`}
                    multiline
                    minRows={5}
                />
            </Stack>

            <SectionTitle>Engineering dates</SectionTitle>
            <Table size="small" sx={{ width: 'auto' }}>
                <TableHead>
                    <TableRow>
                        <TableCell>Date (HST)</TableCell>
                        <TableCell>Instrument</TableCell>
                        <TableCell>Telescope</TableCell>
                        <TableCell>Hours</TableCell>
                        <TableCell>Type of engineering</TableCell>
                        <TableCell />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {runs.map((r, i) => (
                        <TableRow key={r.ID ?? `new-${i}`}>
                            <TableCell><DateField label="Date" value={r.Date} min={cfg.startDate} max={cfg.endDate} onChange={(v) => setRun(i, { Date: v })} disabled={disabled} /></TableCell>
                            <TableCell><SelectField label="Instrument" value={r.Instrument} options={instruments} onChange={(v) => setRun(i, { Instrument: v })} disabled={disabled} minWidth={170} allowEmpty /></TableCell>
                            <TableCell>{telescopeOf(cfg, r.Instrument)}</TableCell>
                            <TableCell><SelectField label="Hours" value={r.Hours} options={ENG_HOURS} onChange={(v) => setRun(i, { Hours: v })} disabled={disabled} minWidth={80} /></TableCell>
                            <TableCell><SelectField label="Type" value={r.EngType} options={ENG_TYPES} onChange={(v) => setRun(i, { EngType: v })} disabled={disabled} /></TableCell>
                            <TableCell><RemoveButton disabled={disabled || runs.length === 1} onClick={() => setRuns(removeAt(runs, i))} /></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <AddButton disabled={disabled} label="Add date" onClick={() => setRuns([...runs, { Date: '', Instrument: '', Hours: 1, EngType: 'Instrument' }])} />
        </Box>
    )
}
