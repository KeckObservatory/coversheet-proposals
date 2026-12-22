import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { CoverSheet, Target, update_target_list } from '../api/proposals_api.ts';
import { checkTargets, emptyTarget, PRIORITIES, targetsRequired, updateAt, removeAt } from './coversheet_utils.ts';
import { SaveBar, SectionTitle, SelectField } from './form_parts.tsx';
import { AddButton, RemoveButton } from './details/rows.tsx';
import { useAction } from './form_utils.ts';

interface Props {
    sheet: CoverSheet,
    onSaved: () => void,
}

export function TargetsStep({ sheet, onSaved }: Props) {
    const required = targetsRequired(sheet.programDetails)
    const [targets, setTargets] = useState<Target[]>(sheet.targets.length || !required ? sheet.targets : [emptyTarget()])
    const [showErrors, setShowErrors] = useState(false)
    const save = useAction()
    const disabled = !sheet.editable
    const errors = checkTargets(targets, required)
    const setTarget = (idx: number, patch: Partial<Target>) => setTargets(updateAt(targets, idx, patch))

    return (
        <Box>
            <SectionTitle>Priority target coordinates</SectionTitle>
            {!sheet.completed.programDetails && <Alert severity="info" sx={{ mb: 1 }}>Save the program details first.</Alert>}
            <Typography variant="body2" sx={{ mb: 1 }}>
                {required
                    ? 'List the program\'s priority targets (1 = highest priority).'
                    : 'Optional: KPF-CC targets are submitted on the KPF-CC target submission page instead.'}
            </Typography>
            <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ width: 'auto' }}>
                    <TableHead>
                        <TableRow><TableCell>Target</TableCell><TableCell>RA</TableCell><TableCell>DEC</TableCell><TableCell>Epoch</TableCell><TableCell>Priority</TableCell><TableCell /></TableRow>
                    </TableHead>
                    <TableBody>
                        {targets.map((t, i) => (
                            <TableRow key={t.ID ?? `new-${i}`}>
                                <TableCell><TextField size="small" label="Target name" value={t.Target} inputProps={{ maxLength: 40 }} onChange={(e) => setTarget(i, { Target: e.target.value })} disabled={disabled} /></TableCell>
                                <TableCell><TextField size="small" label="RA" placeholder="hh:mm:ss.ss" value={t.RA} inputProps={{ maxLength: 12 }} onChange={(e) => setTarget(i, { RA: e.target.value })} disabled={disabled} sx={{ width: 130 }} /></TableCell>
                                <TableCell><TextField size="small" label="DEC" placeholder="+dd:mm:ss.ss" value={t.DECL} inputProps={{ maxLength: 12 }} onChange={(e) => setTarget(i, { DECL: e.target.value })} disabled={disabled} sx={{ width: 130 }} /></TableCell>
                                <TableCell><TextField size="small" label="Epoch" value={t.Epoch} inputProps={{ maxLength: 7 }} onChange={(e) => setTarget(i, { Epoch: e.target.value })} disabled={disabled} sx={{ width: 90 }} /></TableCell>
                                <TableCell><SelectField label="Priority" value={t.Priority} options={PRIORITIES} onChange={(v) => setTarget(i, { Priority: v })} disabled={disabled} minWidth={90} /></TableCell>
                                <TableCell><RemoveButton disabled={disabled} onClick={() => setTargets(removeAt(targets, i))} /></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Box>
            <AddButton disabled={disabled} label="Add target" onClick={() => setTargets([...targets, emptyTarget(Math.min(targets.length + 1, 10))])} />
            {!disabled && (
                <SaveBar
                    busy={save.busy}
                    error={save.error}
                    errors={showErrors ? errors : []}
                    onSave={() => {
                        setShowErrors(true)
                        if (errors.length) return
                        save.run(async () => {
                            await update_target_list(sheet.semid, targets)
                            onSaved()
                        })
                    }}
                />
            )}
        </Box>
    )
}
