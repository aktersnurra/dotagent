#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
temp_dir="$(mktemp -d "${TMPDIR:-/tmp}/dotagent-test.XXXXXX")"
home_dir="$temp_dir/home"
config_dir="$home_dir/.config/opencode"

cleanup() {
  rm -rf "$temp_dir"
}
trap cleanup EXIT

mkdir -p "$config_dir/skills" "$config_dir/commands"
ln -s /elsewhere/custom.md "$config_dir/commands/custom.md"
ln -s /elsewhere/custom-skill/ "$config_dir/skills/custom-skill"

HOME="$home_dir" XDG_CONFIG_HOME="$home_dir/.config" "$repo_dir/install-opencode"
HOME="$home_dir" XDG_CONFIG_HOME="$home_dir/.config" "$repo_dir/install-opencode"

[[ "$(readlink "$config_dir/AGENTS.md")" == "$repo_dir/AGENTS.md" ]]
for skill in "$repo_dir"/skills/*/; do
  [[ "$(readlink "$config_dir/skills/$(basename "$skill")")" == "$skill" ]]
done
[[ "$(readlink "$config_dir/skills/custom-skill")" == "/elsewhere/custom-skill/" ]]
for command in "$repo_dir"/commands/*.md; do
  [[ "$(readlink "$config_dir/commands/$(basename "$command")")" == "$command" ]]
done
[[ "$(readlink "$config_dir/commands/custom.md")" == "/elsewhere/custom.md" ]]
for plugin in "$repo_dir"/opencode/plugins/*/; do
  [[ "$(readlink "$config_dir/plugins/$(basename "$plugin")")" == "${plugin%/}" ]]
done
for theme in "$repo_dir"/opencode/themes/*.json; do
  [[ "$(readlink "$config_dir/themes/$(basename "$theme")")" == "$theme" ]]
done
