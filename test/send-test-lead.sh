#!/usr/bin/env bash
#
# Post the sample leads to the live workflow webhook and print the qualification result.
#
#   bash test/send-test-lead.sh         # send every lead in test/sample-leads.json
#   bash test/send-test-lead.sh 0       # send only lead index 0 (the HOT one)
#
# Requires: the "AI Lead Qualifier & Router" workflow to be ACTIVE in n8n.
# The qualifier runs a local LLM, so each lead can take ~5-30s to come back.
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE="${N8N_BASE_URL:-http://localhost:5678}"
URL="$BASE/webhook/lead-intake"
LEADS_FILE="$DIR/test/sample-leads.json"

send() {
  local lead="$1"
  local who; who="$(printf '%s' "$lead" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("name"),"<"+d.get("email","")+">")')"
  echo "──────────────────────────────────────────────"
  echo "→ Sending lead: $who"
  curl -sS -X POST "$URL" -H "Content-Type: application/json" -d "$lead" \
    | python3 -m json.tool 2>/dev/null || echo "(no JSON body returned — check the n8n Executions tab)"
  echo
}

COUNT="$(python3 -c "import json;print(len(json.load(open('$LEADS_FILE'))))")"

if [ "${1:-all}" = "all" ]; then
  for i in $(seq 0 $((COUNT - 1))); do
    lead="$(python3 -c "import json;print(json.dumps(json.load(open('$LEADS_FILE'))[$i]))")"
    send "$lead"
  done
else
  lead="$(python3 -c "import json;print(json.dumps(json.load(open('$LEADS_FILE'))[$1]))")"
  send "$lead"
fi
