#!/usr/bin/env bash
# Pre-publish check. Prints only OK or the name of the failed check. Never echoes secrets.
set -u
set -o pipefail
cd "$(dirname "$0")/.." || exit 2
fail() { echo "FAIL: $1"; exit 1; }

# 1. forbidden tracked files
FILES=$(git ls-files) || fail "git-ls-files"
if printf '%s\n' "$FILES" | grep -E -q '\.(keystore|jks|apk|aab)$|keystore\.properties|local\.properties'; then
  fail "tracked-sensitive-files"
fi
HIST=$(git log --all --name-only --pretty=format:) || fail "git-log"
if printf '%s\n' "$HIST" | grep -E -q '\.(keystore|jks|apk|aab)$|(^|/)keystore\.properties$|(^|/)local\.properties$'; then
  fail "sensitive-files-in-history"
fi

LOG=$(mktemp); trap 'rm -f "$LOG"' EXIT
git log --all -p > "$LOG" 2>/dev/null || fail "git-log"
# Pattern checks skip files that legitimately describe the patterns (plans/specs and this script).
LOGP=$(mktemp); trap 'rm -f "$LOG" "$LOGP"' EXIT
git log --all -p -- . ':(exclude)docs/superpowers' ':(exclude)scripts/check-secrets.sh' > "$LOGP" 2>/dev/null || fail "git-log"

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

# 4. real keystore passwords (never echoed)
if [ -f android/keystore.properties ]; then
  for key in storePassword keyPassword; do
    pw=$(grep -E "^[[:space:]]*${key}[[:space:]]*=" android/keystore.properties | head -1 | sed -E 's/^[^=]*=[[:space:]]*//; s/[[:space:]]+$//')
    if [ -n "$pw" ] && grep -F -q -- "$pw" "$LOG"; then
      fail "keystore-password-in-history"
    fi
    pw=""
  done
fi
echo OK
