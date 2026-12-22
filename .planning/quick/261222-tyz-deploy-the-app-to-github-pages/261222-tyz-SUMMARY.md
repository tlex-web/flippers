---
phase: quick-261222-tyz
plan: 01
subsystem: infra
tags: [github-pages, github-actions, vite, deploy]
status: complete
requires: []
provides:
  - Production build that works from the /flippers/ subpath
  - GitHub Actions workflow that builds and deploys dist to GitHub Pages
affects: [deployment]
tech-stack:
  added: []
  patterns: [per-job least-privilege workflow permissions]
key-files:
  created: [.github/workflows/deploy.yml]
  modified: [vite.config.ts]
decisions:
  - 'Relative Vite base "./" instead of "/flippers/", so the build also works at a domain root and in vite preview'
  - "Pages write and OIDC scopes exist only in the deploy job, which runs no repo or npm code"
actuals:
  tokens: 412
  tasks: 2
  commits: 2
plan_head_before: deed62aac9d3f5dfdc128ba738fa1cb604839276
plan_head_after: e788071d11590bdb4f183b625526fba3aad545f3
metrics:
  duration: 2min
  completed: 2026-12-22
---

# Quick Task 261222-tyz: Deploy the App to GitHub Pages Summary

The Vite build now uses relative asset URLs, and a least-privilege GitHub Actions workflow is committed that deploys `dist` to Pages on a push to master or a manual run.

**Not done here:** nothing was pushed, no GitHub settings were changed, the workflow has not run on GitHub, and the live site was not checked. Push and live verification were left to the orchestrator.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Build with relative asset URLs | 34b9405 | vite.config.ts |
| 2 | Add the Pages deploy workflow | e788071 | .github/workflows/deploy.yml |

## Verification

- Task 1: `npm run build` passed. Served from `/flippers/`, the check printed `[ './assets/index-DTKF4bEE.js' ] [ 200 ]` and exited 0.
- Task 2: the check printed `workflow OK`, Prettier reported both files clean, and it exited 0. This covers the file's structure only; it does not run the workflow.
- `git diff --name-only b679f68 HEAD -- ":!.planning"` lists only the two planned files.

## Deviations from Plan

The code matches the plan, with no auto-fixes. One process note: the executor's commit guard (`git.base-branch --is-protected master`) returned `true`. Both commits were made on master anyway, because the task instructions named master as the intended branch. The guard's config override was not changed.

## Self-Check: PASSED

Both files exist, and both commits are on the local master branch.

## Orchestrator follow-up: push and live verification (2026-12-22)

- PR #5 (v1.0) was merged into master first (merge commit b679f68), on the user's choice, after lint, build, 1,523 tests and 4/4 soak gates passed on the PR head. One suite (`presentation.determinism.test.ts`) hit its 10 s hook timeout while everything ran in parallel, and passed when rerun alone.
- Pushed e788071. Workflow run 51165292010 succeeded: build 42 s, deploy 21 s.
- https://tlex-web.github.io/flippers/ returns 200 and so does its `./assets/` script.
- Played in a browser at 1280x900: Enter starts, Space launches, score reached 4,000, ball save fired, 60 fps, no console errors.
