import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CssBaseline from '@mui/material/CssBaseline';
import Link from '@mui/material/Link';
import { ThemeProvider } from '@mui/material/styles';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { StringParam, useQueryParams } from 'use-query-params';
import { handleTheme } from './theme.tsx';
import { TopBar } from './top_bar.tsx';
import { config } from './config.tsx';
import { LoadState } from './load_state.tsx';
import { useFetch } from './use_fetch.tsx';
import { fullName, load_current_user, NOT_LOGGED_IN, UserContext } from './user.tsx';
import { CoverSheetPage } from './coversheet/coversheet_page.tsx';
import { MyCoverSheets } from './coversheet/my_cover_sheets.tsx';
import './print.css';

const theme = handleTheme()

// 2027A_U012, 2027A_E003
const SEMID = /^\d{4}[AB]_[A-Z]\d{3}$/

function App() {
    // ?semid=2027A_U012 opens a cover sheet, ?view=new starts one, no params lists the user's sheets.
    const [query, setQuery] = useQueryParams({ semid: StringParam, view: StringParam })
    const { data: user, loading, error } = useFetch(load_current_user, [])

    // Untrusted URL input is narrowed to known values before use.
    const semid = query.semid && SEMID.test(query.semid) ? query.semid : undefined
    const isNew = !semid && query.view === 'new'

    useEffect(() => {
        document.title = semid ? `Cover Sheet ${semid}` : 'WMKO Observing Proposal Cover Sheet'
    }, [semid])

    const openSheet = (s?: string) => setQuery({ semid: s, view: undefined }, 'replace')
    const newSheet = () => setQuery({ semid: undefined, view: 'new' }, 'replace')

    let content
    if (error === NOT_LOGGED_IN) {
        content = (
            <Alert severity="warning">
                Please <Link href={config.login_url}>log in to your Keck Observing account</Link> to submit a cover sheet.
            </Alert>
        )
    }
    else if (user && (semid || isNew)) {
        // key: a new semid (created, copied or renamed) remounts the page with fresh state.
        content = <CoverSheetPage key={semid ?? 'new'} semid={semid} onOpenSheet={openSheet} onShowList={() => openSheet(undefined)} />
    }
    else if (user) content = <MyCoverSheets onOpen={openSheet} onNew={newSheet} />

    return (
        <ThemeProvider theme={theme}>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <CssBaseline />
                <Box sx={{ p: 2, maxWidth: 1400, mx: 'auto' }}>
                    <TopBar userName={user ? fullName(user.info) : undefined} onMyCoverSheets={() => openSheet(undefined)} onNewCoverSheet={newSheet} />
                    {config.mock_api && (
                        <Alert severity="info" className="no-print" sx={{ mb: 2 }}>
                            Mock API: nothing is sent to the server. Data is kept in this browser (localStorage key "coversheet-mock-db").
                        </Alert>
                    )}
                    <LoadState loading={loading} error={error === NOT_LOGGED_IN ? undefined : error}>
                        <UserContext.Provider value={user}>{content}</UserContext.Provider>
                    </LoadState>
                </Box>
            </LocalizationProvider>
        </ThemeProvider>
    )
}

export default App
