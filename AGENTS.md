# AGENTS.md

## Develop and verify

- Run Node, pnpm and Tauri commands from `app/`; there is no root workspace. CI uses Node 24 and pnpm 12: `pnpm install --frozen-lockfile`.
- `pnpm dev` serves web on fixed port `1420`; `pnpm tauri dev` opens the desktop app. Run the separate Go API (`swarnimcodes/metamorphosis`) locally at `http://localhost:3000` or set `VITE_API_URL` in `app/.env.local`. Username dev login needs `VITE_DEV_LOGIN=true` there and `DEV_LOGIN=true` on the API. Root `.env` settings belong to the API.
- Before finishing, run `pnpm build && pnpm test` from `app/`. Build runs `tsc` before Vite; there is no separate lint or format check. For one file: `pnpm exec vitest run src/lib/units.test.ts`. Tests are colocated `*.test.ts` and run in Node without a DOM or live API.
- Use `pnpm tauri build` or `pnpm tauri android build` for bundles. Tauri passes `--mode desktop` or `--mode android` to Vite, selecting both the matching `app/.env.*` file and the build-time CSP (`src/lib/csp.ts`). Plain `pnpm build` targets web (`/api` by default); dev does not inject CSP. See the `desktop` job in `.github/workflows/release.yml` for Linux build dependencies.

## Change the app

- Add hash routes in `app/src/router.ts` and wire screens in `app/src/App.tsx`. `plan.md` is an old brainstorm, not a current spec.
- Use `api` from `app/src/api/client.ts` for Metamorph requests so concurrent 401s share token refresh. Keep the handwritten JSON types in `app/src/api/types.ts` in sync with the API.
- Keep TanStack Query keys in `app/src/lib/queryKeys.ts` and invalidation policy in `app/src/lib/invalidate.ts`. Preserve optimistic updates and rollback in `app/src/stores/workout.ts`.
- Auth changes must account for the web Google popup, desktop system-browser PKCE, and Android native sign-in with browser/deep-link fallback (`app/src/lib/google.ts`, `platform.ts`).
- Reuse the Tailwind v4 recipes in `app/src/lib/ui.ts` (`cx()` lets later utilities win). Use full utility strings and Base UI state variants for widgets. Tailwind `max-[Npx]` is exclusive: `max-[361px]` matches the old `max-width: 360px`.
- `app/public/geo/` is committed generated data. After changing `country-state-city`, regenerate from `app/` with `node scripts/build-geo.mjs`. Keep the committed Tauri Android project at `app/src-tauri/gen/android/`; it contains native code used by releases.

## Release and deploy

- Before shipping API changes, update `deploy/api-ref` to the full commit SHA; merging in `swarnimcodes/metamorphosis` alone does not ship them. From the repo root, `./deploy/build.sh` builds the pinned API and web app into `deploy/out/`; `API_SRC=../metamorphosis ./deploy/build.sh` uses a local checkout. See `deploy/README.md` for deployment and rollback (which does not undo DB migrations).
- Keep versions in `app/package.json`, `app/src-tauri/tauri.conf.json`, `Cargo.toml` and `Cargo.lock` in sync (both Cargo files are in `app/src-tauri/`). A push touching `tauri.conf.json` on `main` can publish a release. Use `Bump the version to X.Y.Z` so release notes omit the bookkeeping commit.
- For release/deploy changes, run the relevant root checks from `.github/workflows/ci.yml`: `scripts/test-changelog.sh`, `scripts/test-release-notes.sh`, `scripts/check-icons.sh`, `deploy/server/test-metamorph-deploy.sh`, and `bash -n` for edited shell scripts.
- Local Android signing: `./deploy/android-release.sh [apk|aab]` needs `ANDROID_HOME` and a private signing config (`MM_SIGNING_ENV` or `~/.config/metamorph/release-signing.env`). Keep signing material and `deploy/out/` out of git.
