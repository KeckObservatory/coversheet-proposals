import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import { ObserverInfo, UserInfo } from '../api/api_root.tsx';
import { Contact, ContactType, CoverSheet, update_contact_information } from '../api/proposals_api.ts';
import { useUser } from '../user.tsx';
import { CATEGORIES, checkCois, checkPi, CIT_PRIORITIES, decodeEntities } from './coversheet_utils.ts';
import { SaveBar, SectionTitle, SelectField } from './form_parts.tsx';
import { ObserverLookup } from './observer_lookup.tsx';
import { useAction } from './form_utils.ts';

const fromUser = (u: UserInfo): Contact => ({
    ObsId: u.Id, Title: u.Title, FirstName: u.FirstName, MiddleName: u.MiddleName, LastName: u.LastName,
    Email: u.Email, Phone: u.Phone, Category: CATEGORIES.includes(u.Category ?? '') ? u.Category ?? '' : '', Priority: null,
})

// The lookup doesn't return contact details; the API copies them from the observer account.
const fromObserver = (o: ObserverInfo): Contact => ({
    ObsId: o.Id, FirstName: decodeEntities(o.FirstName), LastName: decodeEntities(o.LastName), Category: '', Priority: null,
})

interface Props {
    type: ContactType,
    sheet: CoverSheet,
    onSaved: () => void,
}

export function ContactStep({ type, sheet, onSaved }: Props) {
    return type === 'PI' ? <PiStep sheet={sheet} onSaved={onSaved} /> : <CoiStep sheet={sheet} onSaved={onSaved} />
}

function PiStep({ sheet, onSaved }: Omit<Props, 'type'>) {
    const user = useUser()
    // Defaults to the logged-in user, as the PHP form does.
    const [pi, setPi] = useState<Contact>(sheet.pi ?? fromUser(user.info))
    const [showErrors, setShowErrors] = useState(false)
    const save = useAction()
    const allocInst = sheet.programInformation.AllocInst
    const isCit = allocInst === 'CIT'
    const errors = checkPi(pi, allocInst)
    const disabled = !sheet.editable

    const rows: [string, string | undefined][] = [
        ['Title', pi.Title], ['First name', pi.FirstName], ['Middle name', pi.MiddleName], ['Last name', pi.LastName],
        ['Email', pi.Email], ['Phone', pi.Phone], ['Address', pi.Address],
    ]

    return (
        <Box>
            <SectionTitle>Principal Investigator</SectionTitle>
            {!disabled && (
                <Box sx={{ mb: 2 }}>
                    <ObserverLookup label="Change PI" exclude={[pi.ObsId]} onPick={(o) => setPi({ ...fromObserver(o), Priority: pi.Priority })} />
                </Box>
            )}
            <Table size="small" sx={{ maxWidth: 700 }}>
                <TableBody>
                    {rows.map(([label, value]) => (
                        <TableRow key={label}>
                            <TableCell component="th" sx={{ width: 160, fontWeight: 700 }}>{label}</TableCell>
                            <TableCell sx={{ whiteSpace: 'pre-line' }}>{value || <Typography variant="body2" color="text.secondary">from the observer account</Typography>}</TableCell>
                        </TableRow>
                    ))}
                    <TableRow>
                        <TableCell component="th" sx={{ fontWeight: 700 }}>Allocating institution</TableCell>
                        <TableCell>{allocInst} <Typography component="span" variant="body2" color="text.secondary">(change it on the Start step)</Typography></TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell component="th" sx={{ fontWeight: 700 }}>Category</TableCell>
                        <TableCell>
                            <SelectField label="Category" value={pi.Category} options={CATEGORIES} onChange={(c) => setPi({ ...pi, Category: c })} disabled={disabled} error={showErrors && !pi.Category} minWidth={240} allowEmpty />
                        </TableCell>
                    </TableRow>
                    {isCit && (
                        <TableRow>
                            <TableCell component="th" sx={{ fontWeight: 700 }}>Priority</TableCell>
                            <TableCell>
                                <SelectField label="Priority" value={pi.Priority ?? ''} options={CIT_PRIORITIES} onChange={(p) => setPi({ ...pi, Priority: p })} disabled={disabled} error={showErrors && !pi.Priority} allowEmpty />
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
            <Typography variant="body2" sx={{ mt: 1 }}>
                Email, phone and address come from the PI's Keck Observer account. Ask them to update their profile if these are out of date.
            </Typography>
            {!disabled && (
                <SaveBar
                    busy={save.busy}
                    error={save.error}
                    errors={showErrors ? errors : []}
                    onSave={() => {
                        setShowErrors(true)
                        if (errors.length) return
                        save.run(async () => {
                            await update_contact_information(sheet.semid, 'PI', [{ ...pi, Priority: isCit ? pi.Priority : null }])
                            onSaved()
                        })
                    }}
                />
            )}
        </Box>
    )
}

function CoiStep({ sheet, onSaved }: Omit<Props, 'type'>) {
    const [cois, setCois] = useState<Contact[]>(sheet.cois)
    const [showErrors, setShowErrors] = useState(false)
    const save = useAction()
    const errors = checkCois(cois, sheet.pi)
    const disabled = !sheet.editable

    const setCategory = (obsid: number, category: string) => setCois(cois.map((c) => (c.ObsId === obsid ? { ...c, Category: category } : c)))

    return (
        <Box>
            <SectionTitle>Collaborators</SectionTitle>
            <Typography variant="body2" sx={{ mb: 2 }}>
                Collaborators get program access for planning and execution. Leave the list empty if there are none; you can
                add people later, until the semester starts.
            </Typography>
            {!disabled && (
                <Box sx={{ mb: 2 }}>
                    <ObserverLookup
                        label="Add collaborator"
                        exclude={[...cois.map((c) => c.ObsId), ...(sheet.pi ? [sheet.pi.ObsId] : [])]}
                        onPick={(o) => setCois([...cois, fromObserver(o)])}
                    />
                </Box>
            )}
            {cois.length === 0
                ? <Typography>No collaborators.</Typography>
                : (
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Category</TableCell>
                                <TableCell>First name</TableCell>
                                <TableCell>Middle name</TableCell>
                                <TableCell>Last name</TableCell>
                                <TableCell>Email</TableCell>
                                {!disabled && <TableCell />}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {cois.map((c) => (
                                <TableRow key={c.ObsId}>
                                    <TableCell>
                                        <SelectField label="Category" value={c.Category} options={CATEGORIES} onChange={(v) => setCategory(c.ObsId, v)} disabled={disabled} error={showErrors && !c.Category} minWidth={220} allowEmpty />
                                    </TableCell>
                                    <TableCell>{c.FirstName}</TableCell>
                                    <TableCell>{c.MiddleName}</TableCell>
                                    <TableCell>{c.LastName}</TableCell>
                                    <TableCell>{c.Email ?? <Typography variant="body2" color="text.secondary">from the observer account</Typography>}</TableCell>
                                    {!disabled && (
                                        <TableCell>
                                            <Tooltip title="Remove">
                                                <IconButton onClick={() => setCois(cois.filter((x) => x.ObsId !== c.ObsId))}><DeleteIcon /></IconButton>
                                            </Tooltip>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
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
                            await update_contact_information(sheet.semid, 'COI', cois)
                            onSaved()
                        })
                    }}
                />
            )}
        </Box>
    )
}
