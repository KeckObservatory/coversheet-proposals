// Read-only view of a whole cover sheet: the review step and the printed/PDF copy. Follows the
// layout of createPDF() in coversheet.inc.
import React from 'react';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
    CadenceDetails, ClassicalDetails, CoverSheet, EngineeringDetails, ProgramDetails, SemesterConfig, SpecificDetails, ToODetails,
} from '../api/proposals_api.ts';
import { nightsLabel, quartersLabel, telescopeOf, timeLabel, usesTargetList, moonColor } from './coversheet_utils.ts';
import { CadenceSummary } from './details/cadence_form.tsx';
import { SpecificSummary } from './details/specific_form.tsx';

const Section = ({ title, children }: { title: string, children: React.ReactNode }) => (
    <section style={{ marginTop: 16 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, textDecoration: 'underline' }}>{title}</Typography>
        {children}
    </section>
)

// Label/value rows, like the PDF's grey label cells.
const Fields = ({ rows }: { rows: [string, React.ReactNode][] }) => (
    <Table size="small" sx={{ maxWidth: 900 }}>
        <TableBody>
            {rows.map(([label, value]) => (
                <TableRow key={label}>
                    <TableCell component="th" variant="head" sx={{ width: 200, verticalAlign: 'top' }}>{label}</TableCell>
                    <TableCell sx={{ whiteSpace: 'pre-wrap' }}>{value}</TableCell>
                </TableRow>
            ))}
        </TableBody>
    </Table>
)

const Grid = ({ head, rows }: { head: string[], rows: React.ReactNode[][] }) => (
    <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ width: 'auto' }}>
            <TableHead><TableRow>{head.map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
                {rows.map((r, i) => <TableRow key={i}>{r.map((c, j) => <TableCell key={j}>{c}</TableCell>)}</TableRow>)}
            </TableBody>
        </Table>
    </Box>
)

const yesNo = (v: 0 | 1) => (v ? 'Yes' : 'No')

interface Props {
    sheet: CoverSheet,
    cfg: SemesterConfig,
}

export function CoverSheetView({ sheet, cfg }: Props) {
    const info = sheet.programInformation
    const pi = sheet.pi
    return (
        <Box>
            <Box sx={{ textAlign: 'center', mb: 2 }}>
                <Typography variant="h6">W. M. Keck Observatory</Typography>
                <Typography variant="h6">Proposal Cover Sheet {sheet.semid}</Typography>
                <Typography variant="caption">
                    {sheet.stage === 'submitted' ? 'Submitted' : 'DRAFT (not submitted)'} · printed {new Date().toISOString().slice(0, 16).replace('T', ' ')} UT
                </Typography>
            </Box>

            <Section title="PI contact information">
                {pi
                    ? (
                        <Fields rows={[
                            ['Title', pi.Title], ['First name', pi.FirstName], ['Middle name', pi.MiddleName], ['Last name', pi.LastName],
                            ['Email', pi.Email], ['Phone', pi.Phone], ['Address', pi.Address], ['Allocating institution', info.AllocInst],
                            ...(info.AllocInst === 'CIT' ? [['Priority', pi.Priority] as [string, React.ReactNode]] : []),
                            ['Category', pi.Category],
                        ]} />
                    )
                    : <Typography color="error">No PI entered.</Typography>}
            </Section>

            <Section title="Collaborators">
                {sheet.cois.length
                    ? <Grid head={['Category', 'First name', 'Middle name', 'Last name', 'Email']} rows={sheet.cois.map((c) => [c.Category, c.FirstName, c.MiddleName, c.LastName, c.Email])} />
                    : <Typography>None</Typography>}
            </Section>

            <Section title="Program information">
                <Fields rows={[
                    ['Type', info.ProgramType ?? ''],
                    ['Title', info.ProgramTitle],
                    ['Summary', info.ProgramSummary],
                    ['Nights to complete', info.NightsToComplete ?? ''],
                    ['Proprietary period', info.ProprietaryPeriod !== null ? `${info.ProprietaryPeriod} months` : ''],
                    ['PP justification', info.PPJustification],
                    ['Special requests', info.SpecialRequests],
                    ['KOA access for collaborators and observers', yesNo(info.KoaAccess)],
                    ['KOA access for the CPS team (KPF)', yesNo(info.KpfAccess)],
                ]} />
            </Section>

            {sheet.programDetails
                ? <DetailsView details={sheet.programDetails} cfg={cfg} />
                : <Section title="Program details"><Typography color="error">Not entered.</Typography></Section>}

            {usesTargetList(info.ProgramType) && sheet.targets.length > 0 && (
                <Section title="Priority coordinates">
                    <Grid head={['Target', 'RA', 'DEC', 'Epoch', 'Priority']} rows={[...sheet.targets].sort((a, b) => a.Priority - b.Priority).map((t) => [t.Target, t.RA, t.DECL, t.Epoch, t.Priority])} />
                </Section>
            )}
        </Box>
    )
}

