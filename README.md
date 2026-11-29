# AI Lead Qualifier & Router

A self-hosted [n8n](https://n8n.io) workflow that turns a raw inbound lead into a scored, routed, actioned record — it researches the company, asks an LLM to qualify it against an ideal-customer profile, validates the answer against a JSON schema, and routes hot / warm / cold leads to Slack, Google Sheets and email.

Runs entirely on your own machine against a local LLM, so lead data never leaves the host.

---

## Architecture

```mermaid
flowchart TD
    A["Lead arrives<br/>POST /webhook/lead-intake<br/>or hosted n8n Form"] --> B["Extract Lead<br/><i>Code node</i><br/>email → domain, company URL,<br/>free-inbox flag"]
    B --> C["Fetch Homepage<br/><i>HTTP Request</i><br/>fault-tolerant, 10s timeout"]
    C --> D["Truncate HTML<br/><i>Code node</i><br/>strip tags, cap at 4000 chars"]
    D --> E["Summarize Company<br/><i>LLM chain</i>"]
    E --> F["Qualify Lead<br/><i>LLM chain + Structured Output Parser</i><br/>score · tier · reasoning ·<br/>suggested_owner · opening line · key_signals"]
    F --> G["Assemble &amp; Normalize<br/><i>Code node</i><br/><b>tier re-derived from score</b>"]
    G --> H{"Route by Tier<br/><i>Switch</i>"}

    H -->|"hot — score ≥ 70"| HOT["Slack alert<br/>+ Sheets row<br/>+ reply email"]
    H -->|"warm — 40–69"| WARM["Sheets row<br/>+ reply email"]
    H -->|"cold — &lt; 40"| COLD["Sheets row only<br/><i>no human notified</i>"]

    G -.->|"on any node failure"| ERR["Error Trigger workflow<br/>Slack + email alert"]

    classDef llm fill:#1f2937,stroke:#6366f1,color:#fff
    classDef code fill:#111827,stroke:#10b981,color:#fff
    class E,F llm
    class B,D,G code
```

> **Canvas screenshot:** add a PNG export of the n8n canvas at `docs/workflow.png` and it will render below.

![n8n workflow canvas](docs/workflow.png)

---

## Tech stack

| Layer | Choice |
|---|---|
| Orchestration | n8n (self-hosted, Docker) |
| LLM — local variant | Ollama via `@n8n/n8n-nodes-langchain.lmChatOllama` |
| LLM — hosted variant | Google Gemini via `@n8n/n8n-nodes-langchain.lmChatGoogleGemini` |
| Output validation | `outputParserStructured` against `prompts/output-schema.json` |
| Custom logic | JavaScript Code nodes (`src/`) |
| Destinations | Slack Incoming Webhook, Google Sheets, SMTP email |
| Config | `.env` + `$env` expressions — no secrets in the workflow JSON |

## Workflows

| File | Nodes | What it is |
|---|---|---|
| `workflow.json` | 20 | **Main pipeline**, local-LLM variant (Ollama). Action nodes ship **disabled** so it runs end-to-end and routes before you attach any credentials. |
| `workflow.client.json` | 23 | **Deployable variant**: hosted LLM (Gemini) instead of Ollama, adds a Form trigger, and uses **draft mode** — the drafted reply goes to your own team for review; direct auto-send nodes ship disabled. Credentials stripped. |
| `workflow.error-handler.json` | 3 | **Error Trigger** workflow — fires on any failure in the main workflow and posts the workflow name, failing node and error message to Slack (email alert included, disabled by default). |

## Code nodes

| File | Purpose |
|---|---|
| `src/01-extract-domain.js` | Normalizes payloads from either the Webhook or the Form trigger; derives email domain and company URL; flags consumer inboxes against an 18-domain list |
| `src/02-truncate-html.js` | Strips scripts/styles/tags and caps homepage text at 4000 chars to bound LLM cost |
| `src/03-dedupe-by-email.js` | Optional helper — drops repeat emails within a batch |
| `src/04-assemble-normalize.js` | Flattens lead + summary + LLM output into one record and **re-derives `tier` from `score`** |

---

## Setup

**Prerequisites:** Docker, and [Ollama](https://ollama.com) if you use the local variant.

```bash
git clone https://github.com/1ordmk/ai-lead-qualifier.git
cd ai-lead-qualifier
cp .env.example .env          # then fill it in
docker compose up -d
```

Open <http://localhost:5678> and create the owner account.

1. **Pull a model** (local variant): `ollama pull llama3.1:8b`
2. **Import the workflows** — n8n → *Import from File* → `workflow.json` and `workflow.error-handler.json`
3. **Add credentials** in the n8n UI:
   - *Ollama* (base URL `http://host.docker.internal:11434`) — or *Google Gemini* for the client variant
   - *Google Sheets* (service account is simplest — share the sheet with the service-account address)
   - *SMTP* for outbound email
   - Slack needs **no credential** — it posts to the `SLACK_WEBHOOK_URL` from `.env`
4. **Fill `.env`** with `SLACK_WEBHOOK_URL`, `NOTIFY_EMAIL`, `GOOGLE_SHEET_ID`, then `docker compose up -d` again so the container picks them up
5. **Set the error workflow** — in the main workflow's *Settings → Error workflow*, select the imported error handler (the exported JSON carries a `{{YOUR_ERROR_WORKFLOW_ID}}` placeholder)
6. **Enable the action nodes** you want (they ship disabled) and activate the workflow

**Sheet headers** (the Sheets nodes auto-map by header name):

```
qualified_at, name, email, domain, company_url, score, tier, reasoning,
suggested_owner, personalized_opening_line, key_signals
```

### Try it

```bash
bash test/send-test-lead.sh 0     # one lead
bash test/send-test-lead.sh       # all fixtures in test/sample-leads.json
```

---

## Sample input / output

**Input** — `POST /webhook/lead-intake`

```json
{
  "name": "Alex Rivera",
  "email": "alex@example.com",
  "website": "https://example.com",
  "message": "I run a ~30-person B2B digital marketing agency. We're drowning in manual client reporting and routing inbound leads by hand. Budget is approved and we want this automated within two weeks."
}
```

**Output** — the record written to Sheets and used for routing

```json
{
  "name": "Alex Rivera",
  "email": "alex@example.com",
  "domain": "example.com",
  "company_url": "https://example.com",
  "is_personal_email": false,
  "company_summary": "A digital agency offering strategy, design and build services to mid-market clients.",
  "score": 85,
  "tier": "hot",
  "reasoning": "Clear ICP match with an explicit, repeatable pain point and an approved budget. The two-week timeline signals real urgency.",
  "suggested_owner": "Founder",
  "personalized_opening_line": "I noticed you're routing inbound leads by hand across three tools — that's exactly the glue work this removes.",
  "key_signals": ["30-person B2B agency", "manual client reporting", "budget approved", "two-week timeline"],
  "qualified_at": "2026-01-01T12:00:00.000Z"
}
```

---

## Design decisions

**Structured output validation, not prompt-and-hope.** The qualifier is bound to a `outputParserStructured` node backed by `prompts/output-schema.json`. The LLM must return all six fields with the right types, or the node fails loudly instead of passing a malformed blob downstream. Free-text parsing was never an option once the output feeds a Switch.

**`tier` is re-derived from `score` in code, not trusted from the model.** During development the model would return `score: 90` alongside `tier: "warm"` — internally inconsistent, and the Switch routes on `tier`. `src/04-assemble-normalize.js` recomputes it (`≥70 hot`, `40–69 warm`, `<40 cold`), so routing can never contradict the number. The schema still asks the model for a tier, but the code owns the decision.

**A separate Error Trigger workflow.** n8n's error workflows are a different execution context — wiring failure handling into the main graph would mean every node needed its own error branch, and a failure in the branch itself would be silent. One small workflow catches failures from anywhere in the pipeline and names the failing node.

**Action nodes ship disabled.** A fresh clone runs end-to-end and demonstrates routing without any Slack/Sheets/SMTP credentials, and can't email anyone by accident. You enable each destination as you configure it.

**Draft mode in the client variant.** The deployable variant sends the drafted reply to the operator's own inbox for review rather than straight to the lead; the direct auto-send nodes exist but ship disabled.

**Homepage text capped at 4000 characters.** Bounds token cost and latency per lead, and homepages put the useful positioning copy near the top.

**Secrets via `$env` expressions.** Slack webhook, notify address and sheet ID are read from the environment inside nodes, so the exported workflow JSON is safe to commit.

---

## Limitations

- **Homepage enrichment is shallow** — one HTTP GET of the root URL. No JS rendering, so SPA-only sites return little; sites that block non-browser agents return nothing. A missing page degrades to "No public website found" rather than failing.
- **Scoring is only as good as the ICP prompt.** `prompts/qualifier-system-prompt.md` encodes one specific profile. `prompts/qualifier-system-prompt.CLIENT-TEMPLATE.md` is a fill-in-the-blanks version for retargeting.
- **Small local models drift.** Qualitative scores vary run to run; the deterministic tier derivation bounds the blast radius, but exact scores are not reproducible.
- **No deduplication across runs.** `src/03-dedupe-by-email.js` only dedupes within a single batch. Repeat submissions create repeat rows.
- **No retry/backoff on the LLM calls.** A transient model error fails that execution; the error workflow reports it but nothing re-queues it.
- **Single-tenant by design.** One ICP, one Slack channel, one sheet per deployment.
- **Not load-tested.** Built and verified against single-lead submissions; no throughput or concurrency numbers are claimed.

---

## License

MIT — see [LICENSE](LICENSE).
