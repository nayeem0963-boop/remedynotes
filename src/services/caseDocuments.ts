import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { strFromU8, unzipSync } from 'fflate'
import { rankRemedies } from './matching.ts'
import { symptomCategoryLabel } from './symptomCategory.ts'
import { parseWorkspace } from './workspaceStorage.ts'
import type { Remedy, SavedCase, Symptom, WorkspaceData } from '../types.ts'

const marker = 'REMEDYNOTES_RESTORE_V1:'
const markerEnd = ':END_REMEDYNOTES_RESTORE'
const maxFileBytes = 20 * 1024 * 1024
const maxDocumentBytes = 16 * 1024 * 1024
const maxSnapshotBytes = 6 * 1024 * 1024
const disclaimer = 'Illustrative, unvalidated associations; not a diagnosis or treatment recommendation. Homeopathy is not proven effective and must not replace evidence-based care.'
const restoreWarning = 'This Word file contains hidden restore data with the original case details and displayed remedy notes. Edits or deletions in Word do not change that snapshot or what will be imported.'

export function buildCaseDocuments(cases: SavedCase[], symptoms: Symptom[], remedies: Remedy[], remedyNotes: Record<string, string>) {
  const byId = new Map(symptoms.map((symptom) => [symptom.id, symptom]))
  const reports = cases.map((entry) => {
    const matches = rankRemedies({ symptoms: entry.items }, remedies, symptoms).slice(0, 5)
    return {
      entry,
      symptoms: entry.items.map((item) => {
        const symptom = byId.get(item.symptomId)
        return { label: symptom?.label ?? item.symptomId, category: symptom ? symptomCategoryLabel(symptom) : 'Unknown', weight: item.weight }
      }),
      matches,
      remedyNotes: matches.flatMap(({ remedy }) => {
        const note = Object.hasOwn(remedyNotes, remedy.id) ? remedyNotes[remedy.id] : ''
        return note ? [{ id: remedy.id, name: remedy.name, note }] : []
      }),
    }
  })
  const notes = Object.fromEntries(reports.flatMap((report) => report.remedyNotes.map(({ id, note }) => [id, note])))
  return { reports, snapshot: { version: 2 as const, cases, remedyNotes: notes } }
}

type CaseDocuments = ReturnType<typeof buildCaseDocuments>

function encodeSnapshot(snapshot: WorkspaceData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot))
  if (bytes.length > maxSnapshotBytes) throw new Error('The cases are too large for a Word restore snapshot. Export fewer cases or use an app backup.')
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  return btoa(binary)
}

export async function makeWordDocument(data: CaseDocuments): Promise<Blob> {
  const snapshot = encodeSnapshot(data.snapshot)
  const cell = (text: string, header = false) => new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text, bold: header, color: header ? '1E4635' : '30483D', size: 19 })] })],
    ...(header ? { shading: { fill: 'EAF2EB' } } : {}),
  })
  const table = (headers: string[], rows: string[][]) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: headers.map((header) => cell(header, true)), tableHeader: true }),
      ...rows.map((row) => new TableRow({ children: row.map((value) => cell(value)) }))],
  })
  const paragraphs = data.reports.flatMap((report, index) => {
    const heading = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 })
    const body = (text: string) => text.split(/\r?\n/).map((line) => new Paragraph({ text: line || ' ' }))
    const symptomRows = report.symptoms.map((item) => [item.label, item.category, `+${item.weight}`])
    const matchRows = report.matches.map((result, i) => [
      `${i + 1}. ${result.remedy.name} (${result.remedy.abbreviation})`, `${result.coverage}%`,
      `${result.matched.length}/${report.entry.items.length}`, result.remedy.keynote,
      result.conflicts.length ? `${result.conflicts.length} conflict(s)` : 'None recorded',
    ])
    return [
      new Paragraph({ text: 'Remedy Notes', heading: HeadingLevel.TITLE, pageBreakBefore: index > 0 }),
      new Paragraph({ text: report.entry.title || 'Untitled case', heading: HeadingLevel.HEADING_1 }),
      ...body(`Case ID: ${report.entry.id}\nAnonymous reference: ${report.entry.title || 'Untitled'}\nCase date: ${new Date(report.entry.savedAt).toLocaleString()}`),
      new Paragraph({ children: [new TextRun({ text: 'REFERENCE DATA · NOT PRESCRIBING GUIDANCE', bold: true, color: '1E4635', size: 20 })] }),
      ...body(disclaimer),
      heading('Recorded symptoms'),
      table(['Symptom', 'Category', 'Weight'], symptomRows),
      heading('Top remedy matches'),
      ...(matchRows.length ? [table(['Remedy', 'Coverage', 'Matched', 'Keynote', 'Conflicts'], matchRows)] : body('No sample matches recorded.')),
      heading('Practitioner case notes'),
      ...body(report.entry.notes || 'None'),
      heading('Personal remedy notes for displayed matches (workspace-wide)'),
      ...(report.remedyNotes.length ? report.remedyNotes.flatMap((note) => body(`${note.name}: ${note.note}`)) : body('None')),
      ...body(restoreWarning),
    ]
  })
  const document = new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 21, color: '30483D' } } } },
    sections: [{ children: [...paragraphs, new Paragraph({ children: [new TextRun({ text: `${marker}${snapshot}${markerEnd}`, vanish: true, size: 2 })] })] }],
  })
  return Packer.toBlob(document)
}

