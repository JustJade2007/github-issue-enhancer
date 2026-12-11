# GitHub Issue Enhancer

An automated GitHub workflow and CLI utility powered by Google Gemini Flash Lite that rewords, clarifies, and formats new repository issues into clean, professional GitHub issue markdown **without adding new content, assumptions, or hallucinations**.

## Features

- **Strict Content Fidelity:** Reorganizes messy or shorthand descriptions into clean GitHub Flavored Markdown (Summary, Details, Context, Logs) while strictly preserving original technical boundaries and without inventing steps or solutions.
- **Centralized Workflow Settings:** Fully customizable workflow settings section to easily toggle or populate optional features (comments, badges, original text dropdown, title enhancement, labels, automatic Issue Type/Priority/Effort classification, bot ignore lists, and temperature).
- **Automatic Issue Metadata (Type, Priority & Effort):** Optionally classifies and sets GitHub's native **Issue Type** and organization **Issue Fields** (such as **Priority** and **Effort**), automatically discovering allowed options from your organization when available.
- **Automated Workflow:** Triggers immediately whenever an issue is opened (`issues: [opened]`).
- **Two-Fold Enhancement:**
  1. Updates the issue body with structured markdown while preserving the raw text in an expandable `<details>` section for transparency.
  2. Posts a status comment confirming the issue has been formatted with Gemini Flash Lite.
- **Multi-Repo Reusable Action:** Packaged as a standard GitHub Action (`action.yml`) so any repository on GitHub can consume it with a self-contained workflow file.
- **Zero-Dependency Runner:** Pre-bundled with `dist/index.mjs` so downstream repos do not need to run `npm install`, provide a `package-lock.json`, or contain Node.js code.
- **Loop & Duplicate Protection:** Uses metadata markers (`<!-- gemini-enhanced -->`) to avoid repeated formatting or execution loops.
- **Model Support & Fallback:** Powered by `gemini-3.1-flash-lite` (the baseline model) with automatic fallback handling.
- **Local Testing:** Test directly on your local machine using interactive prompts or CLI flags via `run.bat` or `node src/index.js`.

---

## How to Use in Any Repository

To use GitHub Issue Enhancer in any repository (Python, Go, Rust, Java, Web, or issues-only repos), **no additional files or dependencies are needed in your repository**.

### Step 1: Create the Workflow File

In your target repository, create `.github/workflows/enhance-issue.yml`:

```yaml
name: Enhance New Issue

on:
  issues:
    types: [opened]

permissions:
  issues: write
  contents: read

jobs:
  enhance-issue:
    name: Reword and Format Issue
    runs-on: ubuntu-latest
    steps:
      - name: Enhance Issue with Gemini Flash Lite
        uses: JustJade2007/github-issue-enhancer@main
        with:
          # =========================================================================
          # Centralized Workflow Settings
          # =========================================================================

          # --- Required Authentication ---
          gemini-api-key: ${{ secrets.GEMINI_API_KEY }}
          github-token: ${{ secrets.GITHUB_TOKEN }}

          # --- Model & Generation Settings ---
          # Specify Gemini model (default: gemini-3.1-flash-lite)
          gemini-model: 'gemini-3.1-flash-lite'
          # Sampling temperature (0.0 to 1.0, lower = higher fidelity, default: 0.2)
          temperature: '0.2'
          # Optional custom guidelines or domain-specific formatting rules
          custom-instruction: ''

          # --- Feature Toggles ---
          # Post an informational summary comment confirming the enhancement
          post-comment: 'true'
          # Include original issue submission in an expandable <details> section
          preserve-original: 'true'
          # Prepend [!NOTE] header badge in the enhanced issue description
          add-badge: 'true'
          # Clarify and reword issue title in addition to body (default: false)
          enhance-title: 'false'

          # --- Automation & Filtering ---
          # Comma-separated labels to automatically apply to enhanced issues (e.g. 'enhanced')
          add-labels: ''
          # Comma-separated list of authors/bots to ignore (e.g. 'dependabot[bot],renovate[bot]')
          ignore-authors: 'dependabot[bot],renovate[bot]'
          # Comma-separated list of labels that skip enhancement if already present
          ignore-labels: 'no-enhance'

          # --- Automatic Metadata (Issue Type, Priority & Effort) ---
          # Automatically classify and set GitHub Issue Type (default: false)
          auto-issue-type: 'false'
          # Automatically classify and set Priority issue field (default: false)
          auto-priority: 'false'
          # Automatically classify and set Effort issue field (default: false)
          auto-effort: 'false'
          # Fallback allowed options if org metadata discovery is unavailable
          # issue-types: 'Bug,Feature,Task'
          # priority-options: 'Urgent,High,Medium,Low'
          # effort-options: 'High,Medium,Low'
          # Organization issue field names (defaults: Priority / Effort)
          # priority-field-name: 'Priority'
          # effort-field-name: 'Effort'
```

### Step 2: Add Secret to the Target Repository
1. Go to your repository's **Settings > Secrets and variables > Actions > New repository secret**.
2. Name: `GEMINI_API_KEY`
3. Value: Your Google Gemini API key.

That's all! The action executes self-contained via its pre-bundled distribution and requires no `package.json`, `package-lock.json`, or code checkout in the target repository.

### Marketplace Integration & `blank.yml`
When adding this action via GitHub Actions Marketplace or clicking **"Set up a workflow yourself"**, GitHub creates an empty file named `blank.yml` and opens the Marketplace sidebar. 

> [!NOTE]
> The GitHub Marketplace sidebar displays only a single step snippet (`- name: ... uses: ...`). A step snippet by itself cannot run without the surrounding workflow triggers (`on: issues`), permissions (`issues: write`), and job declaration. 

