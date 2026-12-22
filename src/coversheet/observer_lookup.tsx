import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { get_observers_by_last_name, ObserverInfo } from '../api/api_root.tsx';
import { config } from '../config.tsx';
import { decodeEntities } from './coversheet_utils.ts';

const MAX_RESULTS = 50

interface Props {
    label: string,
    onPick: (observer: ObserverInfo) => void,
    exclude?: number[], // ObsIds already on the sheet
    disabled?: boolean,
}

// Last-name lookup in the observers table (check_observer_name() in coversheetUtil.php).
export function ObserverLookup({ label, onPick, exclude = [], disabled }: Props) {
    const [name, setName] = useState('')
    const [results, setResults] = useState<ObserverInfo[] | undefined>()
    const [searching, setSearching] = useState(false)

    // Search after typing pauses, ignoring answers to older searches.
    useEffect(() => {
        const last = name.trim()
        if (!last) {
            setResults(undefined)
            return
        }
        let stale = false
        const timer = setTimeout(() => {
            setSearching(true)
            get_observers_by_last_name(last.slice(0, 32))
                .then((rows) => { if (!stale) setResults(rows) })
                .catch(() => { if (!stale) setResults([]) })
                .finally(() => { if (!stale) setSearching(false) })
        }, 300)
        return () => {
            stale = true
            clearTimeout(timer)
        }
    }, [name])

    const shown = (results ?? []).filter((r) => !exclude.includes(r.Id))

    return (
        <Box sx={{ position: 'relative', display: 'inline-block' }} className="no-print">
            <TextField
                size="small"
                label={label}
                placeholder="last name"
                value={name}
                disabled={disabled}
                onChange={(e) => setName(e.target.value)}
                InputProps={{ endAdornment: searching ? <CircularProgress size={16} /> : undefined }}
                sx={{ bgcolor: '#fff', minWidth: 260 }}
            />
            {results && (
                <Paper sx={{ position: 'absolute', zIndex: 10, mt: 0.5, minWidth: 340, maxHeight: 300, overflowY: 'auto', border: '2px solid purple' }}>
                    <List dense disablePadding>
                        {shown.slice(0, MAX_RESULTS).map((obsv) => (
                            <ListItemButton
                                key={obsv.Id}
                                onClick={() => {
                                    onPick(obsv)
                                    setName('')
                                }}
                            >
                                <ListItemText
                                    primary={`${decodeEntities(obsv.LastName)}, ${decodeEntities(obsv.FirstName)}${obsv.AllocInst ? ` (${obsv.AllocInst})` : ''}`}
                                    secondary={decodeEntities(obsv.Affiliation ?? '')}
                                />
                            </ListItemButton>
                        ))}
                        {shown.length === 0 && (
                            <Box sx={{ p: 1 }}>
                                <Typography variant="body2">No matching observer accounts.</Typography>
                                <Typography variant="body2">
                                    Everyone listed needs a <Link href={config.create_account_url} target="_blank" rel="noopener noreferrer">Keck Observer account</Link>.
                                </Typography>
                                <Button size="small" onClick={() => setName('')}>Close</Button>
                            </Box>
                        )}
                    </List>
                </Paper>
            )}
        </Box>
    )
}
