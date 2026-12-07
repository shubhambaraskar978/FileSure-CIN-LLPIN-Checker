# FileSure CIN & LLPIN Checker

A responsive, client-side CIN and LLPIN format checker built with React and Vite. Paste or upload a list, review segment-level feedback, filter and search results, and export a CSV report.

## Requirements

- Node.js 20.19+ or 22.12+ (current Vite releases require a supported modern Node.js version)
- npm

## Run locally

From this directory:

```bash
npm install
npm run dev
```

Open the localhost URL printed by Vite.

## Test and build

Run the automated validation tests:

```bash
npm test
```

Create and preview a production build:

```bash
npm run build
npm run preview
```

The production files are written to `dist/`.

## Deploy to Vercel

1. Import the project repository into Vercel.
2. Select **Vite** as the framework preset.
3. Use `npm run build` as the build command and `dist` as the output directory.
4. Deploy, then check the published app at desktop and mobile widths.

## Validation scope

- CIN: checks the 21-character length and each encoded segment (listing indicator, five-digit industry code, state code, four-digit year, three-letter category code, and six-digit registration number).
- LLPIN: checks the assignment example format of three letters, a hyphen, and four digits (`AAA-1234`).
- Input is trimmed and normalized to uppercase. Blank lines are ignored, duplicate identifiers are grouped case-insensitively, and a maximum of 500 non-empty input lines is accepted per check.
- Unknown CIN category codes are shown as unmapped rather than assigned a guessed meaning.
- Format validation is not MCA verification. The checker does not confirm registration, legal existence, listing, active status, or official company details. Validation runs in the browser; it does not call MCA.

## Example identifiers

- `L17110MH1973PLC019786` — structurally valid CIN example
- `AAA-1234` — assignment LLPIN example
- `L17110XX1973PLC019786` — unrecognized state code
- `L17110MH20XXPLC019786` — invalid incorporation year segment
- `L17110MH1973XYZ019786` — unknown category code; reported as unmapped
