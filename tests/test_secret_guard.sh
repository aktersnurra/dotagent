#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hook="$repo_dir/hooks/secret-guard.sh"

run_bash() {
  jq -n --arg cmd "$1" '{tool_name: "Bash", tool_input: {command: $cmd}}' | bash "$hook" >/dev/null
}

run_read() {
  jq -n --arg path "$1" '{tool_name: "Read", tool_input: {file_path: $path}}' | bash "$hook" >/dev/null
}

blocked() {
  if "$@"; then
    echo "expected block: $*" >&2
    exit 1
  fi
}

# The 1Password CLI config stays blocked.
blocked run_bash 'ls ~/.config/op'
blocked run_bash 'cat ~/.config/op/config'
blocked run_read "$HOME/.config/op/config"

# The GitHub CLI config stays blocked.
blocked run_bash 'ls ~/.config/gh'
blocked run_bash 'cat ~/.config/gh/hosts.yml'
blocked run_read "$HOME/.config/gh/hosts.yml"

# Paths that only start with "gh" are not secret.
run_bash 'ls ~/.config/ghostty'
run_read "$HOME/.config/ghostty/config"

# Paths that only start with "op" are not secret.
run_bash 'ls ~/.config/opencode/skills'
run_bash 'cat ~/.config/opencode/opencode.jsonc'
run_read "$HOME/.config/opencode/opencode.jsonc"
