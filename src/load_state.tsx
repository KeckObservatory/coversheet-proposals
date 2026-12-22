import React from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';

interface Props {
    loading: boolean,
    error?: string,
    children: React.ReactNode,
}

export const LoadState = ({ loading, error, children }: Props) => {
    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
                <CircularProgress sx={{ color: '#000' }} size={80} />
            </Box>
        )
    }
    if (error) return <Alert severity="error" sx={{ m: 2 }}>Failed to load data: {error}</Alert>
    return <>{children}</>
}
