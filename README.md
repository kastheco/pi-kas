# pi-kas

Kas's Pi package for custom extensions, skills, prompts, and themes.

## use locally

```bash
git clone https://github.com/kastheco/pi-kas.git
cd pi-kas
pi install "$PWD"
```

Reload an existing Pi session with `/reload` after installing or changing the package.

## commands

### `/docs [scope]`

Loads `project-documentation-reconciliation` and starts a reconciliation turn. Optional text is passed to the skill as the task scope.

```text
/docs
/docs reconcile this repo's README and canonical Notion project hub
```

The underlying skill remains available as `/skill:project-documentation-reconciliation`.

## skills

### `relax`

cuts an over-engineered agent plan back to the simplest version that keeps your request, decisions, and acceptance criteria. it asks before changing a decision or criterion.

pi loads it from this package. for claude code, codex, and omp, link it from the repo root:

```bash
mkdir -p ~/.agents/skills ~/.claude/skills
ln -s "$PWD/skills/relax" ~/.agents/skills/relax   # codex, omp
ln -s "$PWD/skills/relax" ~/.claude/skills/relax   # claude code
```

link it instead of copying. pi reads `~/.agents/skills` too, and it only skips the duplicate when both paths resolve to the same file.

| harness | command |
|---|---|
| claude code | `/relax` |
| codex | `$relax` |
| pi, omp | `/relax` or `/skill:relax` |

## langsmith tracing for omp

`omp-extensions/langsmith/` sends omp sessions to langsmith. sessions outside the `allow` directories in `~/.omp/agent/langsmith.json` start muted, so they send timing and usage but no content. secrets in known formats are redacted before upload. `/langsmith-tracing mute` and `unmute` override it until the directory changes.

```bash
(cd omp-extensions/langsmith && bun install)
ln -s "$PWD/omp-extensions/langsmith" ~/.omp/agent/extensions/langsmith
```

## layout

- `extensions/` custom slash commands and runtime behavior
- `skills/` packaged agent skills
- `prompts/` prompt templates
- `themes/` Pi themes
