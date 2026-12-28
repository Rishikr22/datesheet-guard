# DateSheet Guard

A free, independent mobile app and Chrome extension for Delhi University undergraduate students. Compare the exam dates you saved with DU's published timetables, see what changed, and open the corresponding PDF page.

**Pilot session** — December 2026 and January 2027 · NEP-UGCF 2022 · Desktop Chrome 120 or later

[Live demo and installation guide](https://datesheet-guard.vercel.app/) · [Download the extension ZIP](https://github.com/Rishikr22/datesheet-guard/raw/refs/heads/main/download/datesheet-guard.zip) · [DU datesheet portal](https://misc.exam.du.ac.in/datesheetnd26/) · [Report an issue](https://github.com/Rishikr22/datesheet-guard/issues)

## Phone and tablet

Open [My exams](https://datesheet-guard.vercel.app/app) in a mobile browser. Choose the programme, semester and paper codes. Use Add to Home Screen for a standalone shortcut. The phone version checks for changes on opening or refresh. It cannot send notifications while closed. Personal details stay on this device. Public document IDs are checked through the site to avoid browser cross-origin restrictions.

The offline timetable is a snapshot from 27 December 2026. The catalogue in mobile/catalog.json records the official PDF locations and file fingerprints. The compressed data file stores the extracted exam slots, with uncertain rows marked for review. The API checks the index and document fingerprints, with up to 30 minutes of shared caching. Changes to the index, unreadable revisions and network failures require manual review. Refer to DU before acting.

## Source Review

[Compare a paper](https://datesheet-guard.vercel.app/similarity) or [open an example PDF](https://datesheet-guard.vercel.app/sample-report.pdf). Upload or paste your own text and one or more sources. Files are read in the browser. An optional search sends only selected preview phrases directly to English Wikipedia and Europe PMC. The report counts matching consecutive words once across all sources. It supports quotation and reference filters, source highlighting, printing and PDF export.

The comparison covers only the documents listed in the report. It cannot check private student repositories or the entire web. It provides an independent similarity report, not an official Turnitin result or a plagiarism verdict. See the vendor folder of the web build for PDF.js, JSZip and pdf-lib license files.

## Install the desktop extension

1. Download the **extension ZIP** above. Extract it into a folder you plan to keep.
2. Open `chrome://extensions` in desktop Chrome. Turn on **Developer mode**.
3. Select **Load unpacked**. Pick the extracted folder containing `manifest.json`.
4. Pin DateSheet Guard from the Extensions menu. Select your programme, current semester and study mode. Add your paper codes and any applicable elective groups.
5. Enter the original dates and times from your admit card, choose the exam status for each paper and click **Save & check DU**. Open the results in a tab for more space.

Direct distribution requires manual updates. To update, replace the contents of your existing unpacked folder with the latest release and reload the extension. The green Code button on GitHub downloads the development source.

## How matching works

- Checks the [DU undergraduate index](https://misc.exam.du.ac.in/datesheetnd26/), selected NEP timetable PDFs, revision links on that index, the [Semester I repeat clash circular](https://misc.exam.du.ac.in/datesheetnd26/assets/NEP/notice%20and%20datesheet_of_clash_exam_nd26.pdf) and an additional [B.Com Programme SOL circular](https://misc.exam.du.ac.in/datesheetnd26/pg/assets/Notice%20regarding%20change%20of%20B.%20Com%20sol%20students.pdf) for that group.
- Compares paper codes and original exam slots. Two codes in the repeat notice have different revisions for different original dates. Select the repeat-clash option only if the notice covers you. Ambiguous cases require manual review.
- Reads text with bundled Mozilla PDF.js. Two manually reviewed exceptions use exact file fingerprints for eligibility rules because DU scanned the relevant pages. A changed file loses its exception. Other scans and unfamiliar formats require manual review.
- Shows possible clashes for equal start times or missing times on the same day. It does not calculate partial time overlaps. Export a verified exam start as an ICS file after confirmation. Calendar entries do not update automatically.
- Compares a local PDF with the last online results. A different file alone does not establish which copy is newer.
- Optional background checks run approximately every six hours while Chrome is available. Sleep, connectivity and notification settings can delay alerts. The extension checks again on browser startup when overdue.

**Always verify** dates, eligibility and venues with DU. This pilot cannot cover notices published outside the monitored sources, every course or every PDF layout. It scans up to 18 files per check, 16 MB and 100 pages per file. Missing entries do not mean an exam is cancelled. The project is unaffiliated with Delhi University.

## Privacy and permissions

- **Storage** saves your programme, papers and latest check locally. Use **Clear local data** to erase these.
- **Alarms and notifications** schedule updates and show alerts.
- **Offscreen** lets Chrome read the DU index and process PDFs without keeping the popup open.
- **Host access** is limited to misc.exam.du.ac.in. The university receives normal document requests and may infer the course from the requested file. The extension never sends your saved profile or local PDFs to a server.

No login, tracking scripts, API keys or paid services are needed.

## Development

Use Node.js 24 and npm.

    npm ci --omit=optional
    npm test
    npm run build

Load the generated build/extension directory in Chrome. The dist directory contains the web apps and download site and a freshly packaged extension. Vercel uses the root configuration and runs the tests before building. Copy the generated ZIP to download/datesheet-guard.zip when publishing a new version.

| Directory | Purpose |
| --- | --- |
| extension | Manifest V3, popup, background jobs, document reader and matching logic |
| web | Web apps, public-source discovery, similarity scoring and PDF reports |\n| api | Fixed DU document verification endpoint |\n| mobile | Timetable data and official document catalogue |
| scripts | Build and package the local PDF.js dependency |
| tests | Matching, calendar and ambiguity regression tests |
| download | Installable release |

The extension bundle contains Mozilla PDF.js under Apache 2.0 with its license in vendor/PDF-JS-LICENSE.txt.
