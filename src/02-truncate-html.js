/**
 * n8n Code node — "Truncate HTML"
 * Mode: Run Once for Each Item
 *
 * Input : homepage HTTP response ($json) + lead fields from the "Extract Lead" node.
 * Output: lead fields + company_text (plain text, capped to control LLM cost).
 */
const MAX_CHARS = 4000;

// The HTTP node replaces the item with its response, so re-attach the lead fields.
const lead = $('Extract Lead').item.json;

// The homepage body can land in a few shapes depending on the response format.
let html = '';
if (typeof $json === 'string') html = $json;
else if (typeof $json.data === 'string') html = $json.data;
else if (typeof $json.body === 'string') html = $json.body;

const company_text = html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, MAX_CHARS);

return {
  ...lead,
  company_text,
  company_text_chars: company_text.length,
  homepage_ok: company_text.length > 0,
};
