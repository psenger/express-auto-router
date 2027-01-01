# NPM Package Deployment Workflow

- [Prerequisites](#prerequisites)
- [Branch Strategy](#branch-strategy)
- [Development Workflow](#development-workflow)
- [Release & Deployment Process](#release--deployment-process)
  * [Phase 1: Validate on Main](#phase-1-validate-on-main)
  * [Phase 2: Prepare Release](#phase-2-prepare-release)
  * [Phase 3: Merge, Tag, and Publish](#phase-3-merge-tag-and-publish)
  * [Phase 4: Cleanup](#phase-4-cleanup)
- [Important Notes](#important-notes)
  * [GitHub Pages Setup](#github-pages-setup)
  * [Version Strategy](#version-strategy)
  * [Pre-release Checklist](#pre-release-checklist)
  * [Rollback Process](#rollback-process)
  * [First Release](#first-release)
- [Troubleshooting](#troubleshooting)
  * [Common Issues](#common-issues)
  * [Validation Commands](#validation-commands)
  * [Version Bump Caveats](#version-bump-caveats)
- [How CHANGELOG Generation Works](#how-changelog-generation-works)
  * [Conventional Commits Format](#conventional-commits-format)
  * [Commit Types and CHANGELOG Sections](#commit-types-and-changelog-sections)
  * [Breaking Changes](#breaking-changes)
  * [Examples](#examples)
  * [Customizing CHANGELOG Generation](#customizing-changelog-generation)

## Prerequisites
- Install npmrc for managing NPM identities: `npm i npmrc -g`
- Create and switch to public profile:
  ```bash
  npmrc -c public
  npmrc public
  ```

## Branch Strategy

This repository uses **trunk-based development**:

- `main` - Single long-lived branch; always releasable, source for npm packages and release tags (`v*`)
- `feat/*`, `fix/*`, `chore/*`, `docs/*` - Short-lived work branches created from `main` and merged back via Pull Request
- `release/v*` - Short-lived release PR branch (if `main` branch protection requires PRs for version bumps)

## Development Workflow

1. **Create a ticket/issue** in GitHub Issues and follow [CONTRIBUTING](./CONTRIBUTING.md).

2. **Create a short-lived branch from `main`**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/123-add-new-api
   # or fix/456-fix-bug, chore/789-cleanup
   ```

3. **Develop and commit using Conventional Commits**
   ```bash
   git add .
   git commit -m "feat: add new API endpoint (#123)"
   ```

4. **Keep your branch up to date with `main`**
   ```bash
   git checkout main
   git pull origin main
   git checkout feat/123-add-new-api
   git merge main
   ```

5. **Open a Pull Request to `main`**
   - Push your branch: `git push -u origin feat/123-add-new-api`
   - Open a PR targeting `main` and link the issue (`Closes #123`)
   - Ensure CI passes and request review
   - Merge to `main` (head branch is deleted automatically)

## Release & Deployment Process

### Phase 1: Validate on Main

Pull the latest `main` and run the full test suite and package check:

```bash
git checkout main
git pull origin main

npm ci
npm run build
npm run test:coverage
npm run test:lint

# Verify tarball contents before releasing
npm pack --dry-run

# Test CommonJS integration
cd test/integration-cjs
npm ci
npm test
cd ../..

# Test ESM integration
cd test/integration-esm
npm ci
npm test
cd ../..
```

### Phase 2: Prepare Release

Create a short-lived release branch from `main` (if PRs are required on `main`):

```bash
git checkout -b release/vX.Y.Z main
```

1. **Preview the release (DRY RUN)**
   ```bash
   npm run release -- --release-as major --dry-run
   # or:
   npm run release -- --release-as minor --dry-run
   npm run release -- --release-as patch --dry-run
   ```

   Review the dry run output for:
   - Correct version bump
   - Expected commits in CHANGELOG sections
   - Breaking changes clearly highlighted

2. **Execute the version bump**
   ```bash
   npm run release -- --release-as patch # or minor / major
   ```
   This updates `package.json`, `package-lock.json`, and `CHANGELOG.md`, commits the bump, and creates a local git tag.

3. **Rebuild README with the new version**
   ```bash
   npm run build:readme
   git add README.md
   git commit -m "chore: release v$(node -p "require('./package.json').version")"
   ```

4. **Push the release branch and open a PR to `main`**
   ```bash
   git push -u origin release/vX.Y.Z
   ```
   Open a PR targeting `main`, ensure CI passes, and merge it.

### Phase 3: Merge, Tag, and Publish

1. **Pull the merged release commit on `main` and tag it**
   ```bash
   git checkout main
   git pull origin main

   # If the PR was squash-merged, move the local tag to the merge commit on main:
   git tag -fa vX.Y.Z -m "chore(release): X.Y.Z" HEAD
   git push origin vX.Y.Z
   ```
   Pushing the `v*` tag automatically triggers GitHub Pages deployment via `.github/workflows/docs.yml`.

2. **Verify npm authentication and publish**
   ```bash
   npmrc public
   npm whoami
   npm pack --dry-run
   npm publish --access public
   ```

3. **Create a GitHub Release** (optional)
   - Create a release from the `vX.Y.Z` tag and copy the relevant `CHANGELOG.md` entry.

### Phase 4: Cleanup

Delete any merged local release/feature branches:

```bash
git fetch --prune origin
git branch -d release/vX.Y.Z # or -D if squash-merged
```

## Important Notes

### GitHub Pages Setup
Documentation is built and deployed automatically by `.github/workflows/docs.yml` when a `v*` tag is pushed (or via manual `workflow_dispatch`):
- No separate `publish` branch is required.
- Ensure repo **Settings → Pages → Source** is set to **GitHub Actions**.

### Version Strategy
- **Major** (`x.0.0`): Breaking API changes
- **Minor** (`1.x.0`): New features, backwards compatible
- **Patch** (`1.0.x`): Bug fixes, backwards compatible

### Pre-release Checklist
- [ ] All unit and integration tests passing on `main`
- [ ] Lint passing (`npm run test:lint`)
- [ ] `npm pack --dry-run` shows only intended files (`dist/`, `package.json`, `README.md`, `LICENSE`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`)
- [ ] Dry run executed and `CHANGELOG.md` preview reviewed
- [ ] Version bump is appropriate (major/minor/patch)
- [ ] `README.md` rebuilt after version bump
- [ ] Peer review completed on release PR

### Rollback Process
If something goes wrong after publishing:
1. Deprecate the bad version: `npm deprecate @psenger/express-auto-router@<version> "Reason; use <new-version>"` (or `npm unpublish` within 72 hours if critical)
2. Revert the bad commit on `main` via a PR
3. Release a new patch version from `main`

### First Release
For the very first release:
```bash
npm run release -- --first-release
```

## Troubleshooting

### Common Issues
1. **"Working directory not clean"** - Commit or stash changes before release
2. **"Tag already exists"** - Move or delete the local tag: `git tag -d v1.0.0` (and `git push origin :v1.0.0` if already pushed)
3. **"npm ERR! 403"** - Check npm authentication: `npm whoami`
4. **Version mismatch** - Ensure `package-lock.json` is updated: `npm install`

### Validation Commands
```bash
# Check what will be published
npm pack --dry-run

# Check package size
npm pack --dry-run 2>&1 | grep "npm notice package size"

# Verify package contents
tar -tzf $(npm pack)

# Preview commits since last tag
git log $(git describe --tags --abbrev=0)..HEAD --oneline

# Check for conventional commit format
git log $(git describe --tags --abbrev=0)..HEAD --pretty=format:"%s" | grep -E "^(feat|fix|perf|revert)(\(.+\))?:"

# Find commits that might be missing from CHANGELOG
git log $(git describe --tags --abbrev=0)..HEAD --pretty=format:"%s" | grep -v -E "^(feat|fix|perf|revert|chore|docs|style|refactor|test|build|ci)(\(.+\))?:"
```

### Version Bump Caveats

1. **Version conflicts**: Check existing tags and current version:
   ```bash
   git tag -l | sort -V
   npm pkg get version
   ```

2. **Pre-release versions**:
   ```bash
   npm run release -- --release-as 2.0.0
   ```

3. **Wrong commits in CHANGELOG**: Common causes:
   - Typos in commit type (`feat:` not `feature:` or `Feat:`)
   - Missing colon (`feat add feature` should be `feat: add feature`)
   - Non-conventional commits from before adopting the standard

## How CHANGELOG Generation Works

The `npm run release` command uses **commit-and-tag-version** (the actively maintained fork of `standard-version`) which automatically generates `CHANGELOG.md` from Conventional Commits.

### Conventional Commits Format
```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### Commit Types and CHANGELOG Sections
- `feat:` → Features
- `fix:` → Bug Fixes
- `perf:` → Performance Improvements
- `revert:` → Reverts
- `docs:` → Documentation (usually excluded)
- `style:` → Code style (usually excluded)
- `refactor:` → Code refactoring (usually excluded)
- `test:` → Tests (usually excluded)
- `build:` → Build system (usually excluded)
- `ci:` → CI configuration (usually excluded)
- `chore:` → Chores (usually excluded)

### Breaking Changes
Add `BREAKING CHANGE:` in the commit body or use `!` after the type:
```bash
feat!: remove deprecated API endpoint

BREAKING CHANGE: The /api/v1/users endpoint has been removed.
Use /api/v2/users instead.
```

### Examples
```bash
# Feature - goes in CHANGELOG
git commit -m "feat: add user authentication module"

# Bug fix - goes in CHANGELOG
git commit -m "fix: resolve memory leak in data processor"

# Feature with scope
git commit -m "feat(api): add pagination to GET /users endpoint"

# Breaking change - highlighted in CHANGELOG
git commit -m "feat!: change API response format

BREAKING CHANGE: API now returns data in 'results' field instead of root level"

# Won't appear in CHANGELOG
git commit -m "chore: update dependencies"
git commit -m "docs: improve README examples"
```

### Customizing CHANGELOG Generation
If you need to customize how `CHANGELOG.md` is generated, create a `.versionrc` or `.versionrc.json` file:
```json
{
  "types": [
    {"type": "feat", "section": "Features"},
    {"type": "fix", "section": "Bug Fixes"},
    {"type": "perf", "section": "Performance Improvements"},
    {"type": "docs", "section": "Documentation", "hidden": false}
  ],
  "commitUrlFormat": "https://github.com/yourusername/yourrepo/commit/{{hash}}",
  "compareUrlFormat": "https://github.com/yourusername/yourrepo/compare/{{previousTag}}...{{currentTag}}"
}
```
