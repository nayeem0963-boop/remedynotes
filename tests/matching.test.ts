import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { rankRemedies, searchSymptoms } from '../src/services/matching.ts'
import { formatCaseSummary } from '../src/services/caseSummary.ts'
import { buildComparison } from '../src/services/comparison.ts'
import { defaultSettings, mergeWorkspace, parseWorkspace, readWorkspace, removeLegacyCases, workspaceKey, workspaceStorageBytes } from '../src/services/workspaceStorage.ts'
import { buildAnalytics } from '../src/services/analytics.ts'
import { remedies, symptoms } from '../src/data/repertory.ts'
import { essentialSymptomIds, popularSymptomGroups } from '../src/data/popularSymptoms.ts'
import { customSymptomFromId, customSymptomId } from '../src/data/customSymptoms.ts'
import type { CaseQuery, Remedy, Symptom } from '../src/types.ts'

const remedy = (name: string, symptomIds: string[]): Remedy => ({
  id: name, name, symptomIds, commonName: '', abbreviation: '', color: '', keynote: 'Keynote',
  description: '', mental: '', physical: '', modalities: '', comparison: '', potencies: '', clinicalNotes: '',
})
const entries: Symptom[] = [
  { id: 'head', label: 'Head', category: 'location', aliases: ['headache'] },
  { id: 'thirst', label: 'Thirst', category: 'general' },
  { id: 'worse-motion', label: 'Worse from motion', category: 'modality', modality: { direction: 'worse', factor: 'motion' } },
  { id: 'better-motion', label: 'Better from motion', category: 'modality', modality: { direction: 'better', factor: 'motion' } },
  { id: 'better-cold', label: 'Better from cold', category: 'modality', modality: { direction: 'better', factor: 'cold' } },
]

test('ranks direct weighted matches and rewards aligned modalities separately from coverage', () => {
  const query: CaseQuery = { symptoms: [{ symptomId: 'head', weight: 1 }, { symptomId: 'worse-motion', weight: 3 }, { symptomId: 'thirst', weight: 2 }] }
  const results = rankRemedies(query, [remedy('A', ['head', 'worse-motion']), remedy('B', ['head', 'thirst'])], entries)
  assert.deepEqual(results.map(({ remedy: item, score, coverage }) => [item.name, score, coverage]), [['A', 7, 67], ['B', 3, 50]])
  assert.equal(results[0].matchedWeight, 4)
  assert.equal(results[0].modalityBonus, 3)
})

test('penalizes opposite direction for the same factor, not unrelated or missing modalities', () => {
  const query: CaseQuery = { symptoms: [{ symptomId: 'head', weight: 2 }, { symptomId: 'worse-motion', weight: 3 }] }
  const results = rankRemedies(query, [remedy('Opposite', ['head', 'better-motion']), remedy('Unknown', ['head', 'better-cold']), remedy('Only conflict', ['better-motion'])], entries)
  assert.deepEqual(results.map(({ remedy: item, score, coverage }) => [item.name, score, coverage]), [['Unknown', 2, 40], ['Opposite', -1, 40], ['Only conflict', -3, 0]])
  assert.deepEqual(results[1].conflicts, [{ caseSymptom: query.symptoms[1], remedySymptomId: 'better-motion' }])
})

test('exact modality takes precedence when a remedy contains both directions', () => {
  const query: CaseQuery = { symptoms: [{ symptomId: 'better-motion', weight: 2 }] }
  const [result] = rankRemedies(query, [remedy('Both', ['better-motion', 'worse-motion'])], entries)
  assert.equal(result.score, 4)
  assert.equal(result.conflictPenalty, 0)
  assert.deepEqual(result.conflicts, [])
})

test('returns no matches for an empty or unrelated case and breaks ties deterministically', () => {
  const data = [remedy('Z', ['head']), remedy('A', ['head'])]
  assert.deepEqual(rankRemedies({ symptoms: [] }, data, entries), [])
  assert.deepEqual(rankRemedies({ symptoms: [{ symptomId: 'thirst', weight: 1 }] }, data, entries), [])
  assert.deepEqual(rankRemedies({ symptoms: [{ symptomId: 'head', weight: 1 }] }, data, entries).map((result) => result.remedy.name), ['A', 'Z'])
})

test('searches labels and aliases without case sensitivity', () => {
  assert.equal(searchSymptoms('ACHE', entries)[0].id, 'head')
  assert.deepEqual(searchSymptoms('  ', entries), [])
})

