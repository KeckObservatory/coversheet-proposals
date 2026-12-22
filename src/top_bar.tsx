import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { config } from './config.tsx';
import { keckColors } from './theme.tsx';

interface Props {
    userName?: string,
    onMyCoverSheets: () => void,
    onNewCoverSheet: () => void,
}

export function TopBar({ userName, onMyCoverSheets, onNewCoverSheet }: Props) {
    return (
        <Paper square className="no-print" sx={{ border: '2px solid #000', bgcolor: keckColors.tableBody, mb: 2 }}>
            <Box sx={{ textAlign: 'center', pt: 1 }}>
                <img src={config.logo_url} alt="W. M. Keck Observatory" style={{ maxWidth: '100%' }} />
            </Box>
            <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap sx={{ p: 1.5 }}>
                <Typography variant="h6">{userName ? `Welcome ${userName}` : 'WMKO Observing Proposal Cover Sheet'}</Typography>
                <Stack direction="row" spacing={1}>
                    <Button variant="contained" onClick={onMyCoverSheets}>My cover sheets</Button>
                    <Button variant="contained" onClick={onNewCoverSheet}>New cover sheet</Button>
                    <Button variant="outlined" href={config.homepage_url} endIcon={<OpenInNewIcon />} target="_blank" rel="noopener noreferrer">
                        Observer homepage
                    </Button>
                </Stack>
            </Stack>
        </Paper>
    )
}
