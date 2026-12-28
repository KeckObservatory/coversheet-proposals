import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
    copy_cover_sheet, CoverSheet, delete_cover_sheet, get_my_cover_sheets, SemesterConfig, start_cover_sheet, update_alloc_inst,
} from '../api/proposals_api.ts';
import { MessageDialog } from '../message_dialog.tsx';
import { useFetch } from '../use_fetch.tsx';
import { useUser } from '../user.tsx';
import { allocInstOptions, crossesEngineering, ENGINEERING, isEngineeringSemid } from './coversheet_utils.ts';
import { SaveBar, SectionTitle, SelectField } from './form_parts.tsx';
import { useAction } from './form_utils.ts';

interface Props {
    cfg: SemesterConfig,
    sheet?: CoverSheet,
    onSaved: (semid: string) => void,
    onDeleted: () => void,
}

export function StartStep({ cfg, sheet, onSaved, onDeleted }: Props) {
    return sheet
        ? <ExistingSheet cfg={cfg} sheet={sheet} onSaved={onSaved} onDeleted={onDeleted} />
        : <NewSheet cfg={cfg} onSaved={onSaved} />
}

function NewSheet({ cfg, onSaved }: { cfg: SemesterConfig, onSaved: (semid: string) => void }) {
    const user = useUser()
    const allocInsts = allocInstOptions(cfg, user.isStaff)
    const [allocInst, setAllocInst] = useState(allocInsts.includes(user.info.AllocInst) ? user.info.AllocInst : '')
    const start = useAction()

    const { data: past = [] } = useFetch(() => get_my_cover_sheets(user.info.Id), [user.info.Id])
    const [source, setSource] = useState('')
    const [copyAllocInst, setCopyAllocInst] = useState('')
    const [copyWarnings, setCopyWarnings] = useState<{ semid: string, warnings: string[] }>()
    const copy = useAction()
    const sourceSheet = past.find((p) => p.semid === source)
    const copyCrosses = !!sourceSheet && !!copyAllocInst && crossesEngineering(sourceSheet.ProgramType === 'Engineering', copyAllocInst)

    if (!cfg.open) return <Alert severity="info">Semester {cfg.semester} is not open for cover sheets yet.</Alert>

    return (
        <Box>
            <SectionTitle>Start a new cover sheet for {cfg.semester}</SectionTitle>
            <Typography variant="body2" sx={{ mb: 2 }}>
                This creates the cover sheet and its SEMID. You can save it as a draft and come back to it at any time before
                the semester starts.
            </Typography>
            <SelectField label="Allocating institution" value={allocInst} options={allocInsts} onChange={setAllocInst} minWidth={240} allowEmpty />
            {allocInst === ENGINEERING && (
                <Typography variant="body2" sx={{ mt: 1 }}>Engineering cover sheets get an E SEMID and are always Engineering programs.</Typography>
            )}
            <SaveBar
                label="Start cover sheet"
                busy={start.busy}
                error={start.error}
                disabled={!allocInst}
                onSave={() => start.run(async () => {
                    const res = await start_cover_sheet(cfg.semester, allocInst)
                    onSaved(res.semid)
                })}
            />

            <Divider sx={{ my: 3 }} />
            <SectionTitle>Or copy a past cover sheet</SectionTitle>
            {past.length === 0
                ? <Typography variant="body2">You have no cover sheets to copy.</Typography>
                : (
                    <>
                        <Typography variant="body2" sx={{ mb: 2 }}>
                            Makes a new {cfg.semester} draft from one of your cover sheets. Dates, dates to avoid and Classical
                            P/A/X preferences belong to the old semester, so they are left blank for you to fill in.
                        </Typography>
                        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                            <SelectField
                                label="Cover sheet to copy"
                                value={source}
                                options={past.map((p) => ({ value: p.semid, label: `${p.semid} ${p.ProgramTitle ? `- ${p.ProgramTitle}` : ''}` }))}
                                onChange={(s) => {
                                    setSource(s)
                                    const src = past.find((p) => p.semid === s)
                                    setCopyAllocInst(src && allocInsts.includes(src.AllocInst) ? src.AllocInst : '')
                                }}
                                minWidth={360}
                                allowEmpty
                            />
                            <SelectField label="Allocating institution" value={copyAllocInst} options={allocInsts} onChange={setCopyAllocInst} minWidth={240} allowEmpty />
                        </Stack>
                        {copyCrosses && (
                            <Alert severity="warning" sx={{ mt: 1 }}>
                                Copying {copyAllocInst === ENGINEERING ? 'into' : 'out of'} Engineering leaves out the program type, program
                                details and targets. You will fill them in again.
                            </Alert>
                        )}
                        <SaveBar
                            label={`Copy to ${cfg.semester}`}
                            busy={copy.busy}
                            error={copy.error}
                            disabled={!source || !copyAllocInst}
                            onSave={() => copy.run(async () => {
                                const res = await copy_cover_sheet(source, cfg.semester, copyAllocInst)
                                if (res.warnings?.length) setCopyWarnings({ semid: res.semid, warnings: res.warnings })
                                else onSaved(res.semid)
                            })}
                        />
                    </>
                )}
            <MessageDialog open={!!copyWarnings} title={`Copied to ${copyWarnings?.semid}`} onClose={() => copyWarnings && onSaved(copyWarnings.semid)}>
                <ul>{copyWarnings?.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
            </MessageDialog>
        </Box>
    )
}

function ExistingSheet({ cfg, sheet, onSaved, onDeleted }: Props & { sheet: CoverSheet }) {
    const user = useUser()
    const current = sheet.programInformation.AllocInst
    const allocInsts = allocInstOptions(cfg, user.isStaff, current)
    const [allocInst, setAllocInst] = useState(current)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const save = useAction()
    const remove = useAction()
    const newLetter = cfg.allocInsts[allocInst]
    const renames = allocInst !== current && `_${newLetter}` !== sheet.semid.match(/_[A-Z]/)?.[0]
    const crosses = allocInst !== current && crossesEngineering(isEngineeringSemid(sheet.semid), allocInst)

    return (
        <Box>
            <SectionTitle>Cover sheet {sheet.semid}</SectionTitle>
            <Typography sx={{ mb: 2 }}>Semester: <strong>{sheet.semester}</strong></Typography>
            <SelectField label="Allocating institution" value={allocInst} options={allocInsts} onChange={setAllocInst} disabled={!sheet.editable} minWidth={240} />
            {renames && (
                <Alert severity="info" sx={{ mt: 1 }}>
                    Changing to {allocInst} changes the SEMID to {sheet.semid.replace(/_[A-Z]/, `_${newLetter}`)}.
                </Alert>
            )}
            {crosses && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                    Moving this cover sheet {allocInst === ENGINEERING ? 'into' : 'out of'} Engineering clears its program type, program
                    details and targets. You will fill them in again.
                </Alert>
            )}
            <SaveBar
                label={allocInst === current ? 'Continue' : 'Change institution and continue'}
                busy={save.busy}
                error={save.error ?? remove.error}
                onSave={() => save.run(async () => {
                    if (allocInst === current || !sheet.editable) {
                        onSaved(sheet.semid)
                        return
                    }
                    const res = await update_alloc_inst(sheet.semid, allocInst)
                    onSaved(res.semid)
                })}
            >
                {sheet.permissions.canDelete && (
                    <Button color="error" variant="outlined" onClick={() => setConfirmDelete(true)} disabled={remove.busy}>Delete this cover sheet</Button>
                )}
            </SaveBar>
            <MessageDialog
                open={confirmDelete}
                title={`Delete ${sheet.semid}?`}
                confirmText="Delete"
                onClose={() => setConfirmDelete(false)}
                onConfirm={() => remove.run(async () => {
                    await delete_cover_sheet(sheet.semid)
                    onDeleted()
                })}
            >
                The draft cover sheet will be removed from your list.
            </MessageDialog>
        </Box>
    )
}