test('natural language aliases find each intended symptom', () => {
  assert.deepEqual(searchSymptoms('can’t sit still', symptoms).map((item) => item.id), ['restless'])
  assert.deepEqual(searchSymptoms('pounding head', symptoms).map((item) => item.id), ['head', 'throbbing'])
  assert.deepEqual(searchSymptoms('worse moving', symptoms).map((item) => item.id), ['worse-motion'])
})

test('comparison aligns case rows and highlights opposing modalities between remedies', () => {
  const matrix = buildComparison(
    [remedy('A', ['head', 'worse-motion']), remedy('B', ['better-motion']), remedy('C', ['head', 'better-cold'])],
    entries, [{ symptomId: 'head', weight: 2 }, { symptomId: 'worse-motion', weight: 3 }],
  )
  assert.deepEqual(matrix.coverage.map((row) => row.cells), [['matched', 'not recorded', 'matched'], ['matched', 'conflict', 'not recorded']])
  const motion = matrix.modalities.find((row) => row.factor === 'motion')
  assert.deepEqual(motion?.cells, [['worse'], ['better'], []])
  assert.equal(motion?.opposite, true)
  assert.equal(buildComparison([remedy('A', ['worse-motion', 'better-motion']), remedy('B', ['head'])], entries, []).modalities[0].opposite, false)
})

