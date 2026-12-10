#!/usr/bin/env bash
# Pre-publish check. Prints only OK or the name of the failed check. Never echoes secrets.
set -u
cd "$(dirname "$0")/.." || exit 2
fail() { echo "FAIL: $1"; exit 1; }

# 1. forbidden tracked files
if git ls-files | grep -E -q '\.(keystore|jks|apk|aab)$|keystore\.properties|local\.properties'; then
  fail "tracked-sensitive-files"
fi

LOG=$(mktemp); trap 'rm -f "$LOG"' EXIT
git log --all -p > "$LOG" 2>/dev/null
# Pattern checks skip files that legitimately describe the patterns (plans/specs and this script).
LOGP=$(mktemp); trap 'rm -f "$LOG" "$LOGP"' EXIT
git log --all -p -- . ':(exclude)docs/superpowers' ':(exclude)scripts/check-secrets.sh' > "$LOGP" 2>/dev/null

# 2. artifact link
grep -F -q -i -- 'claude.ai/artifact' "$LOGP" && fail "artifact-link-in-history"

# 2b. password assignments with non-placeholder value
if grep -E -i -h '(storePassword|keyPassword)=' "$LOGP" \
   | sed -E 's/.*(storePassword|keyPassword)=//I' \
   | sed -E 's/[[:space:]]+$//' \
   | grep -E -v '^$|^<.*>$|^CHANGE_ME$|^\*+$' | grep -q .; then
  fail "password-assignment-in-history"
fi

# 3. denylist
if [ -f .secrets-denylist ]; then
  n=0
  while IFS= read -r term || [ -n "$term" ]; do
    n=$((n+1))
    [ -z "$term" ] && continue
    if grep -F -q -i -- "$term" "$LOG"; then
      fail "denylist entry $n"
    fi
  done < .secrets-denylist
fi

# 4. real keystore password
if [ -f android/keystore.properties ]; then
  pw=$(grep -E '^storePassword=' android/keystore.properties | head -1 | cut -d= -f2-)
  if [ -n "$pw" ] && grep -F -q -- "$pw" "$LOG"; then
    fail "keystore-password-in-history"
  fi
  pw=""
fi
echo OK
