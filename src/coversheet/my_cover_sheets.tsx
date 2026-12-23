import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { get_my_cover_sheets, get_semester_config } from '../api/proposals_api.ts';
import { LoadState } from '../load_state.tsx';
import { useFetch } from '../use_fetch.tsx';
import { useUser } from '../user.tsx';
import { StageChip } from './form_parts.tsx';
import { tableBodySx } from './form_utils.ts';

interface Props {
    onOpen: (semid: string) => void,
    onNew: () => void,
}

export function MyCoverSheets({ onOpen, onNew }: Props) {
    const user = useUser()
    const { data, loading, error } = useFetch(
        () => Promise.all([get_semester_config(), get_my_cover_sheets(user.info.Id)]),
        [user.info.Id],
    )
    const [cfg, sheets] = data ?? [undefined, []]

    return (
        <Paper sx={{ p: 2, ...tableBodySx }}>
            <Typography variant="h5" align="center">WMKO Observing Proposal Cover Sheet</Typography>
            <LoadState loading={loading} error={error}>
                {cfg && (
                    <Typography align="center" sx={{ mb: 2 }}>
                        Semester {cfg.semester} is {cfg.open ? 'open for cover sheets' : 'not open yet'}.
                    </Typography>
                )}
                <Stack direction="row" justifyContent="center" sx={{ mb: 2 }}>
                    <Button variant="contained" onClick={onNew} disabled={!cfg?.open}>Start a new cover sheet{cfg ? ` for ${cfg.semester}` : ''}</Button>
                </Stack>
                <Typography variant="h6">My cover sheets</Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>Cover sheets you submitted, or are the PI or a collaborator on. Open one to edit it, review it, or copy it to a new semester.</Typography>
                {sheets.length === 0
                    ? <Typography>No cover sheets yet.</Typography>
                    : (
                        <Box sx={{ overflowX: 'auto' }}>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>SEMID</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Type</TableCell>
                                        <TableCell>Title</TableCell>
                                        <TableCell>Institution</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {sheets.map((s) => (
                                        <TableRow key={s.semid} hover>
                                            <TableCell><Link component="button" onClick={() => onOpen(s.semid)}>{s.semid}</Link></TableCell>
                                            <TableCell><StageChip stage={s.Stage} /></TableCell>
                                            <TableCell>{s.ProgramType ?? ''}</TableCell>
                                            <TableCell>{s.ProgramTitle}</TableCell>
                                            <TableCell>{s.AllocInst}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    )}
            </LoadState>
        </Paper>
    )
}
