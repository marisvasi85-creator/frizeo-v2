#!/bin/bash
# Vercel Ignored Build Step. Exit 0 cancels the build. Exit 1 continues it.
# These review branches must not create a compiled preview while Meta App
# Review is using staging. staging and main still build.
set -euo pipefail
ref="${VERCEL_GIT_COMMIT_REF:-}"
case "$ref" in
  cursor/tiktok-brand-mark-7518|cursor/tiktok-staging-tenant-access-7518|cursor/tiktok-token-refresh-7518)
    echo "Skipping Vercel build for ${ref}"
    exit 0
    ;;
esac
# Preview builds for documentation-only commits waste Function Storage.
# main and staging still build so production and staging stay current.
if [[ "$ref" != "main" && "$ref" != "staging" ]]; then
  if git rev-parse --verify HEAD^ >/dev/null 2>&1; then
    changed="$(git diff --name-only HEAD^ HEAD || true)"
    if [[ -n "$changed" ]] && ! grep -Evq '\.(md|txt)$' <<<"$changed"; then
      echo "Skipping Vercel build for documentation-only preview ${ref}"
      exit 0
    fi
  fi
fi
echo "Vercel build continues for ${ref:-unknown}"
exit 1
