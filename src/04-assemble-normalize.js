/**
 * n8n Code node — "Assemble & Normalize"
 * Mode: Run Once for Each Item
 *
 * Merges the lead fields + homepage summary + qualifier output into one flat object,
 * and RE-DERIVES `tier` from `score` so routing can never disagree with the score.
 * Input: the qualifier chain output ($json.output = parsed JSON).
 */
const lead    = $('Extract Lead').item.json;
const summary = $('Summarize Company').item.json.text || '';
const q       = $json.output || {};

let score = Number(q.score);
if (!Number.isFinite(score)) score = 0;
score = Math.max(0, Math.min(100, Math.round(score)));

// Canonical tier from score — this is what the Switch routes on.
const tier = score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold';

return {
  name: lead.name,
  email: lead.email,
  domain: lead.domain,
  company_url: lead.company_url,
  is_personal_email: lead.is_personal_email,
  message: lead.message,
  company_summary: summary,
  score,
  tier,
  reasoning: q.reasoning || '',
  suggested_owner: q.suggested_owner || '',
  personalized_opening_line: q.personalized_opening_line || '',
  key_signals: Array.isArray(q.key_signals) ? q.key_signals : [],
  qualified_at: new Date().toISOString(),
};
