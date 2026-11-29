/**
 * n8n Code node — "Extract Lead"
 * Mode: Run Once for Each Item
 *
 * Input : raw lead. Works for BOTH the Form Trigger (fields at top level)
 *         and the Webhook node (fields arrive under $json.body).
 * Output: normalized lead + email domain + company_url + personal-inbox flag.
 */
const FREE = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'outlook.com', 'hotmail.com',
  'live.com', 'msn.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com',
  'pm.me', 'gmx.com', 'mail.com', 'zoho.com', 'yandex.com',
]);

// Form Trigger puts fields at the top level; Webhook puts them under .body.
const f = $json.body ?? $json;

const pick = (...keys) => {
  for (const k of keys) {
    if (f[k] !== undefined && f[k] !== null && String(f[k]).trim() !== '') return String(f[k]).trim();
  }
  return '';
};

const name          = pick('Name', 'name', 'full_name');
const email         = pick('Work Email', 'email', 'work_email', 'Email').toLowerCase();
const message       = pick('Message', 'message', 'notes');
const intended_tier = pick('intended_tier').toLowerCase(); // test-only hint; ignored in production
let   website       = pick('Company Website', 'company_website', 'website', 'Website');

const at = email.indexOf('@');
const domain = at >= 0 ? email.slice(at + 1) : '';
const is_personal_email = domain ? FREE.has(domain) : true;

const normalizeUrl = (u) => {
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u.replace(/\/+$/, '');
};

// Prefer an explicitly provided website; otherwise derive from a business email domain.
let company_url = normalizeUrl(website);
if (!company_url && domain && !is_personal_email) company_url = 'https://' + domain;

return { name, email, domain, company_url, is_personal_email, message, intended_tier };
