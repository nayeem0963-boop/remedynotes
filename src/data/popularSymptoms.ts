export const essentialSymptomIds = ['head', 'throbbing', 'restless', 'thirst', 'worse-night', 'better-cold', 'better-heat']

export const popularSymptomLabels: Record<string, string> = {
  'worse-heat': 'Worse from warmth',
  bruised: 'Bruised / sore aching',
  cramping: 'Cramping / spasmodic',
  fatigue: 'Weakness / exhaustion',
  anxious: 'Anxiety',
  fearful: 'Fear',
  irritable: 'Irritability',
  tearful: 'Weeping',
  indifferent: 'Indifference / apathy',
}

export const popularSymptomGroups = [
  { title: 'General & thermal / modalities', ids: [
    'thirst', 'thirstless', 'worse-night', 'worse-morning', 'worse-heat', 'better-heat', 'worse-cold', 'better-cold',
    'worse-motion', 'better-motion', 'sensitive', 'worse-pressure', 'better-pressure', 'worse-open-air', 'worse-stuffy-room',
    'worse-before-period', 'worse-during-period', 'worse-after-period', 'periodicity',
  ] },
  { title: 'Pain & sensations', ids: [
    'throbbing', 'burning', 'stitching', 'splinter-pain', 'bruised', 'shooting', 'cramping', 'heavy', 'congested-feeling', 'tingling', 'dryness', 'pulsation', 'fatigue',
  ] },
  { title: 'Head, ENT, chest & GI', ids: [
    'head', 'headache', 'sore-throat', 'cough', 'nasal-congestion', 'nausea', 'vomiting', 'bloating', 'constipation', 'diarrhea', 'heartburn',
  ] },
  { title: 'Mind & sleep', ids: [
    'restless', 'anxious', 'fearful', 'irritable', 'sadness', 'tearful', 'indifferent', 'sleeplessness', 'vivid-dreams',
  ] },
]
