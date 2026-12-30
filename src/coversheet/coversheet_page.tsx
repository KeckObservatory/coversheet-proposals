import { useCallback, useEffect, useMemo, useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import EditIcon from '@mui/icons-material/Edit';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { CoverSheet, get_cover_sheet, get_semester_config, SemesterConfig } from '../api/proposals_api.ts';
import { LoadState } from '../load_state.tsx';
import { useUser } from '../user.tsx';
import { semesterOf, usesTargetList } from './coversheet_utils.ts';
import { StageChip } from './form_parts.tsx';
import { StartStep } from './start_step.tsx';
import { ContactStep } from './contact_step.tsx';
import { ProgramInfoStep } from './program_info_step.tsx';
import { DetailsStep } from './details_step.tsx';
import { TargetsStep } from './targets_step.tsx';
import { ReviewStep } from './review_step.tsx';
import { lockMessage, errorMessage, tableBodySx } from './form_utils.ts';

type StepKey = 'start' | 'pi' | 'cois' | 'info' | 'details' | 'targets' | 'review'

// The step being shown. MUI draws a saved step with the same check mark whether or not it is
// open, so the open one gets its own icon, colour and highlighted label.
const CURRENT_STEP_COLOR = '#C55A00' // dark orange: stands apart from the blue checks, white icon stays legible
const CurrentStepIcon = () => (
    <Box sx={{
        width: 24, height: 24, borderRadius: '50%', bgcolor: CURRENT_STEP_COLOR, color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 3px ${CURRENT_STEP_COLOR}55`,
    }}>
        <EditIcon sx={{ fontSize: 15 }} />
    </Box>
)
const currentStepSx = {
    '& .MuiStepLabel-label, & .MuiStepLabel-label.Mui-active, & .MuiStepLabel-label.Mui-completed': {
        fontWeight: 700,
        color: CURRENT_STEP_COLOR,
    },
}

const STEP_LABELS: Record<StepKey, string> = {
    start: 'Start',
    pi: 'Principal Investigator',
    cois: 'Collaborators',
    info: 'Program information',
    details: 'Program details',
    targets: 'Priority targets',
    review: 'Review and submit',
}

const stepsFor = (sheet?: CoverSheet): StepKey[] => {
    const type = sheet?.programInformation.ProgramType ?? null
    // Before a type is chosen the targets step is shown, since most programs have one.
    const targets = type === null || usesTargetList(type)
    return ['start', 'pi', 'cois', 'info', 'details', ...(targets ? ['targets' as StepKey] : []), 'review']
}

const isDone = (key: StepKey, sheet?: CoverSheet): boolean => {
    if (!sheet) return false
    switch (key) {
        case 'start': return true
        case 'pi': return sheet.completed.pi
        case 'cois': return sheet.completed.cois
        case 'info': return sheet.completed.programInformation
        case 'details': return sheet.completed.programDetails
        case 'targets': return sheet.completed.targets
        case 'review': return sheet.stage === 'submitted'
    }
}

// The step to open on: review for read-only sheets, otherwise the first one not saved yet.
const firstOpenStep = (steps: StepKey[], sheet?: CoverSheet): StepKey => {
    if (sheet && !sheet.editable) return 'review'
    return steps.find((k) => !isDone(k, sheet)) ?? 'review'
}

interface Props {
    semid?: string,
    onOpenSheet: (semid: string) => void,
    onShowList: () => void,
}

export function CoverSheetPage({ semid, onOpenSheet, onShowList }: Props) {
    const [cfg, setCfg] = useState<SemesterConfig>()
    const [sheet, setSheet] = useState<CoverSheet>()
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string>()
    const [active, setActive] = useState<StepKey>('start')
    const obsid = useUser().info.Id

    // Loads the semester config and the sheet. Reloads keep showing the old data meanwhile.
    const load = useCallback(async (): Promise<CoverSheet | undefined> => {
        const [c, s] = await Promise.all([
            get_semester_config(semid ? semesterOf(semid) : undefined),
            semid ? get_cover_sheet(semid, obsid) : Promise.resolve(undefined),
        ])
        setCfg(c)
        setSheet(s)
        return s
    }, [semid, obsid])

    useEffect(() => {
        let stale = false
        setLoading(true)
        load()
            .then((s) => { if (!stale) setActive(firstOpenStep(stepsFor(s), s)) })
            .catch((err) => { if (!stale) setError(errorMessage(err)) })
            .finally(() => { if (!stale) setLoading(false) })
        return () => { stale = true }
    }, [load])

    const steps = useMemo(() => stepsFor(sheet), [sheet])
    const editable = !!sheet?.editable

    // A step can be opened once every step before it has been saved. Read-only sheets can be
    // looked through freely.
    const reachable = (key: StepKey): boolean => {
        if (!sheet) return key === 'start'
        if (!editable) return true
        const idx = steps.indexOf(key)
        return steps.slice(0, idx).filter((k) => k !== 'review').every((k) => isDone(k, sheet))
    }

    // Called by a step after it saved. A new semid (started, copied, renamed) reopens the page.
    const onSaved = async (from: StepKey, newSemid?: string) => {
        if (newSemid && newSemid !== semid) {
            onOpenSheet(newSemid)
            return
        }
        const s = await load()
        const newSteps = stepsFor(s)
        const next = newSteps[newSteps.indexOf(from) + 1] ?? 'review'
        // Only move on if the user is still on the step that saved.
        setActive((current) => (current === from ? next : current))
    }

    if (loading || error) return <LoadState loading={loading} error={error}>{null}</LoadState>
    if (!cfg) return null

    const activeKey = steps.includes(active) ? active : 'review'

    let content
    switch (activeKey) {
        case 'start':
            content = <StartStep cfg={cfg} sheet={sheet} onSaved={(s) => onSaved('start', s)} onDeleted={onShowList} />
            break
        case 'pi':
            content = sheet && <ContactStep type="PI" sheet={sheet} onSaved={() => onSaved('pi')} />
            break
        case 'cois':
            content = sheet && <ContactStep type="COI" sheet={sheet} onSaved={() => onSaved('cois')} />
            break
        case 'info':
            content = sheet && <ProgramInfoStep cfg={cfg} sheet={sheet} onSaved={() => onSaved('info')} />
            break
        case 'details':
            content = sheet && <DetailsStep cfg={cfg} sheet={sheet} onSaved={() => onSaved('details')} />
            break
        case 'targets':
            content = sheet && <TargetsStep sheet={sheet} onSaved={() => onSaved('targets')} />
            break
        case 'review':
            content = sheet && <ReviewStep cfg={cfg} sheet={sheet} onChanged={() => onSaved('review')} onDeleted={onShowList} />
            break
    }

    return (
        <Paper sx={{ p: 2, ...tableBodySx }} className="print-area">
            <Box className="no-print">
                <Typography variant="h5" align="center">WMKO Observing Proposal Cover Sheet</Typography>
                <Typography variant="h6" align="center">Semester {sheet?.semester ?? cfg.semester}</Typography>
                {sheet && (
                    <Stack direction="row" spacing={1} justifyContent="center" alignItems="center" sx={{ mb: 1 }}>
                        <Typography variant="h6">{sheet.semid}</Typography>
                        <StageChip stage={sheet.stage} />
                    </Stack>
                )}
                {sheet && !editable && <Alert severity="info" sx={{ mb: 1 }}>{lockMessage(sheet.lockReason)}</Alert>}
                <InfoPanels cfg={cfg} />
                <Alert severity="warning" sx={{ my: 1 }}>
                    The PI and collaborators listed on this form must have a Keck Observer account. Use the last name lookup to
                    add people, and make sure their account profile is up to date. PI and collaborators get program access for
                    planning and execution (e.g. ToOs). The full list of Co-Investigators can be given in the final proposal.
                </Alert>
                <Stepper nonLinear activeStep={steps.indexOf(activeKey)} alternativeLabel sx={{ my: 2 }}>
                    {steps.map((key) => {
                        const current = key === activeKey
                        return (
                            <Step key={key} completed={isDone(key, sheet)} disabled={!reachable(key)}>
                                <StepButton
                                    onClick={() => setActive(key)}
                                    icon={current ? <CurrentStepIcon /> : undefined}
                                    aria-current={current ? 'step' : undefined}
                                    sx={current ? currentStepSx : undefined}
                                >
                                    {STEP_LABELS[key]}
                                </StepButton>
                            </Step>
                        )
                    })}
                </Stepper>
            </Box>
            <Box sx={{ bgcolor: '#fff', p: 2, border: '1px solid #aaa' }}>{content}</Box>
        </Paper>
    )
}

// The collapsible help sections from the PHP page (config/Instructions.html etc.). The HTML comes
// from the semester configuration on the server.
function InfoPanels({ cfg }: { cfg: SemesterConfig }) {
    const panels: [string, string | undefined][] = [
        ['Instructions', cfg.instructionsHtml],
        ['Instrument availability and scheduling notes (please review)', cfg.availabilityHtml],
        ['Cadence example', cfg.cadenceExampleHtml],
    ]
    return (
        <Box sx={{ my: 1 }}>
            {panels.filter(([, html]) => html).map(([title, html]) => (
                <Accordion key={title} disableGutters>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}><strong>{title}</strong></AccordionSummary>
                    <AccordionDetails><div dangerouslySetInnerHTML={{ __html: html ?? '' }} /></AccordionDetails>
                </Accordion>
            ))}
        </Box>
    )
}
