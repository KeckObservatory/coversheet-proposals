import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ToODetails } from '../../api/proposals_api.ts';
import { config } from '../../config.tsx';
import { instrumentOptions, TOO_HOURS } from '../coversheet_utils.ts';
import { SectionTitle, SelectField } from '../form_parts.tsx';
import { FormProps } from './rows.tsx';

export function ToOForm({ cfg, value, onChange, disabled }: FormProps<ToODetails>) {
    const instruments = instrumentOptions(cfg, 'ToO')
    return (
        <Box>
            <SectionTitle>ToO proposal information</SectionTitle>
            <Typography variant="body2" sx={{ mb: 1 }}>
                See the <Link href={config.policy_url('ToO')} target="_blank" rel="noopener noreferrer">ToO policy</Link>. Total
                time requested for all instruments:
            </Typography>
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
                <SelectField label="Hours" value={value.tooHoursPartner} options={TOO_HOURS} onChange={(v) => onChange({ ...value, tooHoursPartner: v })} disabled={disabled} minWidth={90} />
                <Typography>hours for <strong>PARTNER</strong> interrupts</Typography>
                <SelectField label="Hours" value={value.tooHoursInstitution} options={TOO_HOURS} onChange={(v) => onChange({ ...value, tooHoursInstitution: v })} disabled={disabled} minWidth={90} />
                <Typography>hours for <strong>INSTITUTION ONLY</strong> interrupts</Typography>
            </Stack>
            <SectionTitle>Instruments</SectionTitle>
            <FormGroup row>
                {instruments.map((inst) => (
                    <FormControlLabel
                        key={inst}
                        sx={{ width: 200 }}
                        label={inst}
                        control={
                            <Checkbox
                                checked={value.tooInstrument.includes(inst)}
                                disabled={disabled}
                                onChange={(e) => onChange({
                                    ...value,
                                    tooInstrument: e.target.checked ? [...value.tooInstrument, inst] : value.tooInstrument.filter((i) => i !== inst),
                                })}
                            />
                        }
                    />
                ))}
            </FormGroup>
        </Box>
    )
}
