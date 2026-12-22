import React from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';

interface Props {
    open: boolean,
    title?: string,
    children: React.ReactNode,
    onClose: () => void,
    // With onConfirm the dialog asks Ok/Cancel, otherwise it only shows Ok.
    onConfirm?: () => void,
    confirmText?: string,
}

// Replaces the tingle.js popups (create_popup_msg / create_popup_confirm).
export const MessageDialog = ({ open, title, children, onClose, onConfirm, confirmText = 'Ok' }: Props) => (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        {title && <DialogTitle>{title}</DialogTitle>}
        <DialogContent>{children}</DialogContent>
        <DialogActions>
            {onConfirm && <Button color="error" onClick={onClose}>Cancel</Button>}
            <Button
                variant="contained"
                onClick={() => {
                    onClose()
                    onConfirm?.()
                }}
            >
                {onConfirm ? confirmText : 'Ok'}
            </Button>
        </DialogActions>
    </Dialog>
)
