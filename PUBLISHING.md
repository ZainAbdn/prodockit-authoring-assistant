# Publishing checklist

Steps only the repo owner can do (account creation/credentials) - everything else in this repo is ready to go.

## 1. Push to GitHub

```bash
# Create the repo at github.com/new first (public, name: prodockit-authoring-assistant, no README/license/.gitignore - this repo already has them), then:
git remote add origin https://github.com/<your-username>/prodockit-authoring-assistant.git
git push -u origin main
```

## 2. Fix the placeholders

Find-and-replace these across the repo (they're deliberately obvious so nothing publishes silently with a wrong value):

- `ZainAbdn` — in `package.json` (`repository`/`bugs`/`homepage`) and `README.md` (replaces `TODO-YOUR-GITHUB-USERNAME`).
- `ZainAbdn` — in `package.json`'s `publisher` field (replaces `TODO-REPLACE-WITH-YOUR-REGISTERED-PUBLISHER-ID`).
- `ZainAbdn` — in `README.md`'s Marketplace link (replaces `TODO-YOUR-PUBLISHER-ID`).
- `Zain` — in `LICENSE`'s copyright line (replaces `TODO-YOUR-NAME`).

```bash
# Verify no TODO- placeholders are left
grep -rn "TODO-" --include="*.md" --include="*.json" .
```

## 3. Register a Marketplace publisher

1. Create (or reuse) an [Azure DevOps organization](https://dev.azure.com/) — free, just needs a Microsoft account.
2. Go to [marketplace.visualstudio.com/manage](https://marketplace.visualstudio.com/manage) and create a **publisher** — the ID you choose here is what goes in `package.json`'s `publisher` field (step 2).
3. In Azure DevOps, generate a **Personal Access Token** scoped to *Marketplace → Manage* (full guide: [Get a Personal Access Token](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#get-a-personal-access-token)). Copy it now — it's shown once.

## 4. First publish

Either from your machine:

```bash
npm install
npx @vscode/vsce login <your-publisher-id>   # pastes in the PAT from step 3
npm run publish                               # = vsce publish, reads version from package.json
```

...or let CI do it: add the PAT as a repo secret named `VSCE_PAT` (Settings → Secrets and variables → Actions → New repository secret), then cut a [GitHub Release](../../releases/new) — `.github/workflows/publish.yml` runs `vsce publish` automatically on every published release.

## 5. Keep the copy inside zendoc-template in sync (optional)

You chose to keep a copy at `zendoc-template-mz00982/tools/vscode-extension/` alongside this standalone repo, rather than removing it. They'll drift unless you manually port changes both ways — there's no automation for that today. If that becomes annoying, the cleanest fix later is to delete the copy in zendoc-template and replace its `README.md`/quickstart mentions with a link + install instructions pointing at this repo/the Marketplace listing instead.
