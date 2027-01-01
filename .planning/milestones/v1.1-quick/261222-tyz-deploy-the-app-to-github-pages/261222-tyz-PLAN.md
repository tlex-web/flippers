---
phase: quick-261222-tyz
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - vite.config.ts
  - .github/workflows/deploy.yml
autonomous: true
requirements: [QUICK-261222-tyz]

estimate:
  tokens: 15000
  raw_tokens: 15000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "The production build loads its script when the site is served from /flippers/, not only from /"
    - "A push to master, or a manual run, builds the game and deploys dist to GitHub Pages"
    - "Only the deploy job can write to Pages or request an OIDC token"
  artifacts:
    - path: "vite.config.ts"
      provides: "Relative asset base for the production build"
      contains: 'base: "./"'
    - path: ".github/workflows/deploy.yml"
      provides: "Build and deploy workflow for GitHub Pages"
      contains: "actions/deploy-pages@v5"
  key_links:
    - from: ".github/workflows/deploy.yml"
      to: "package.json"
      via: "npm ci and npm run build in the build job"
      pattern: "npm run build"
    - from: ".github/workflows/deploy.yml"
      to: "vite.config.ts"
      via: "upload path dist matches build.outDir"
      pattern: "path: dist"
---

<objective>
Make the build work from a subpath and add the GitHub Actions workflow that deploys it to GitHub Pages.

Purpose: v1.0 is on master but has never been deployed. The site will live at https://tlex-web.github.io/flippers/, and today's build emits `/assets/...` URLs that return 404 there.
Output: one added option in `vite.config.ts` and a new `.github/workflows/deploy.yml`, each committed locally.

Out of scope for the executor: pushing, GitHub settings, and checking the live site. The orchestrator does those after this plan. Also no new dependencies, no README, no game code changes, and no test suite in the workflow (it is gated locally).
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@vite.config.ts
@package.json

Checked while planning, no need to repeat:
- `package-lock.json` is in sync and contains the Linux x64 bindings for rolldown and lightningcss, so `npm ci` can run on ubuntu-latest.
- File name casing in git matches the disk, so the Windows to Linux switch breaks no imports.
- `js-yaml` 4 is already installed (through ESLint). The Task 2 check uses it.
- Both checks below were run against a prototype: they fail on the current tree and pass with the intended change.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Build with relative asset URLs</name>
  <files>vite.config.ts</files>
  <action>
In the `defineConfig` object, add the option `base` with the value `"./"` directly after `root`. Put a short comment above it saying why: GitHub Pages serves the site from the `/flippers/` subpath, so asset URLs must be relative. Change nothing else in the file.

Do not use `"/flippers/"` as the value: the relative base is the locked decision, and it also keeps the build working at a domain root and in `vite preview`.

Commit only `vite.config.ts`. `dist/` is git-ignored, and the untracked `.planning/research/.cache/` and `.planning/state.json` are not part of this task.
  </action>
  <verify>
The command rebuilds, serves `dist` under `/flippers/` from a throwaway server that returns 404 for everything else, then requests the page and each asset it references. It takes about 30 seconds. On the current tree it prints `[ '/assets/index-*.js' ] [ 404 ]` and exits 1.
    <automated>npm run build && node -e 'const h=require("http"),f=require("fs"),p=require("path");const s=h.createServer((q,r)=>{const u=new URL(q.url,"http://x").pathname,m=u.startsWith("/flippers/")?p.join("dist",u.slice(10)||"index.html"):"";if(m&&f.existsSync(m)){r.setHeader("content-type",m.endsWith(".js")?"text/javascript":"text/html");r.end(f.readFileSync(m))}else{r.statusCode=404;r.end()}}).listen(0,async()=>{let ok=false;try{const b="http://127.0.0.1:"+s.address().port+"/flippers/",t=await(await fetch(b)).text(),a=[...t.matchAll(/(?:src|href)="([^"]*assets\/[^"]*)"/g)].map(x=>x[1]),g=await Promise.all(a.map(async x=>(await fetch(new URL(x,b))).status));console.log(a,g);ok=a.length!==0&&a.every(x=>x.startsWith("./assets/"))&&g.every(x=>x===200)}finally{process.exit(ok?0:1)}})'</automated>
  </verify>
  <done>`npm run build` passes, `dist/index.html` references its script as `./assets/...`, and that script returns 200 when the site is served from `/flippers/`.</done>
</task>

<task type="auto">
  <name>Task 2: Add the Pages deploy workflow</name>
  <files>.github/workflows/deploy.yml</files>
  <action>
Create the workflow, named "Deploy to GitHub Pages", with:

