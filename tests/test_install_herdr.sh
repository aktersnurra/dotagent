#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
temp_dir="$(mktemp -d "${TMPDIR:-/tmp}/dotagent-test.XXXXXX")"

cleanup() {
	rm -rf "$temp_dir"
}
trap cleanup EXIT

# A stub, because install-herdr links its plugin into the running herdr server.
mkdir -p "$temp_dir/bin"
printf '#!/bin/sh\n' >"$temp_dir/bin/herdr"
chmod +x "$temp_dir/bin/herdr"
PATH="$temp_dir/bin:$PATH"

# herdr already installed: symlinks land.
herdr_dir="$temp_dir/herdr-config"
HERDR_CONFIG_DIR="$herdr_dir" "$repo_dir/install-herdr"

[[ "$(readlink "$herdr_dir/config.toml")" == "$repo_dir/herdr/config.toml" ]]
[[ "$(readlink "$herdr_dir/lazyjj.sh")" == "$repo_dir/herdr/lazyjj.sh" ]]
[[ "$(readlink "$herdr_dir/new-jj-workspace.sh")" == "$repo_dir/herdr/new-jj-workspace.sh" ]]
[[ "$(readlink "$herdr_dir/open-workspace.sh")" == "$repo_dir/herdr/open-workspace.sh" ]]
[[ "$(readlink "$herdr_dir/workspace-picker.sh")" == "$repo_dir/herdr/workspace-picker.sh" ]]
[[ "$(readlink "$herdr_dir/review-pane.sh")" == "$repo_dir/herdr/review-pane.sh" ]]
[[ "$(readlink "$herdr_dir/tuicr-file-pane.sh")" == "$repo_dir/herdr/tuicr-file-pane.sh" ]]
[[ "$(readlink "$herdr_dir/tuicr-stack-pane.sh")" == "$repo_dir/herdr/tuicr-stack-pane.sh" ]]
[[ "$(readlink "$herdr_dir/plugins/next-agent")" == "$repo_dir/herdr/plugins/next-agent" ]]

# Re-running is idempotent: the plugin symlink is replaced, not nested inside
# the existing link's target directory.
HERDR_CONFIG_DIR="$herdr_dir" "$repo_dir/install-herdr"
[[ "$(readlink "$herdr_dir/plugins/next-agent")" == "$repo_dir/herdr/plugins/next-agent" ]]
[[ ! -e "$repo_dir/herdr/plugins/next-agent/next-agent" ]]

# herdr missing: fails with a manual-install message, no symlinks created.
# Strip every directory that has herdr from PATH rather than emptying PATH
# outright, so bash/coreutils used by install-herdr itself stay resolvable.
stripped_path=""
IFS=: read -ra path_dirs <<<"$PATH"
for path_dir in "${path_dirs[@]}"; do
	[[ -x "$path_dir/herdr" ]] || stripped_path+="${stripped_path:+:}$path_dir"
done

missing_dir="$temp_dir/herdr-config-missing"
if PATH="$stripped_path" HERDR_CONFIG_DIR="$missing_dir" "$repo_dir/install-herdr" \
	>"$temp_dir/missing.out" 2>"$temp_dir/missing.err"; then
	echo "expected install-herdr to fail when herdr is not installed" >&2
	exit 1
fi

grep -qF "https://herdr.dev" "$temp_dir/missing.err"
[[ ! -e "$missing_dir/config.toml" ]]

# macOS notification warning. Run against a minimal PATH holding only a stub
# herdr, so terminal-notifier is definitively absent regardless of what the
# host has installed. `uname` must resolve too, hence /usr/bin and /bin.
shim_dir="$temp_dir/shim"
mkdir -p "$shim_dir"
printf '#!/usr/bin/env bash\nexit 0\n' >"$shim_dir/herdr"
chmod +x "$shim_dir/herdr"

notifier_dir="$temp_dir/herdr-config-notifier"
PATH="$shim_dir:/usr/bin:/bin" HERDR_CONFIG_DIR="$notifier_dir" \
	"$repo_dir/install-herdr" >"$temp_dir/notifier.out" 2>"$temp_dir/notifier.err"

if [[ "$(uname -s)" == "Darwin" ]]; then
	grep -qF "brew install terminal-notifier" "$temp_dir/notifier.err"
else
	# The warning is macOS-only; other platforms must stay quiet about it.
	if grep -qF "terminal-notifier" "$temp_dir/notifier.err"; then
		echo "expected install-herdr not to mention terminal-notifier outside macOS" >&2
		exit 1
	fi
fi

# The warning never blocks the install.
[[ "$(readlink "$notifier_dir/config.toml")" == "$repo_dir/herdr/config.toml" ]]
