import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { CoverSheet, ProgramDetails, SemesterConfig, update_program_details } from '../api/proposals_api.ts';
import { config } from '../config.tsx';
import { checkDetails, emptyDetails, usesKpfcc } from './coversheet_utils.ts';
import { SaveBar, SectionTitle } from './form_parts.tsx';
import { ClassicalForm } from './details/classical_form.tsx';
import { CadenceForm } from './details/cadence_form.tsx';
import { SpecificForm } from './details/specific_form.tsx';
import { ToOForm } from './details/too_form.tsx';
import { EngineeringForm } from './details/engineering_form.tsx';
import { useAction } from './form_utils.ts';

interface Props {
    cfg: SemesterConfig,
    sheet: CoverSheet,
    onSaved: () => void,
}

// Saved details of the right type, or a blank form. PAX lists are padded or cut to this
// semester's moon periods.
const initialDetails = (sheet: CoverSheet, cfg: SemesterConfig): ProgramDetails | null => {
    const type = sheet.programInformation.ProgramType
    if (!type) return null
    const saved = sheet.programDetails
    if (!saved || saved.type !== type) return emptyDetails(type, cfg)
    if (saved.type === 'Classical') {
        return {
            ...saved,
            instruments: saved.instruments.map((r) => ({ ...r, PAX: cfg.moonPeriods.map((_, i) => r.PAX[i] ?? '-') })),
        }
    }
    return saved
}

export function DetailsStep({ cfg, sheet, onSaved }: Props) {
    const [details, setDetails] = useState<ProgramDetails | null>(initialDetails(sheet, cfg))
    const [showErrors, setShowErrors] = useState(false)
    const save = useAction()
    const disabled = !sheet.editable

    if (!details) return <Alert severity="info">Choose a program type on the Program information step first.</Alert>

    const errors = checkDetails(details, cfg)
    const formProps = { cfg, disabled }
    let form
    switch (details.type) {
        case 'Classical': form = <ClassicalForm {...formProps} value={details} onChange={setDetails} />; break
        case 'Cadence': form = <CadenceForm {...formProps} value={details} onChange={setDetails} />; break
        case 'Specific': form = <SpecificForm {...formProps} value={details} onChange={setDetails} />; break
        case 'ToO': form = <ToOForm {...formProps} value={details} onChange={setDetails} />; break
        case 'Engineering': form = <EngineeringForm {...formProps} value={details} onChange={setDetails} />; break
    }

    return (
        <Box>
            <SectionTitle>{details.type} program details</SectionTitle>
            {form}
            {usesKpfcc(details) && (
                <Alert severity="info" sx={{ mt: 2 }}>
                    KPF-CC targets are submitted separately, at the <Link href={config.kpfcc_url} target="_blank" rel="noopener noreferrer">KPF-CC target submission page</Link>.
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
                            await update_program_details(sheet.semid, details)
                            onSaved()
                        })
                    }}
                />
            )}
        </Box>
    )
}
