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
# Staging and development now run locally. Only main keeps automatic deploys.
if [[ "$ref" != "main" ]]; then
  echo "Skipping Vercel build for ${ref:-unknown}; only main deploys automatically"
  exit 0
fi
echo "Vercel build continues for ${ref}"
exit 1