- Triggers: push to branch `master`, and `workflow_dispatch`. No pull request trigger.
- Concurrency at the workflow level: group `pages`, `cancel-in-progress: false`, so a running deployment is never cut off.
- No workflow-level `permissions`. Set them on each job.
- Job `build` on ubuntu-latest, permissions `contents: read` and `pages: read`. The second is needed because configure-pages calls the "get Pages site" API, and any scope missing from a permissions block is denied; say so in a short comment. Steps in this order: `actions/checkout@v7`; `actions/setup-node@v7` with node-version 26 and cache npm; run `npm ci`; run `npm run build`; `actions/configure-pages@v6`; `actions/upload-pages-artifact@v5` with path `dist`.
- Job `deploy` on ubuntu-latest, `needs: build`, permissions `pages: write` and `id-token: write` only. Environment name `github-pages`, with its url set to the expression for the `page_url` output of the step whose id is `deployment`. Its single step has id `deployment` and uses `actions/deploy-pages@v5`.

Use `npm ci`, not `npm install`, so CI installs exactly what the lockfile pins. Do not add a test, lint or soak step.

Commit only this file. Do not push: a push to master starts the first deployment, and the orchestrator does that.
  </action>
  <verify>
The command parses the YAML and compares triggers, concurrency, permissions, step order and the environment with the list above, then checks formatting. On the current tree it fails because the file does not exist.
    <automated>node -e 'const a=require("assert"),w=require("js-yaml").load(require("fs").readFileSync(".github/workflows/deploy.yml","utf8")),b=w.jobs.build,d=w.jobs.deploy;a.deepEqual(w.on,{push:{branches:["master"]},workflow_dispatch:null});a.deepEqual(w.concurrency,{group:"pages","cancel-in-progress":false});a.equal(w.permissions,undefined);a.deepEqual(b.permissions,{contents:"read",pages:"read"});a.deepEqual(d.permissions,{pages:"write","id-token":"write"});a.deepEqual(b.steps.map(s=>s.uses||s.run),["actions/checkout@v7","actions/setup-node@v7","npm ci","npm run build","actions/configure-pages@v6","actions/upload-pages-artifact@v5"]);a.equal(String(b.steps[1].with["node-version"]),"26");a.equal(b.steps[1].with.cache,"npm");a.equal(b.steps[5].with.path,"dist");a.equal(d.needs,"build");a.deepEqual(d.environment,{name:"github-pages",url:"${{ steps.deployment.outputs.page_url }}"});a.deepEqual(d.steps.map(s=>[s.id,s.uses]),[["deployment","actions/deploy-pages@v5"]]);console.log("workflow OK")' && npx --no-install prettier --check .github/workflows/deploy.yml vite.config.ts</automated>
  </verify>
  <done>The check prints `workflow OK`, Prettier reports both files clean, and the file is committed but not pushed.</done>
</task>

</tasks>

<threat_model>
ASVS level 1, block on high.

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| repo push to workflow run | Code on master runs on a GitHub runner with a repo token |
| npm registry to build job | Third-party packages run during install and build |
| build job to deploy job | The `dist` artifact becomes the public site |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-tyz-01 | Elevation of Privilege | build job token | medium | mitigate | Per-job permissions: the job that runs npm code gets read scopes only; `pages: write` and `id-token: write` exist only in the deploy job, which runs no repo or npm code. The Task 2 check asserts both blocks exactly. |
| T-tyz-02 | Tampering | deploy trigger | medium | mitigate | Triggers are push to master and manual run only, with no pull request trigger. The `github-pages` environment also accepts only `master`. |
| T-tyz-03 | Tampering | actions referenced by major tag | low | accept | All five are first-party `actions/*`, and major tags pick up security fixes. |
| T-tyz-04 | Information Disclosure | source maps in `dist` | low | accept | The repository is already public. |
| T-tyz-SC | Tampering | npm installs | high | mitigate | No packages are added. `npm ci` installs only lockfile versions and checks their integrity hashes. |
</threat_model>

<verification>
- Both `<automated>` commands exit 0 (run in Git Bash from the repo root).
- `git diff --name-only b679f68 HEAD -- ":!.planning"` lists only `.github/workflows/deploy.yml` and `vite.config.ts`.
</verification>

<success_criteria>
- The build works from `/flippers/`.
- The workflow is valid, least-privilege, and committed on the local branch, ready for the orchestrator to push.
</success_criteria>

<output>
Create `.planning/quick/261222-tyz-deploy-the-app-to-github-pages/261222-tyz-SUMMARY.md` when done
</output>
