# PRATECH Agent Hub

Private dashboard for four PRATECH agents:

- **Lead Finder** finds businesses with public contact details in Indian and foreign cities. It uses public OpenStreetMap data.
- **Marketing** writes outreach drafts for leads and content ideas for PRATECH.
- **Client Manager** tracks clients, projects, deadlines and invoices. It drafts payment, update and review reminders.
- **Site Builder** reads a written brief (typed or uploaded as `.txt` / `.md`) and creates a multi-page website draft in one HTML file. Without AI, built-in rules detect pages and sections. With AI connected, AI plans the pages and writes the copy. Reviews, prices and personal facts are never invented.

Every outreach message, reminder and content idea goes to **Approvals** first. Nothing is sent automatically without your approval. This is a safety rule for anti-spam laws and for your email reputation.

## Run it locally

```bash
cd pratech-agent-hub
npm install
npm run dev
```

Open `http://127.0.0.1:3000`.

Login password for local use is in `.env.local` (`HUB_PASSWORD`). The local starter password is `pratech-hub-local`. Change it before you share or deploy this app.

## What works right now

| Feature | Works now? | Notes |
| --- | --- | --- |
| Login | Yes | Password from `HUB_PASSWORD`. Local fallback only outside production. |
| 3D control room | Yes | Click a node, drag to rotate, run an agent. |
| Lead Finder | Yes | Public OpenStreetMap search for 10 India cities and 8 international cities. No paid data needed. It respects public data only. |
| Outreach drafts | Yes | Template mode by default. Clearly labelled when templates are used. |
| Content ideas | Yes | Template mode by default. |
| Approvals | Yes | Approve, edit, reject, copy, open in email app, open WhatsApp, mark sent. Email send turns on with Resend keys. |
| Clients, projects, invoices | Yes | Stored in a local JSON file. No payment gateway is connected. Paste your payment link or mark invoices paid by hand. |
| Automatic reminders | Logic is ready | Runs only when the scheduler calls `/api/cron`. Drafts always need approval. |
| Site Builder | Yes | Written brief + website type + optional brand colour. Multi-page draft in one HTML file with working page menu. Rule-based by default; AI planning and copy when AI keys are set. Preview and download. |
| AI writing and site planning | Not connected | Set `AI_API_KEY`, `AI_BASE_URL` and `AI_MODEL` to an OpenAI-compatible provider. Until then, drafts are clearly labelled template drafts. |
| Email sending | Not connected | Set `RESEND_API_KEY` and `EMAIL_FROM`. |
| Always-on 24/7 hosting | Not done | The app is local. Deploy it on an always-on server and set up a scheduler. |

## AI setup

