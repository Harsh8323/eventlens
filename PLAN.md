# EventLens delivery plan

The estimates below cover implementation and review. The local MVP is the starting point for validation during each phase.

| Days | Milestone | Acceptance check |
| --- | --- | --- |
| 1–3 | Next.js, TypeScript, Express, MongoDB and npm setup | Start from a clean install, restart and confirm project data persists. |
| 4–6 | Anonymous browser SDK and ingestion | Send events from a second origin. Verify a visitor survives a session timeout and malformed properties are rejected. |
| 7–10 | Reports and segmentation | Reconcile visitor, session and event counts against fixtures. Check UTC boundaries, empty dates, preceding periods and exact property matches. |
| 11–14 | Funnel builder and drop-off analysis | Save ordered steps per project. Test skipped, repeated and out-of-order events plus empty cohorts. |
| 15–17 | Project dashboard and onboarding | Create a new project, install its snippet, inspect recent events and compare activity across desktop and mobile layouts. |
| 18–21 | Release validation | Run tests and production build. Verify email verification, password recovery, ingestion quotas, and deployment boundaries. |

## Before a public release

Account registration, sign-in, sign-out, email verification, password recovery, ingestion quotas (service, project, visitor), and owner/editor/viewer access checks are implemented. For public hosting, configure `SMTP_URL`, `SMTP_FROM`, `EVENTLENS_HTTPS=1`, managed MongoDB with backups, and retention policies. Measure ingestion volume and report latency before deciding whether to add a queue, materialized daily aggregates or a dedicated analytics store.

