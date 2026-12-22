import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import PrintIcon from '@mui/icons-material/Print';
import { CoverSheet, delete_cover_sheet, SemesterConfig, Stage, submit_cover_sheet } from '../api/proposals_api.ts';
import { config } from '../config.tsx';
import { MessageDialog } from '../message_dialog.tsx';
import { checkCoverSheet, usesKpfcc } from './coversheet_utils.ts';
import { ErrorList } from './form_parts.tsx';
import { CoverSheetView } from './cover_sheet_view.tsx';
import { useAction } from './form_utils.ts';

interface Props {
    cfg: SemesterConfig,
    sheet: CoverSheet,
    onChanged: () => Promise<void>,
    onDeleted: () => void,
}

export function ReviewStep({ cfg, sheet, onChanged, onDeleted }: Props) {
    const action = useAction()
    const [confirm, setConfirm] = useState<'submit' | 'draft' | 'delete'>()
    const [notice, setNotice] = useState<string>()
    const missing = checkCoverSheet(sheet, cfg)
    const submitted = sheet.stage === 'submitted'
    const canSubmit = !submitted && sheet.editable
    const canUnsubmit = submitted && sheet.permissions.canChangeStage

    const setStage = (stage: Stage) => action.run(async () => {
        await submit_cover_sheet(sheet.semid, stage)
        await onChanged()
        setNotice(stage === 'submitted' ? `${sheet.semid} has been submitted.` : `${sheet.semid} is a draft again. Edit it, then submit it again.`)
    })

    return (
        <Box>
            <Box className="no-print">
                {notice && <Alert severity="success" sx={{ mb: 1 }}>{notice}</Alert>}
                {canSubmit && <ErrorList errors={missing} title="Before submitting, please complete:" />}
                {canSubmit && !missing.length && <Alert severity="info" sx={{ mb: 1 }}>Please check the cover sheet below, then submit it.</Alert>}
                {usesKpfcc(sheet.programDetails) && (
                    <Alert severity="info" sx={{ mb: 1 }}>
                        Please submit your KPF-CC target information at the <Link href={config.kpfcc_url} target="_blank" rel="noopener noreferrer">KPF-CC target submission page</Link>.
                    </Alert>
                )}
                {action.error && <Alert severity="error" sx={{ mb: 1 }}>{action.error}</Alert>}
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                    <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>Print / save as PDF</Button>
                    {canSubmit && <Button variant="contained" color="success" disabled={action.busy || missing.length > 0} onClick={() => setConfirm('submit')}>Submit cover sheet</Button>}
                    {canUnsubmit && <Button variant="contained" color="warning" disabled={action.busy} onClick={() => setConfirm('draft')}>Set back to draft</Button>}
                    {sheet.permissions.canDelete && <Button color="error" variant="outlined" disabled={action.busy} onClick={() => setConfirm('delete')}>Delete draft</Button>}
                    {action.busy && <CircularProgress size={20} />}
                </Stack>
            </Box>

            <CoverSheetView sheet={sheet} cfg={cfg} />

            <MessageDialog
                open={confirm === 'submit'}
                title={`Submit ${sheet.semid}?`}
                confirmText="Submit"
                onClose={() => setConfirm(undefined)}
                onConfirm={() => setStage('submitted')}
            >
                Once submitted the cover sheet is read only. You can set it back to draft to change it until semester {sheet.semester} starts.
            </MessageDialog>
            <MessageDialog
                open={confirm === 'draft'}
                title={`Set ${sheet.semid} back to draft?`}
                confirmText="Set to draft"
                onClose={() => setConfirm(undefined)}
                onConfirm={() => setStage('draft')}
            >
                The cover sheet will no longer count as submitted until you submit it again.
            </MessageDialog>
            <MessageDialog
                open={confirm === 'delete'}
                title={`Delete ${sheet.semid}?`}
                confirmText="Delete"
                onClose={() => setConfirm(undefined)}
                onConfirm={() => action.run(async () => {
                    await delete_cover_sheet(sheet.semid)
                    onDeleted()
                })}
            >
                The draft cover sheet will be removed from your list.
            </MessageDialog>
        </Box>
    )
}
