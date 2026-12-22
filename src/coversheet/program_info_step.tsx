import { ReactNode, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import Link from '@mui/material/Link';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { CoverSheet, ProgramInformationInput, ProgramType, SemesterConfig, update_program_information } from '../api/proposals_api.ts';
import { config } from '../config.tsx';
import {
    checkProgramInformation, defaultProprietaryPeriod, isEngineeringSemid, POLICY_TYPES, PROGRAM_TYPE_DESCRIPTIONS, SUMMARY_MAX,
} from './coversheet_utils.ts';
import { SaveBar, SectionTitle } from './form_parts.tsx';
import { useAction } from './form_utils.ts';

interface Props {
    cfg: SemesterConfig,
    sheet: CoverSheet,
    onSaved: () => void,
}

const toInput = (sheet: CoverSheet, cfg: SemesterConfig): ProgramInformationInput => {
    const p = sheet.programInformation
    return {
        ProgramType: p.ProgramType,
        ProgramTitle: p.ProgramTitle ?? '',
        ProgramSummary: p.ProgramSummary ?? '',
        NightsToComplete: p.NightsToComplete,
        ProprietaryPeriod: p.ProprietaryPeriod ?? defaultProprietaryPeriod(cfg, p.AllocInst),
        PPJustification: p.PPJustification ?? '',
        SpecialRequests: p.SpecialRequests ?? '',
        KoaAccess: p.KoaAccess ?? 0,
        KpfAccess: p.KpfAccess ?? 0,
    }
}

const numberOrNull = (text: string): number | null => (text.trim() === '' || isNaN(Number(text)) ? null : Number(text))

export function ProgramInfoStep({ cfg, sheet, onSaved }: Props) {
    const [info, setInfo] = useState<ProgramInformationInput>(toInput(sheet, cfg))
    const [showErrors, setShowErrors] = useState(false)
    const save = useAction()
    const disabled = !sheet.editable
    const allocInst = sheet.programInformation.AllocInst
    const engineering = isEngineeringSemid(sheet.semid)
    const errors = checkProgramInformation(info, allocInst, sheet.semid)
    const set = (patch: Partial<ProgramInformationInput>) => setInfo({ ...info, ...patch })
    const typeChanged = !!sheet.programInformation.ProgramType && info.ProgramType !== sheet.programInformation.ProgramType && sheet.completed.programDetails
    const defaultPP = defaultProprietaryPeriod(cfg, allocInst)

    // Engineering sheets (E SEMID, chosen on the Start step) can only be Engineering, and the
    // others can be anything but.
    const types = cfg.programTypes.filter((t) => (engineering ? t === 'Engineering' : t !== 'Engineering'))
    const typeDisabled = (t: ProgramType) => t === 'ToO' && allocInst === 'ANU-AAL'

    return (
        <Box>
            <SectionTitle>Data access</SectionTitle>
            <YesNo
                value={info.KoaAccess}
                onChange={(v) => set({ KoaAccess: v })}
                disabled={disabled}
                label={<>Does the PI grant <Link href={config.koa_info_url} target="_blank" rel="noopener noreferrer">KOA data access</Link> to all collaborators and observers for this program?</>}
            />
            <YesNo
                value={info.KpfAccess}
                onChange={(v) => set({ KpfAccess: v })}
                disabled={disabled}
                label={<>If this program includes KPF, does the PI grant <Link href={config.koa_info_url} target="_blank" rel="noopener noreferrer">KOA data access</Link> to the <Link href={config.cps_url} target="_blank" rel="noopener noreferrer">CPS team</Link> for instrument stability monitoring?</>}
            />

            <SectionTitle>Program information</SectionTitle>
            <Stack spacing={2} sx={{ maxWidth: 900 }}>
                <TextField
                    label="Title"
                    value={info.ProgramTitle}
                    onChange={(e) => set({ ProgramTitle: e.target.value })}
                    disabled={disabled}
                    error={showErrors && !info.ProgramTitle.trim()}
                    fullWidth
                    size="small"
                />
                <TextField
                    label="Program summary (for general distribution)"
                    value={info.ProgramSummary}
                    onChange={(e) => set({ ProgramSummary: e.target.value.slice(0, SUMMARY_MAX) })}
                    disabled={disabled}
                    error={showErrors && !info.ProgramSummary.trim()}
                    helperText={`${info.ProgramSummary.length} / ${SUMMARY_MAX} characters`}
                    multiline
                    minRows={6}
                    fullWidth
                />
                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                    <TextField
                        label="Nights needed beyond this semester"
                        type="number"
                        value={info.NightsToComplete ?? ''}
                        onChange={(e) => set({ NightsToComplete: numberOrNull(e.target.value) })}
                        disabled={disabled}
                        inputProps={{ min: 0, step: 0.5 }}
                        size="small"
                        sx={{ width: 280 }}
                    />
                    <TextField
                        label="Proprietary period (months)"
                        type="number"
                        value={info.ProprietaryPeriod ?? ''}
                        onChange={(e) => set({ ProprietaryPeriod: numberOrNull(e.target.value) })}
                        disabled={disabled}
                        error={showErrors && info.ProprietaryPeriod === null}
                        helperText={`Applies to all instruments and nights. Default for ${allocInst}: ${defaultPP} months`}
                        inputProps={{ min: 0 }}
                        size="small"
                        sx={{ width: 320 }}
                    />
                </Stack>
                <TextField
                    label="Proprietary period justification"
                    placeholder="Give a justification if the proprietary period is not the default"
                    value={info.PPJustification}
                    onChange={(e) => set({ PPJustification: e.target.value })}
                    disabled={disabled}
                    multiline
                    minRows={3}
                    fullWidth
                />
                <TextField
                    label="Special requests and comments"
                    value={info.SpecialRequests}
                    onChange={(e) => set({ SpecialRequests: e.target.value })}
                    disabled={disabled}
                    multiline
                    minRows={3}
                    fullWidth
                />
            </Stack>

            <SectionTitle>Program type</SectionTitle>
            <RadioGroup value={info.ProgramType ?? ''} onChange={(e) => set({ ProgramType: e.target.value as ProgramType })}>
                {types.map((t) => (
                    <FormControlLabel
                        key={t}
                        value={t}
                        disabled={disabled || typeDisabled(t)}
                        control={<Radio />}
                        label={
                            <span>
                                <strong>{t}</strong>: {PROGRAM_TYPE_DESCRIPTIONS[t]}
                                {POLICY_TYPES.includes(t) && <> (<Link href={config.policy_url(t)} target="_blank" rel="noopener noreferrer">{t} policy</Link>)</>}
                                {typeDisabled(t) && ` (not available to ${allocInst})`}
                            </span>
                        }
                    />
                ))}
            </RadioGroup>
            {typeChanged && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                    Changing the program type clears the program details you entered for {sheet.programInformation.ProgramType}
                    {info.ProgramType !== 'Classical' && info.ProgramType !== 'Cadence' ? ' and the priority target list' : ''}.
                </Alert>
            )}
            {!disabled && (
                <SaveBar
                    busy={save.busy}
                    error={save.error}
                    errors={showErrors ? errors : []}
                    onSave={() => {
                        setShowErrors(true)
                        if (errors.length) return
                        save.run(async () => {
                            await update_program_information(sheet.semid, info)
                            onSaved()
                        })
                    }}
                />
            )}
        </Box>
    )
}

interface YesNoProps {
    value: 0 | 1,
    onChange: (value: 0 | 1) => void,
    label: ReactNode,
    disabled: boolean,
}

const YesNo = ({ value, onChange, label, disabled }: YesNoProps) => (
    <Box sx={{ mb: 1 }}>
        <Typography>{label}</Typography>
        <RadioGroup row value={String(value)} onChange={(e) => onChange(e.target.value === '1' ? 1 : 0)}>
            <FormControlLabel value="0" control={<Radio size="small" />} label="No" disabled={disabled} />
            <FormControlLabel value="1" control={<Radio size="small" />} label="Yes" disabled={disabled} />
        </RadioGroup>
    </Box>
)
