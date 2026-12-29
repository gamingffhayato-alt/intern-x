# Intern X

A campus collaboration portal for students, recruiters, faculty and placement staff. React reads Supabase data with the signed-in user's permissions. Vercel functions handle AI calls, application screening and assessment grading.

## 1. Project structure

```text
intern-x/
  .env.example
  .gitignore
  README.md
  package.json
  index.html
  vite.config.js
  vercel.json
  supabase/
    migrations/202612280001_intern_x.sql
    tests/access.sql
  api/ai/
    ats-scan.js
    generate-assessment.js
    grade-assessment.js
    copilot.js
  server/
    auth.js
    ai.js
    validation.js
  src/
    main.jsx
    App.jsx
    styles.css
    fonts/
      geist-latin.woff2
      geist-mono-latin.woff2
      OFL.txt
    lib/
      insights.js
      review.js
      client.js
      demo.js
      metrics.js
      resume.js
    components/
      Layout.jsx
      Table.jsx
      People.jsx
      ListingTable.jsx
      UI.jsx
      Copilot.jsx
      Opportunity.jsx
    pages/
      Auth.jsx
      Dashboard.jsx
      Student.jsx
      Scanner.jsx
      Assessments.jsx
      Recruiter.jsx
      Faculty.jsx
      Admin.jsx
  tests/
    api.test.js
    metrics.test.js
    insights.test.js
```

