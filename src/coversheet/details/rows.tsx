import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { SemesterConfig } from '../../api/proposals_api.ts';
import { QUARTERS } from '../coversheet_utils.ts';

export interface FormProps<T> {
    cfg: SemesterConfig,
    value: T,
    onChange: (value: T) => void,
    disabled: boolean,
}

export const RemoveButton = ({ onClick, disabled, title = 'Remove' }: { onClick: () => void, disabled: boolean, title?: string }) => {
    if (disabled) return null
    return (
        <Tooltip title={title}>
            <IconButton size="small" onClick={onClick} className="no-print"><DeleteIcon fontSize="small" /></IconButton>
        </Tooltip>
    )
}

export const AddButton = ({ onClick, disabled, label }: { onClick: () => void, disabled: boolean, label: string }) => {
    if (disabled) return null
    return <Button size="small" startIcon={<AddIcon />} onClick={onClick} className="no-print" sx={{ mt: 1 }}>{label}</Button>
}

// "Part of night" quarter checkboxes (1st-4th), stored as [1, 3] (the API joins them with ":").
export const QuarterChecks = ({ value, onChange, disabled }: { value: number[], onChange: (v: number[]) => void, disabled: boolean }) => (
    <Stack direction="row">
        {QUARTERS.map((q) => (
            <FormControlLabel
                key={q.value}
                sx={{ mr: 1 }}
                control={
                    <Checkbox
                        size="small"
                        sx={{ p: 0.5 }}
                        checked={value.includes(q.value)}
                        disabled={disabled}
                        onChange={(e) => onChange(e.target.checked ? [...value, q.value].sort() : value.filter((v) => v !== q.value))}
                    />
                }
                label={q.label}
            />
        ))}
    </Stack>
)