export function readWordSnapshot(bytes: Uint8Array, symptoms: Symptom[]): WorkspaceData {
  if (bytes.length > maxFileBytes) throw new Error('The Word file exceeds the 20 MB import limit.')
  let found = 0
  const files = unzipSync(bytes, { filter: (file) => {
    if (file.name !== 'word/document.xml') return false
    found++
    if (found > 1 || file.originalSize > maxDocumentBytes) throw new Error('The Word document is too large or invalid.')
    return true
  } })
  const xmlBytes = files['word/document.xml']
  if (!xmlBytes || found !== 1 || xmlBytes.length > maxDocumentBytes) throw new Error('This is not a supported Remedy Notes Word document.')
  const xml = strFromU8(xmlBytes)
  const start = xml.indexOf(marker)
  const end = xml.indexOf(markerEnd, start + marker.length)
  if (start < 0 || end < 0 || xml.indexOf(marker, start + marker.length) !== -1) throw new Error('No intact Remedy Notes restore data was found in this Word file.')
  const encoded = xml.slice(start + marker.length, end)
  if (encoded.length > Math.ceil(maxSnapshotBytes / 3) * 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) throw new Error('The Word restore data is invalid or too large.')
  const binary = atob(encoded)
  const payload = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  if (payload.length > maxSnapshotBytes) throw new Error('The Word restore data is too large.')
  return parseWorkspace(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payload)), symptoms)
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

export function createPrintableCaseHtml(data: CaseDocuments): string {
  const e = escapeHtml
  const rows = (items: string[][]) => items.map((item) => `<tr>${item.map((value) => `<td>${e(value)}</td>`).join('')}</tr>`).join('')
  const reports = data.reports.map((report) => `<section class="case"><header><div class="brand">Remedy Notes</div><h1>${e(report.entry.title || 'Untitled case')}</h1><p>Case ID: ${e(report.entry.id)}<br>Anonymous reference: ${e(report.entry.title || 'Untitled')}<br>Case date: ${e(new Date(report.entry.savedAt).toLocaleString())}</p></header><div class="notice">REFERENCE DATA · NOT PRESCRIBING GUIDANCE</div><p>${e(disclaimer)}</p>
    <h2>Recorded symptoms</h2><table><thead><tr><th>Symptom</th><th>Category</th><th>Weight</th></tr></thead><tbody>${rows(report.symptoms.map((item) => [item.label, item.category, `+${item.weight}`]))}</tbody></table>
    <h2>Top remedy matches</h2>${report.matches.length ? `<table><thead><tr><th>Remedy</th><th>Coverage</th><th>Matched</th><th>Keynote</th><th>Conflicts</th></tr></thead><tbody>${rows(report.matches.map((result, i) => [`${i + 1}. ${result.remedy.name} (${result.remedy.abbreviation})`, `${result.coverage}%`, `${result.matched.length}/${report.entry.items.length}`, result.remedy.keynote, result.conflicts.length ? `${result.conflicts.length} conflict(s)` : 'None recorded']))}</tbody></table>` : '<p>No sample matches recorded.</p>'}
    <h2>Practitioner case notes</h2><p class="notes">${e(report.entry.notes || 'None')}</p><h2>Personal remedy notes for displayed matches (workspace-wide)</h2>${report.remedyNotes.length ? report.remedyNotes.map((note) => `<p class="notes"><strong>${e(note.name)}:</strong> ${e(note.note)}</p>`).join('') : '<p>None</p>'}</section>`).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Remedy Notes case report</title><style>@page{size:auto;margin:15mm}body{font-family:Arial,sans-serif;color:#30483d;font-size:10pt;line-height:1.45}h1{font-family:Georgia,serif;color:#1e4635;font-size:22pt;margin:5px 0}h2{font-family:Georgia,serif;color:#1e4635;font-size:14pt;margin:18px 0 7px}.brand{font-family:Georgia,serif;color:#1e4635;font-size:16pt}.notice{padding:7px;background:#fbf8f0;color:#6b604b;font-size:9pt;font-weight:bold;letter-spacing:.5px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:9pt}th,td{border:1px solid #e2e8e3;padding:6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#eaf2eb;color:#1e4635}tr{break-inside:avoid}.notes{white-space:pre-wrap;overflow-wrap:anywhere}.case+.case{break-before:page}</style></head><body>${reports}</body></html>`
}

export function printCaseDocuments(data: CaseDocuments, onError: (message: string) => void): void {
  const frame = document.createElement('iframe')
  frame.title = 'Printable case report'
  frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px;top:0;border:0'
  frame.onload = () => {
    const printWindow = frame.contentWindow
    if (!printWindow) { frame.remove(); onError('Could not open the print dialog.'); return }
    printWindow.addEventListener('afterprint', () => frame.remove(), { once: true })
    try { printWindow.focus(); printWindow.print() }
    catch { frame.remove(); onError('Could not open the print dialog. Check your browser settings.') }
  }
  frame.srcdoc = createPrintableCaseHtml(data)
  document.body.appendChild(frame)
}