function DetailsView({ details, cfg }: { details: ProgramDetails, cfg: SemesterConfig }) {
    switch (details.type) {
        case 'Classical': return <ClassicalView d={details} cfg={cfg} />
        case 'Cadence': return <CadenceView d={details} />
        case 'Specific': return <SpecificView d={details} />
        case 'ToO': return <ToOView d={details} />
        case 'Engineering': return <EngineeringView d={details} cfg={cfg} />
    }
}

function ClassicalView({ d, cfg }: { d: ClassicalDetails, cfg: SemesterConfig }) {
    return (
        <Section title="Classical proposal information">
            <Grid head={['Instrument', 'Portion of night', 'Number of nights', 'Total time requested']} rows={d.instruments.map((r) => [r.Instrument, timeLabel(r.Portion), r.Blocks, nightsLabel(r.Total)])} />
            {d.avoidDates.length > 0 && (
                <>
                    <Typography sx={{ fontWeight: 700, mt: 1 }}>Dates to avoid</Typography>
                    {d.avoidDates.map((a, i) => <Typography key={i}>{a.AvoidStartDate} to {a.AvoidEndDate}</Typography>)}
                </>
            )}
            <Typography sx={{ fontWeight: 700, mt: 1 }}>Scheduling preferences (P = preferred, A = acceptable, X = cannot observe)</Typography>
            <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ width: 'auto' }}>
                    <TableHead>
                        <TableRow>
                            <TableCell>Moon</TableCell><TableCell>Dates</TableCell><TableCell>LST @ midnight</TableCell>
                            {d.instruments.map((r, i) => <TableCell key={i} align="center">{r.Instrument}<br />{nightsLabel(r.Total)}</TableCell>)}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {cfg.moonPeriods.map((m, p) => (
                            <TableRow key={p}>
                                <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase) }}>{m.phase}</TableCell>
                                <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase), whiteSpace: 'nowrap' }}>{m.dates}</TableCell>
                                <TableCell className="pax-cell" sx={{ bgcolor: moonColor(m.phase) }} align="center">{m.lstMidnight}</TableCell>
                                {d.instruments.map((r, i) => <TableCell key={i} align="center">{r.PAX[p] === '-' ? '' : r.PAX[p]}</TableCell>)}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Box>
        </Section>
    )
}

function CadenceView({ d }: { d: CadenceDetails }) {
    return (
        <Section title="Cadence proposal information">
            <Fields rows={[['Twilight observing?', d.Twilight]]} />
            {d.Twilight === 'Yes'
                ? <Grid head={['Instruments']} rows={d.twilightInstruments.map((i) => [i])} />
                : (
                    <>
                        <Grid
                            head={['Instrument', 'Date', 'Range', 'Time requested', 'Part of night', 'Consecutive nights']}
                            rows={d.runs.map((r) => [r.Instrument, r.Date, `+/- ${r.DayRange} days`, timeLabel(r.Time), quartersLabel(r.Portion), r.Nights])}
                        />
                        <CadenceSummary runs={d.runs} />
                    </>
                )}
        </Section>
    )
}

function SpecificView({ d }: { d: SpecificDetails }) {
    return (
        <Section title="Specific proposal information">
            {d.targets.map((t, i) => (
                <Box key={i} sx={{ mb: 1 }}>
                    <Grid head={['Target', 'RA', 'DEC', 'Epoch', 'Instrument', 'Time req.', '# Obsv']} rows={[[t.Target, t.RA, t.DECL, t.Epoch, t.Instrument, timeLabel(t.Time), t.Nights]]} />
                    <Box sx={{ pl: 4 }}>
                        <Grid
                            head={['Date options (HST)', 'Part of night', 'Priority']}
                            rows={[...t.dates].sort((a, b) => a.Priority - b.Priority || a.Date.localeCompare(b.Date)).map((dt) => [dt.Date, quartersLabel(dt.Portion), dt.Priority])}
                        />
                    </Box>
                </Box>
            ))}
            <SpecificSummary targets={d.targets} />
        </Section>
    )
}

function ToOView({ d }: { d: ToODetails }) {
    return (
        <Section title="ToO proposal information">
            <Fields rows={[
                ['Hours for partner interrupts', d.tooHoursPartner],
                ['Hours for institution-only interrupts', d.tooHoursInstitution],
                ['Instruments', d.tooInstrument.join(', ')],
            ]} />
        </Section>
    )
}

function EngineeringView({ d, cfg }: { d: EngineeringDetails, cfg: SemesterConfig }) {
    const a = d.addition
    return (
        <Section title="Engineering proposal information">
            <Fields rows={[
                ['Supports a Keck project?', yesNo(a.ProjectSupport)],
                ['Project', a.Project],
                ['Data plan', a.DataPlan],
                ['Previous status', a.PreviousStatus],
            ]} />
            <Grid head={['Telescope', 'Date', 'Instrument', 'Hours', 'Type of engineering']} rows={d.runs.map((r) => [telescopeOf(cfg, r.Instrument), r.Date, r.Instrument, r.Hours, r.EngType])} />
        </Section>
    )
}