test('legacy saved combinations migrate without overwriting and backup merges preserve collisions', () => {
  const legacy = [{ id: 'old', savedAt: '2026-01-01T00:00:00Z', items: [{ symptomId: 'head', weight: 2 }] }]
  const values = new Map([['remedynotes-saved-cases-v1', JSON.stringify(legacy)]])
  const storage: Storage = {
    get length() { return values.size }, clear: () => values.clear(), getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null, removeItem: (key) => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
  const migrated = readWorkspace(storage, symptoms)
  assert.equal(migrated.cases[0].title, 'Untitled combination')
  assert.equal(values.size, 1)
  const imported = parseWorkspace({ version: 2, cases: [
    { ...migrated.cases[0], title: 'Conflicting case' },
    { ...migrated.cases[0], id: 'new', title: 'New case' },
  ], remedyNotes: { a: 'imported', b: 'new' } }, symptoms)
  const merged = mergeWorkspace({ ...migrated, remedyNotes: { a: 'original' } }, imported)
  assert.deepEqual(merged.data.cases.map((item) => item.title), ['New case', 'Untitled combination'])
  assert.deepEqual(merged.data.remedyNotes, { a: 'original', b: 'new' })
  assert.equal(merged.skippedCases, 1)
  assert.equal(merged.skippedNotes, 1)
  assert.throws(() => parseWorkspace({ version: 2, cases: [{ ...migrated.cases[0], items: [{ symptomId: 'missing', weight: 1 }] }], remedyNotes: {} }, symptoms))
  values.set(workspaceKey, JSON.stringify(merged.data))
  const bytesBefore = workspaceStorageBytes(storage)
  removeLegacyCases(storage)
  assert.equal(values.has('remedynotes-saved-cases-v1'), false)
  assert.equal(values.has(workspaceKey), true)
  assert.ok(workspaceStorageBytes(storage) < bytesBefore)
})

test('custom symptoms survive backups and count toward coverage without invented associations', () => {
  const id = customSymptomId('  Custom detail  ')
  const custom = customSymptomFromId(id)
  assert.deepEqual(custom, { id: 'custom:Custom detail', label: 'Custom detail', category: 'general' })
  const data = parseWorkspace({ version: 2, cases: [{ id: 'case', title: 'Anonymous', notes: '', savedAt: '2026-01-01T00:00:00Z', items: [{ symptomId: 'head', weight: 1 }, { symptomId: id, weight: 3 }] }], remedyNotes: {} }, symptoms)
  const [result] = rankRemedies({ symptoms: data.cases[0].items }, [remedy('A', ['head'])], [...symptoms, custom!])
  assert.equal(result.coverage, 25)
  assert.throws(() => parseWorkspace({ version: 2, cases: [{ ...data.cases[0], items: [{ symptomId: 'custom: ', weight: 1 }] }], remedyNotes: {} }, symptoms))
})

test('settings round-trip with backups, restore on import, and reject malformed settings', () => {
  const settings = { ...defaultSettings, defaultWeight: 3 as const, preloadExample: false, practitionerName: 'Practitioner' }
  const old = parseWorkspace({ version: 2, cases: [], remedyNotes: {} }, symptoms)
  const backup = parseWorkspace({ ...old, settings }, symptoms)
  assert.deepEqual(backup.settings, settings)
  assert.deepEqual(mergeWorkspace({ ...old, settings: defaultSettings }, backup).data.settings, settings)
  assert.deepEqual(mergeWorkspace({ ...old, settings }, old).data.settings, settings)
  assert.throws(() => parseWorkspace({ ...old, settings: { ...settings, defaultWeight: 7 } }, symptoms))
  assert.throws(() => parseWorkspace({ ...old, settings: { ...settings, showCoverageBars: 'yes' } }, symptoms))
})

test('analytics count top positive matches, weights and richness without inventing matches', () => {
  const cases: CaseQuery[] = [
    { symptoms: [{ symptomId: 'head', weight: 2 }, { symptomId: 'worse-motion', weight: 3 }] },
    { symptoms: [{ symptomId: 'head', weight: 1 }] },
    { symptoms: [{ symptomId: 'thirst', weight: 1 }] },
  ]
  const stats = buildAnalytics(cases.map(({ symptoms: items }) => ({ items })), [remedy('A', ['head', 'worse-motion']), remedy('B', ['better-motion'])], entries)
  assert.equal(stats.caseCount, 3)
  assert.equal(stats.averageRichness, 4 / 3)
  assert.deepEqual(stats.remedies.map((item) => [item.remedy.name, item.count]), [['A', 2]])
  assert.deepEqual(stats.symptoms.find((item) => item.symptom.id === 'head')?.weights, [1, 1, 0])
  assert.equal(buildAnalytics([], [], entries).averageRichness, 0)
})

test('formats categories, weights, ranked candidates and modality conflicts for notes', () => {
  const query: CaseQuery = { symptoms: [{ symptomId: 'head', weight: 2 }, { symptomId: 'worse-motion', weight: 3 }] }
  const results = rankRemedies(query, [remedy('Opposite', ['head', 'better-motion']), remedy('Aligned', ['head', 'worse-motion'])], entries)
  const text = formatCaseSummary(query, results, entries, results[1])
  assert.match(text, /Locations:\n- Head \(weight 2\)/)
  assert.match(text, /Modalities:\n- Worse from motion \(weight 3\)/)
  assert.match(text, /1\. Aligned — score 8, 100% weighted coverage/)
  assert.match(text, /2\. Opposite — score -1, 40% weighted coverage; conflicts: Worse from motion vs Better from motion/)
  assert.match(text, /Selected remedy: Opposite/)
})

test('starter repertory has unique ids and resolvable remedy mappings', () => {
  assert.ok(remedies.length >= 40)
  assert.equal(new Set(symptoms.map((item) => item.id)).size, symptoms.length)
  assert.equal(new Set(remedies.map((item) => item.id)).size, remedies.length)
  const known = new Set(symptoms.map((item) => item.id))
  for (const item of remedies) {
    assert.equal(new Set(item.symptomIds).size, item.symptomIds.length, item.name)
    for (const id of item.symptomIds) assert.ok(known.has(id), `${item.name}: ${id}`)
  }
})

test('popular symptom groups resolve to unique selectable case terms', () => {
  const known = new Set(symptoms.map((item) => item.id))
  const groupedIds = popularSymptomGroups.flatMap((group) => group.ids)
  assert.equal(new Set(groupedIds).size, groupedIds.length)
  for (const id of [...essentialSymptomIds, ...groupedIds]) assert.ok(known.has(id), id)
  for (const id of essentialSymptomIds) assert.ok(groupedIds.includes(id), id)
})

test('new unmapped terms survive case storage and contribute to coverage without invented matches', () => {
  const items = [{ symptomId: 'head', weight: 1 }, { symptomId: 'thirstless', weight: 2 }] as const
  const stored = parseWorkspace({ version: 2, cases: [{ id: 'case', title: 'Case', notes: '', savedAt: '2026-01-01T00:00:00Z', items }], remedyNotes: {} }, symptoms)
  assert.deepEqual(stored.cases[0].items, items)
  assert.ok(remedies.every((item) => !item.symptomIds.includes('thirstless')))
  const results = rankRemedies({ symptoms: stored.cases[0].items }, [remedy('A', ['head'])], symptoms)
  assert.equal(results[0].coverage, 33)
  assert.deepEqual(results[0].matched.map((item) => item.symptomId), ['head'])
})