For a quick demo, jump to [Local development](#4-local-development). The separately supplied HTML preview opens without installation. It uses sample data, local keyword matching, a fixed question bank, role-specific sample replies and hash navigation. Its scanner accepts pasted text only. Refreshing resets the preview. Companies, roles, salaries, dates and student outcomes are examples.

### Using the workspace

- Press Ctrl+K or Command+K to find pages, roles and companies. Use the arrow keys and Enter to choose a result. Escape closes the search or an open drawer.
- Choose **Demo workspace** in the sidebar to try a student, industry partner, academician or placement cell account in demo mode. The account menu resets the sample data. The theme and collapsed sidebar preferences are stored on this device.
- The overview counts visible submissions created in the selected local calendar period, including today, and compares them with the preceding period of equal length. Stage counts use the current status of each submission. An interview count shows applications currently at that stage, regardless of the interview date. Status links for students and recruiters open the filtered list.
- The Recharts line shows the daily mean ATS score of submissions with a score. Days without scores have no point. The dashed line is the mean over all scored submissions in the period. Volume counts all visible submissions. Standalone practice scans are separate.
- Sort columns with the header buttons. Select a row to inspect details and use Escape to close. At small widths the table scrolls horizontally within its panel.
- In the scanner, select a role or paste a custom description. The source app supports selectable-text PDFs. The standalone demo uses pasted or sample text and a local keyword check. The report separates the provider score from the fraction of required skills found. Line edits use local wording checks and link back to the editable text. Rescan after an edit. Editing the text does not replace a stored PDF.

## 2. Supabase setup

1. Use a new Supabase project. Run the complete migration once in the SQL Editor as database owner. It creates the tables, signup trigger, access policies, private functions, and private 5 MB PDF bucket. Keep `intern_x_private` outside exposed PostgREST schemas. Avoid broad policies on `storage.objects`.
2. Enable email and password authentication. Set the Auth Site URL to the intended frontend and allow the local development origin during testing. The signup trigger handles new accounts created after migration.
3. Set the environment variables listed below and start the app. Create a normal account for the first placement administrator. Confirm the email, independently verify the account owner and copy the exact user UUID from Supabase Authentication.
4. Replace the placeholder below with the verified UUID. Run the statement in the SQL Editor and confirm the email returned.

```sql
update public.profiles
set role='admin', verified=true
where id='REPLACE_WITH_CONFIRMED_AUTH_UUID'::uuid
returning id, email, role, verified;
```

Public signup allows student, recruiter and faculty accounts. Staff accounts begin pending. The placement cell verifies employer identity and faculty department. Use consistent department spellings so faculty and students share the same cohort. Students enter degree, department, graduation year and CGPA, then a verified faculty member in the same department or an administrator checks institutional records.

| Resource | Access |
| --- | --- |
| Profiles | Students edit their own permitted fields. Changes to academic or identity fields clear verification. Faculty read their own cohort. Recruiters read active applicant profiles for their jobs. Admins read all profiles. |
| Opportunities | Verified recruiters create pending listings, edit pending content and close their own jobs. Admins publish, reject or close. Students and faculty discover approved live opportunities. |
| Applications | The server records a screened submission. One submission per student and job. Students can withdraw a non-final application. Hiring decisions require the owning verified recruiter or admin. |
| Assessments | Answer keys stay in a private table. One unfinished attempt per student and opportunity. Grading locks the attempt and rejects replays. |
| Resumes | Private PDF paths under the student's UUID. Each upload creates a new version. Recruiters can read the submitted version until withdrawal. Admins have read access. Faculty cannot download PDFs. |
| Drives | Admins publish and cancel drives. Interview and drive times display in local time. Listing deadlines use India Standard Time. |

Run `supabase/tests/access.sql` as owner in a disposable test project after migration. It creates temporary users and simulated object metadata, exercises the policies as different roles and rolls the entire test back. Hosted Storage file transfers, real email confirmation and external AI responses still need integration testing.

## 3. Vercel functions

Copy `.env.example` to `.env.local` in the project root. Never commit the filled file.

| Environment variable | Purpose |
| --- | --- |
| VITE_SUPABASE_URL | Browser-safe Supabase project URL |
| VITE_SUPABASE_ANON_KEY | Supabase publishable or legacy anon key |
| SUPABASE_SERVICE_ROLE_KEY | Server-only privileged key for rate limiting, screened submissions and private grading |
| GROQ_API_KEY | Primary provider, server only |
| OPENROUTER_API_KEY | Fallback provider, server only |

Never give privileged values a VITE_ prefix. The server validates the bearer token with Supabase Auth, derives the account role from the database and uses the user's JWT for scoped reads. Only the named service procedures receive the privileged credential. The client cannot set its own score or choose a Copilot role.

Use POST with `Content-Type: application/json` and `Authorization: Bearer <Supabase access token>`. The default budget is 30 metered requests per account per database clock hour. Grading is unmetered. The provider model is `openai/gpt-oss-20b`. A timeout, provider error or malformed result triggers fallback when configured.

| Path under /api/ai | Request | Response |
| --- | --- | --- |
| ats-scan | `{"resume_text":"…","job_description":"…"}` or resume_text with opportunity_id | score 0–100, matched_skills, missing_skills, summary and improvement_tips |
| ats-scan | `{"opportunity_id":"uuid","submit":true}` | Same report after submission. The server reads the stored PDF and listing, ignoring supplied text and score. |
| generate-assessment | `{"opportunity_id":"uuid","count":5}` | id and questions with four options each. Supports 5–10 questions. An unfinished quiz resumes. |
| grade-assessment | `{"id":"uuid","answers":[0,1,2,3,0]}` | score as a percentage. Answers use zero-based option indexes. |
| copilot | `{"message":"Suggest a project","history":[]}` | reply. Optional history entries include role and text. |

Practice scans accept 40–24,000 characters of resume text and 20–12,000 characters of custom job description. Use selectable text in unlocked PDFs of up to 15 pages. The server checks verified academic status, the live deadline and minimum CGPA. Recruiters must review narrative eligibility requirements manually.

The matching percentage counts exact case-insensitive matches against required skills. Applicant ranking uses 60% ATS and 40% skill coverage. An absent profile skill may simply be unlisted. Treat all AI results as advisory. Recruiters make decisions after reviewing the evidence. Placement rate counts distinct students marked placed divided by enrolled students in the selected cohort.

## 4. Local development

Use Node.js 22.12 or later with npm. Open a terminal inside the extracted directory containing package.json.

```sh
npm install
npm test
npm run dev
```

Open the local URL printed by Vite. Without Supabase settings, the development server opens a demo workspace. The bottom-left role switcher previews all four roles. Refreshing resets demo changes. With both Supabase settings present, the app uses email authentication and real data. Restart Vite after changing environment variables.

Vite middleware runs the same API handlers locally. Run `npm run build` to create a production bundle. The static Vite preview server does not serve Vercel functions. Use the development middleware or a Vercel preview for end-to-end checks. Production builds require Supabase settings unless a sample build is explicitly requested with VITE_DEMO=true and no Supabase settings.

### Vercel deployment

1. Import the project directory containing api/, package.json and vercel.json as a Vite project. Commit the lockfile produced by installation.
2. Set all five environment variables for the relevant Vercel environments. Use a separate test Supabase project for deployment previews.
3. Build with `npm run build` and use `dist` as the output directory. Add the deployed origin to the Supabase Auth redirect allowlist. Redeploy after changing environment settings.
4. Test signup, account approval, academic verification, PDF transfer, screening, grading and withdrawal with separate test accounts. Check verifications and data access after signing out and back in.

### Before a campus rollout

- Establish institutional consent, retention and deletion rules for resume versions and AI feedback. Common email and phone patterns are redacted from resume text. Names and other personal details can remain. Groq or OpenRouter processes the selected text and context.
- Test the configured providers, budget limits, recovery from provider downtime and PDF parsing with representative inputs. A failed application scan does not insert an unscored application.
- Approve employer identity and verify academic claims against official records. Sample records are in memory only. No real seed users or credentials are supplied.
- Interview scheduling updates the portal. No external email or calendar invitation is sent.
- Review row counts and access patterns before a large deployment. The client loads visible data in pages of 500. Copilot uses a bounded sample of visible listings and summary metrics.