To resolve this, replace the entire content of `blank.yml` (or rename it to `.github/workflows/enhance-issue.yml`) with the complete workflow code shown in **Step 1** above. Alternatively, you can use the ready-made workflow template located at `.github/workflow-templates/enhance-issue.yml`.

---

## Centralized Workflow Settings Reference

The table below outlines all available settings under `with:`:

| Setting | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `gemini-api-key` | string | **(Required)** | Google Gemini API Key. |
| `github-token` | string | `${{ github.token }}` | GitHub token with `issues: write` permission. |
| `gemini-model` | string | `'gemini-3.1-flash-lite'` | Gemini model identifier to invoke (baseline oldest supported is `gemini-3.1-flash-lite`). |
| `temperature` | number / string | `'0.2'` | Sampling temperature (between 0.0 and 1.0). Lower values enforce strict adherence. |
| `custom-instruction` | string | `''` | Optional extra formatting guidelines or project rules for Gemini. |
| `post-comment` | boolean / string | `'true'` | Toggles posting the informational summary comment on the issue. |
| `preserve-original` | boolean / string | `'true'` | Toggles appending the original raw issue submission in an expandable `<details>` dropdown. |
| `add-badge` | boolean / string | `'true'` | Toggles prepending the `> [!NOTE]` header banner at the top of the issue. |
| `enhance-title` | boolean / string | `'false'` | Toggles rewording and clarifying the issue title in addition to the issue body. |
| `add-labels` | string | `''` | Comma-separated list of labels to automatically attach to formatted issues (e.g. `enhanced, triage`). |
| `ignore-authors` | string | `''` | Comma-separated list of authors or bot usernames whose issues will not be enhanced (e.g. `dependabot[bot],renovate[bot]`). |
| `ignore-labels` | string | `''` | Comma-separated list of labels that skip enhancement if present on the issue (e.g. `no-enhance, manual`). |
| `auto-issue-type` | boolean / string | `'false'` | Automatically classify and set GitHub's native Issue Type (`Bug`, `Feature`, `Task`, etc.). |
| `auto-priority` | boolean / string | `'false'` | Automatically classify and set the organization Priority issue field. |
| `auto-effort` | boolean / string | `'false'` | Automatically classify and set the organization Effort issue field. |
| `issue-types` | string | `''` | Comma-separated fallback issue types when org discovery is unavailable (defaults to `Bug,Feature,Task`). |
| `priority-options` | string | `''` | Comma-separated fallback priority options when org discovery is unavailable (defaults to `Urgent,High,Medium,Low`). |
| `effort-options` | string | `''` | Comma-separated fallback effort options when org discovery is unavailable (defaults to `High,Medium,Low`). |
| `priority-field-name` | string | `'Priority'` | Name of the organization Priority issue field. |
| `effort-field-name` | string | `'Effort'` | Name of the organization Effort issue field. |

### Optional Repository Configuration File

In addition to workflow `with:` inputs, settings can also be defined in a `.github/issue-enhancer.json` file in your repository:

```json
{
  "geminiModel": "gemini-3.1-flash-lite",
  "temperature": 0.2,
  "postComment": true,
  "preserveOriginal": true,
  "addBadge": true,
  "enhanceTitle": false,
  "addLabels": ["enhanced"],
  "ignoreAuthors": ["dependabot[bot]", "renovate[bot]"],
  "ignoreLabels": ["no-enhance"],
  "autoIssueType": false,
  "autoPriority": false,
  "autoEffort": false,
  "issueTypes": ["Bug", "Feature", "Task"],
  "priorityOptions": ["Urgent", "High", "Medium", "Low"],
  "effortOptions": ["High", "Medium", "Low"],
  "priorityFieldName": "Priority",
  "effortFieldName": "Effort"
}
```

*Note: Workflow inputs specified in `with:` take precedence over repository config files.*

---

## Repository Structure

```
github-issue-enhancer/
├── .github/
│   ├── workflow-templates/
│   │   ├── enhance-issue.yml          # GitHub Actions starter workflow template
│   │   └── enhance-issue.properties.json # Marketplace template metadata
│   └── workflows/
│       └── enhance-issue.yml          # Out-of-the-box issue trigger workflow with settings
├── action.yml                         # Reusable GitHub Action definition & inputs schema
├── dist/
│   └── index.mjs                      # Standalone bundled executable (zero dependencies)
├── scripts/
│   └── build.js                       # Build & bundling script using esbuild
├── src/
│   ├── config.js                      # Centralized configuration loader & parser
│   ├── gemini.js                      # Gemini API client & strict prompt constraints
│   ├── github.js                      # Octokit issue updater, labeler & comment poster
│   └── index.js                       # Main runner (GitHub Action + CLI)
├── CHANGELOG.md                       # Dated project changelog
├── SECURITY.md                        # Security & secret management policy
├── README.md                          # Project documentation
├── run.bat                            # Windows launch & test script
├── package.json                       # Node.js project manifest (v0.3.0)
└── .gitignore                         # Ignored dependencies & secrets
```

---

## Local Development & Testing

### Running Locally with `run.bat`
Double-click `run.bat` or run in terminal:
```cmd
run.bat
```

### Running with Node CLI
```bash
# Set your API key
set GEMINI_API_KEY=your_key_here

# Run with interactive prompt
npm start

# Run with test issue
node src/index.js --test

# Run with custom parameters & options
node src/index.js --title "Bug on checkout" --body "cart button broken on mobile Safari" --enhance-title --no-badge --auto-issue-type --auto-priority --auto-effort
```

### Building Distribution
To re-bundle the standalone executable:
```bash
npm run build
```

---

## License

MIT
