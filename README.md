# RemedyNotes

A client-side repertory workspace built with React, TypeScript and Vite. The included case and remedy associations are illustrative examples, not a validated repertory. Homeopathy is not proven effective for any health condition; this app must not replace evidence-based care, diagnosis or treatment. Potency examples are reference data, not prescribing guidance.

## Run locally

Requires Node.js 24 or newer. Install dependencies with `npm install`, then run `npm run dev`. Use `npm run build`, `npm run lint`, and `npm test` for validation. No API or backend is needed.

**Privacy:** Cases, notes, and exported JSON backups are unencrypted. Browser storage and downloads are not suitable for identifiable patient data. Use anonymous references only, avoid identifiable information in notes, and follow applicable privacy rules. Clearing browser data can remove saved records; secure backups separately.

## Project structure

- `src/data/repertory.ts` and `src/data/additionalRemedies.ts` contain 40+ illustrative remedies and symptom mappings; `src/data/repository.ts` exposes the local repository.
- `src/types.ts` defines symptoms, modalities, remedies, case queries and match results.
- `src/services/matching.ts` contains search and weighted ranking logic; `src/services/comparison.ts` aligns differential rows; `src/services/caseSummary.ts` formats copied notes.
- `src/services/workspaceStorage.ts` validates and merges versioned browser data and backups.
- `src/App.tsx` orchestrates case intake, reverse lookup and comparison; `src/components/` contains the cards, detail, comparison and saved-case views.
- `tests/matching.test.ts` tests matching, comparison, storage, case summaries and dataset integrity.

To extend the sample data, add a unique symptom ID and category to `symptoms`, then add that ID to each applicable remedy's `symptomIds`. A modality must also have a `direction` and a shared `factor` string; use the exact same factor for opposite directions. Add remedies with unique IDs, names, descriptions and traditional reference notes. Validate associations against an authoritative source before use. The matching service accepts data as arguments; the repository interface is a starting point for replacing the local arrays with a backend. An asynchronous API will additionally require loading and error states in the UI.

Save a titled case in the intake panel, then use Saved cases to load, duplicate, delete or copy its summary. The JSON backup exports saved cases and remedy notes, not the current unsaved case. Import merges by case ID and remedy ID without overwriting existing entries; skipped conflicts are reported. Legacy saved combinations are read without deleting their original data and are written to the new workspace format on the next save. Remedy notes require an explicit save. Select two or three remedies from matches or Browse remedies to open the comparison matrix, even with no active case.

Popular symptoms can be expanded into groups and toggled on or off. Refinement controls add details rather than replacing earlier selections; clearing a control removes its displayed choice. Newly added case terms marked with an asterisk or "no sample associations" can be saved and searched but have no direct remedy mappings in the illustrative dataset. They still contribute to total case weight and therefore affect coverage.

The point score equals matched case weights plus a bonus equal to the weight of each aligned modality, minus the weight of each conflicting modality. A conflict requires the same factor with the opposite direction; unknown modalities are not penalized, and an exact match takes precedence when both directions are recorded. Conflict-only results can have negative scores. Coverage is matched case weight divided by total case weight, rounded to a percentage; it is separate from the score. Scores measure overlap with this small illustrative dataset, not clinical validity or effectiveness. Case details are independent tags, not a fully qualified clinical rubric; associations and potency examples are unverified and must not be used as treatment guidance.