The hub supports any OpenAI-compatible chat completions API. Add these to `.env.local` (or the host's secret settings), then restart:

```dotenv
AI_API_KEY=your-secret-key
AI_BASE_URL=https://your-provider.example/v1
AI_MODEL=your-model-name
```

When AI is off, the dashboard says **Template mode** and every draft is labelled **Template draft**. Nothing pretends to be AI.

When AI is on, Site Builder asks the AI for a JSON page plan: pages, sections and copy, based on your brief. The reply is checked strictly. If the AI call fails or the plan is invalid, the hub uses the built-in template and says so in the draft notes. AI can still make mistakes, so read every line before you send a draft to anyone.

## Connect the portfolio admin page (admin only)

The PRATECH portfolio at `/admin` can show an **Open Agent Hub** button after the admin signs in. The button creates a signed token that is valid for 10 minutes. The hub checks the token on `/api/handoff` and sets its normal login cookie. No hub password goes into the link, and the public website never shows the button.

Set these values in the hub's environment (and in `.env.local` for local use):

```dotenv
HUB_HANDOFF_SECRET=use-a-long-random-value
```

Set these in the portfolio website's environment:

```dotenv
AGENT_HUB_URL=https://your-agent-hub.example.com
HUB_HANDOFF_SECRET=use-the-same-long-random-value
```

`AGENT_HUB_URL` must be the hub's public address with no trailing slash. The secret must be identical in both apps. If either value is missing, `/admin` shows setup hints instead of the button. If the hub is not reachable, the link fails at the hub; the normal hub password login still works. Rotate the secret by changing it in both apps at the same time.

## Email setup (optional)

```dotenv
RESEND_API_KEY=re_xxxxxxxx
EMAIL_FROM=PRATECH <hello@your-verified-domain.com>
```

Use a domain you verified with Resend. Without a key, the Approvals page opens the draft in your email app instead. To open WhatsApp, the lead or client needs a phone number saved.

## Scheduler and 24/7 notes

Set `CRON_SECRET` (and optionally `HUB_DATA_DIR` to a persistent folder). Start the worker in another terminal while the app runs:

```bash
CRON_URL=http://127.0.0.1:3000/api/cron CRON_SECRET=pratech-local-cron npm run worker
```

Or use any cron service to call `POST /api/cron` with `Authorization: Bearer <CRON_SECRET>` every few minutes. The endpoint checks agent schedules, runs only agents that are on and due, and logs the result.

For a real 24/7 setup:

1. Deploy this app to an always-on host (not a static site host).
2. Set all secrets in that host's environment settings.
3. Give it a persistent disk and point `HUB_DATA_DIR` at it, or connect a database. A plain serverless host can wipe `.data/hub.json` on every deploy.
4. Add a scheduler that calls `/api/cron` every 5 minutes.
5. Test login, one lead search, one outreach draft, one reminder and one site draft.

## Data and privacy

- Data file: `.data/hub.json` (git-ignored).
- Back up that file regularly.
- Never commit `.env.local`.
- Lead Finder only stores business details that are already public. Always respect local anti-spam laws. No automatic cold email blasts.

## File map

| Path | What it does |
| --- | --- |
| `src/app/page.tsx` | Control room page |
| `src/components/DashboardClient.tsx` | Dashboard UI and agent run buttons |
| `src/components/three/ControlRoom.tsx` | 3D scene with four agents |
| `src/app/leads` | Lead Finder workspace |
| `src/app/marketing` | Marketing workspace |
| `src/app/clients` | Client Manager workspace |
| `src/app/sites` | Site Builder workspace |
| `src/app/approvals` | Approval inbox |
| `src/app/settings` | Connections and schedules |
| `src/app/api/actions` | All state-changing actions (login required) |
| `src/app/api/cron` | Protected scheduler endpoint |
| `src/app/api/handoff` | Signed, short-lived admin handoff from the portfolio `/admin` page |
| `src/lib/leads.ts` | Public OpenStreetMap research and public email lookup |
| `src/lib/marketing.ts` | Outreach and content templates + AI calls |
| `src/lib/site-builder.ts` | Brief analysis, optional AI page plan, multi-page HTML renderer |
| `src/lib/engine.ts` | Agent runs, approvals, clients, invoices, scheduler logic |
| `src/lib/db.ts` | Local JSON storage |
| `scripts/worker.mjs` | Local 24/7 loop that calls `/api/cron` |

## Honest limits

- Site Builder produces a multi-page HTML concept draft (one file with a working page menu), not a full custom Next.js app. It has no real checkout, live booking calendar or form backend. Those need a service and custom code.
- Without AI keys, Site Builder uses built-in rules and template copy. AI planning and copy need AI keys and are not verified here until you add your own key. AI output can be wrong, so review every draft.
- The draft never invents reviews, prices, addresses, hours or other business facts. Unknown facts stay as clear placeholders.
- No payment provider is connected. Invoices are records only.
- Automatic reminders only run while the app and scheduler are running.
- AI and email are optional and stay off until you add keys.
- The local JSON store is not a multi-user database. Fine for one person.
- The portfolio `/admin` handoff only works when both apps are deployed/reachable and share `HUB_HANDOFF_SECRET`. If the hub is down, the link falls through to the hub login page.
