#!/usr/bin/env bash
# Runs dispatch against real jj repos, with a stub herdr that records its calls.
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
dispatch="${DISPATCH:-$repo_dir/skills/dispatch/dispatch}"
temp_dir="$(mktemp -d "${TMPDIR:-/tmp}/dotagent-test.XXXXXX")"

cleanup() {
	rm -rf "$temp_dir"
}
trap cleanup EXIT

fail() {
	echo "FAIL: $*" >&2
	cat "$temp_dir/out" >&2 2>/dev/null || true
	exit 1
}

mkdir -p "$temp_dir/bin"
cat >"$temp_dir/bin/herdr" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$HERDR_LOG"
case "$1 $2" in
"tab create")
	[ -z "${HERDR_FAIL_TAB:-}" ] || exit 1
	echo '{"result":{"tab":{"tab_id":"w1:t9"},"root_pane":{"pane_id":"w1:p9"}}}'
	;;
"agent start")
	# HERDR_BUSY is how many starts find the shell busy.
	if [ "$(grep -c '^agent start' "$HERDR_LOG")" -le "${HERDR_BUSY:-0}" ]; then
		echo '{"error":{"code":"agent_pane_busy","message":"agent target pane w1:p9 is not an available shell"},"id":"cli:agent:start"}' >&2
		exit 1
	fi
	if [ -n "${HERDR_NOT_READY:-}" ]; then
		echo '{"error":{"code":"agent_not_ready","message":"agent is not ready"},"id":"cli:agent:start"}' >&2
		exit 1
	fi
	echo '{"result":{}}'
	;;
*) echo '{"result":{}}' ;;
esac
STUB
# Records the pauses between tries, so the tests do not have to sit through them.
cat >"$temp_dir/bin/sleep" <<'STUB'
#!/usr/bin/env bash
printf 'sleep %s\n' "$*" >>"$HERDR_LOG"
STUB
chmod +x "$temp_dir/bin/herdr" "$temp_dir/bin/sleep"

cat >"$temp_dir/jj.toml" <<'TOML'
[user]
name = "Test"
email = "test@example.com"
TOML

export JJ_CONFIG="$temp_dir/jj.toml"
export PATH="$temp_dir/bin:$PATH"
export HERDR_ENV=1 HERDR_WORKSPACE_ID=w1 HERDR_LOG="$temp_dir/herdr.log"
unset DISPATCH_BASE DISPATCH_ARGS

# A repo with one commit, an empty @ on top, and a handoff for each worker name.
new_repo() {
	root="$temp_dir/$1/repo"
	trees="$root.workspaces"
	mkdir -p "$root"
	cd "$root"
	: >"$HERDR_LOG"
	jj git init . >/dev/null 2>&1
	printf '.docs/\nignored/\n' >.gitignore
	printf 'l1\nl2\nl3\n' >a.txt
	jj commit -m base >/dev/null 2>&1
	mkdir -p .docs/handoffs
	for name in one two trail-; do echo "do $name" >".docs/handoffs/$name.md"; done
}

run() { "$dispatch" "$@" >"$temp_dir/out" 2>&1; }
ok() { run "$@" || fail "expected success: dispatch $*"; }
refuses() {
	local message="$1"
	shift
	if run "$@"; then fail "expected failure: dispatch $*"; fi
	grep -qF -- "$message" "$temp_dir/out" || fail "expected '$message' from: dispatch $*"
}
subjects() { jj log --no-graph -r '::@- ~ root()' -T 'description.first_line() ++ "\n"' 2>/dev/null; }
workspaces() { jj workspace list 2>/dev/null; }
calls() { grep -c "^$1" "$HERDR_LOG" || true; }

# Workers get their own workspace in the shared container and land in order under @.
new_repo landing
echo mine >mine.txt
ok start one two
[ -d "$trees/one" ] && [ -d "$trees/two" ] || fail "workspaces belong in $trees"
grep -q "tab create --workspace w1 --cwd $trees/one --label one --no-focus" "$HERDR_LOG" || fail "tab not opened in the workspace"
grep -q 'agent start one --kind claude --pane w1:p9 -- ' "$HERDR_LOG" || fail "agent not started in the new tab"
grep -q 'agent prompt one .*--wait --until working' "$HERDR_LOG" || fail "start must wait until the worker is working"
echo 1 >"$trees/one/one.txt"
echo 2 >"$trees/two/two.txt"
ok land one "feat: one"
ok land two "feat: two"
[ "$(subjects)" = $'feat: two\nfeat: one\nbase' ] || fail "unexpected stack: $(subjects)"
[ -f one.txt ] && [ -f two.txt ] && [ -f mine.txt ] || fail "landed or local files missing from @"
[ ! -e "$trees/one" ] && [ ! -e "$trees/two" ] || fail "landed workspaces should be gone"
grep -q 'tab close w1:t9' "$HERDR_LOG" || fail "tab not closed"

# From inside <repo>.workspaces/<feature>, workers go beside it, not in a nested container.
new_repo nested
mkdir -p "$trees"
jj workspace add --name feature -r @- "$trees/feature" >/dev/null 2>&1
cd "$trees/feature"
mkdir -p .docs/handoffs
echo "do one" >.docs/handoffs/one.md
ok start one
[ -d "$trees/one" ] || fail "worker should be a sibling of the feature workspace"
ok drop one
[ -d "$trees/feature" ] || fail "drop removed the wrong workspace"

