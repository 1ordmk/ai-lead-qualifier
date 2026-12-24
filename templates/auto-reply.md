# Auto-reply email (HOT / WARM leads)

Used by the **Auto-reply** Send Email nodes. The hook is the AI's
`personalized_opening_line`, which references something specific about the lead —
that's what makes it read like a human wrote it.

In the n8n node, the `{{ ... }}` placeholders below map to `{{ $json.<field> }}`
(e.g. `{{ name }}` → `{{ $json.name }}`, `{{ key_signals[0] }}` → `{{ $json.key_signals[0] }}`).

---

**Subject:** Quick note on your message, {{ name }}

Hi {{ name }},

{{ personalized_opening_line }}

I help teams like yours automate the manual, repetitive parts of the workflow — things
like {{ key_signals[0] }} — so your people can focus on higher-value work. If you're open
to it, I'd love to show you a short example tailored to your setup.

Would a quick call this week work?

Best,
Muhammad Mustafa

—
*Sent automatically because your inquiry looked like a strong fit. Reply STOP to opt out.*
