/**
 * n8n Code node — OPTIONAL "Dedupe by Email"
 * Mode: Run Once for All Items
 *
 * Drops items whose email already appeared earlier in the SAME execution batch.
 * (Useful if you feed many leads at once, e.g. from a Sheet or CSV.)
 *
 * For dedupe ACROSS runs, replace the in-memory Set with a lookup against an
 * n8n Data Store, a DB, or a "seen emails" sheet.
 */
const seen = new Set();
const out = [];

for (const item of $input.all()) {
  const email = String(item.json.email || item.json['Work Email'] || '').trim().toLowerCase();
  if (email && seen.has(email)) continue; // skip duplicate
  if (email) seen.add(email);
  out.push(item);
}

return out;