# A conflict with uncommitted work in @ is reported, and the worker is kept.
new_repo conflict-local
printf 'l1\nMINE\nl3\n' >a.txt
ok start one
printf 'l1\nWORKER\nl3\n' >"$trees/one/a.txt"
refuses "conflicts" land one "feat: one"
[ -d "$trees/one" ] || fail "workspace deleted despite the conflict"
printf 'l1\nBOTH\nl3\n' >a.txt
ok land one "feat: one"
[ ! -e "$trees/one" ] || fail "second land should clean up"
[ "$(subjects)" = $'feat: one\nbase' ] || fail "second land changed the stack: $(subjects)"
[ "$(sed -n 2p a.txt)" = BOTH ] || fail "resolution lost"

# A conflict between two workers is reported, and drop backs the landing out.
new_repo conflict-workers
ok start one two
printf 'l1\nONE\nl3\n' >"$trees/one/a.txt"
printf 'l1\nTWO\nl3\n' >"$trees/two/a.txt"
ok land one "feat: one"
refuses "conflicts" land two "feat: two"
ok drop two
[ "$(subjects)" = $'feat: one\nbase' ] || fail "drop left the landing: $(subjects)"
[ "$(sed -n 2p a.txt)" = ONE ] || fail "drop left conflicts in @"

# land and drop only touch workspaces that dispatch created.
new_repo foreign
mkdir -p "$trees"
jj workspace add --name human -r @- "$trees/human" >/dev/null 2>&1
echo keep >"$trees/human/keep.txt"
refuses "not started by dispatch" drop human
refuses "not started by dispatch" land human "feat: human"
[ -f "$trees/human/keep.txt" ] || fail "deleted a workspace dispatch did not create"
[[ "$(workspaces)" == *human* ]] || fail "forgot a workspace dispatch did not create"

# A worker that changed nothing cannot land, and drops cleanly.
new_repo empty
ok start one
refuses "changed nothing" land one "feat: one"
ok drop one
[ ! -e "$trees/one" ] || fail "workspace left after drop"

# A worker that stacked its own changes needs a person.
new_repo stacked
ok start one
(cd "$trees/one" && echo 1 >n1 && jj commit -m extra >/dev/null 2>&1 && echo 2 >n2)
refuses "not a single change" land one "feat: one"
[ -d "$trees/one" ] || fail "workspace deleted after a refused landing"

# Every name that start accepts also works in land.
new_repo names
ok start trail-
echo t >"$trees/trail-/t.txt"
ok land trail- "feat: trailing hyphen"
refuses "bad name" start ../escape
refuses "no such handoff" start missing

# If herdr fails after the workspace exists, drop can clean up.
new_repo half-started
if HERDR_FAIL_TAB=1 run start one; then fail "start should report the herdr failure"; fi
ok drop one
[ ! -e "$trees/one" ] || fail "half-started workspace left behind"

# A new tab's shell may need a moment before it can take the agent.
new_repo busy-twice
HERDR_BUSY=2 ok start one
[ "$(calls 'agent start one --kind claude --pane w1:p9 -- ')" = 3 ] || fail "expected two busy tries and a third that starts"
[ "$(calls 'sleep 1$')" = 2 ] || fail "expected a 1 second pause after each busy try"
[ "$(calls 'agent wait')" = 0 ] || fail "waited for an agent that had started"
[ "$(calls 'agent prompt one ')" = 1 ] || fail "worker not prompted after the retries"
if grep -q 'trust prompt' "$temp_dir/out"; then fail "a busy shell is not a trust prompt"; fi

# A shell that stays busy is reported as such, and drop can clean up.
new_repo busy-always
HERDR_BUSY=99 refuses "one did not start: the shell in its tab did not get ready. Run 'dispatch drop one' before you start it again" start one
[ "$(calls 'agent start')" = 10 ] || fail "expected 10 tries, got $(calls 'agent start')"
[ "$(calls 'sleep 1$')" = 9 ] || fail "expected a pause between tries only"
[ "$(calls 'agent wait')" = 0 ] || fail "waited for an agent that never started"
[ "$(calls 'agent prompt')" = 0 ] || fail "prompted an agent that never started"
if grep -q 'trust prompt' "$temp_dir/out"; then fail "a busy shell is not a trust prompt"; fi
ok drop one

# Any other failure may be a trust prompt: one try, then wait for the person.
new_repo not-ready
HERDR_NOT_READY=1 ok start one
[ "$(calls 'agent start')" = 1 ] || fail "only a busy shell is worth another try"
[ "$(calls 'agent wait one --until idle --timeout 120000$')" = 1 ] || fail "expected a wait for the trust prompt"
grep -q 'one needs you in its tab (trust prompt?)' "$temp_dir/out" || fail "trust prompt not mentioned"
grep -q agent_not_ready "$temp_dir/out" || fail "herdr's own error is hidden"
[ "$(calls 'agent prompt one ')" = 1 ] || fail "worker not prompted after the wait"

# Handoffs must stay out of version control.
new_repo tracked
printf 'ignored/\n' >.gitignore
refuses "add .docs/ to .gitignore" start one
[ ! -e "$trees/one" ] || fail "started with tracked handoffs"

echo "dispatch tests passed"
