# Project workflow

- Commit and push completed changes to the app, tests, and component reference data to the private GitHub repository as work progresses. Use coherent checkpoints throughout longer tasks and push completed work before returning to the user.
- GitHub remote: `origin`, https://github.com/whosawhatsis/first-wiring-workbench.git. Preserve private visibility. Verify each push succeeded; report any blocker promptly.
- Include new component reference data and vendor CAD used by the app; review ignored files so relevant evidence is not accidentally omitted. Do not commit credentials or transient caches.
- Run checks appropriate to the changes before committing. GitHub pushes and Sites deployments are separate operations; a Sites release does not replace a GitHub push.
- Sites Git cannot accept the large vendor CAD objects in the GitHub history. For publishing, open the current Site source in an isolated temporary checkout, copy the current GitHub-tracked files except `references/vendor-cad/*.STEP`, `*.step`, and `*.stp`, verify app/test/reference files match, then use the supported Sites packaging workflow. Keep the full CAD history in GitHub `main`; mirror the lightweight published source commit to GitHub `sites-release` as well. Never force-push or remove CAD from `main` to satisfy deployment limits.
