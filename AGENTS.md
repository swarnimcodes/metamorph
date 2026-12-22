# AGENTS.md

## Develop and verify

- Run pnpm and Tauri commands from `app/`; CI uses Node 24, pnpm 12, and `pnpm install --frozen-lockfile` against `app/pnpm-lock.yaml`.
- `pnpm dev` binds to port `1420` and fails if it is taken; `pnpm tauri dev` uses the same server. The Go API lives in `swarnimcodes/metamorphosis`. Dev calls `http://localhost:3000` directly unless `VITE_API_URL` is set in `app/.env.local`. Username login requires `VITE_DEV_LOGIN=true` even in Vite dev, plus `DEV_LOGIN=true` on the API. Root `.env.example` is for the API.
- Before finishing, run `pnpm build && pnpm test` from `app/`. Build type-checks before bundling; there is no separate lint or format check. For one file: `pnpm exec vitest run src/lib/units.test.ts`. Tests run in Node without a DOM or live API.
- Plain `pnpm build` uses `.env.production` (`/api`, stripped by Caddy). `pnpm tauri build` and `pnpm tauri android build` select Vite's `desktop` and `android` modes, respectively, changing both env and CSP (`app/src/lib/csp.ts`). Vite injects CSP only on builds. See `.github/workflows/release.yml` for native build dependencies.

## Change the app

- Web and Tauri share the React app. Add hash routes in `app/src/router.ts` and wire screens in `app/src/App.tsx`. `plan.md` is an old brainstorm.
- Use `api` from `app/src/api/client.ts` to preserve the API base path and share token refresh across concurrent 401s. Keep handwritten API types in `app/src/api/types.ts` in sync with the Go API.
- Keep query keys in `app/src/lib/queryKeys.ts` and cache invalidation in `app/src/lib/invalidate.ts`. Preserve optimistic updates and rollback in `app/src/stores/workout.ts`.
- Google sign-in has three paths: web popup, desktop system-browser PKCE, and Android native sign-in with a browser/deep-link fallback (`app/src/components/GoogleButton.tsx`, `app/src/lib/google.ts`). Desktop dev reads OAuth settings from `app/.env.local`; desktop bundles can use `app/.env.desktop.local`.
- Reuse `app/src/lib/ui.ts` recipes (`cx()` lets later utilities win) and Base UI state variants. Tailwind `max-[Npx]` is exclusive: use `max-[361px]` for an inclusive `360px` breakpoint.
- After updating `country-state-city`, run `node scripts/build-geo.mjs` from `app/` and commit `app/public/geo/`; builds do not regenerate it. `app/src-tauri/gen/android/` contains checked-in native code used by releases; do not replace it by reinitializing Tauri Android.

## Release and deploy

- API deploys use the full SHA in `deploy/api-ref`. From the root, `./deploy/build.sh` builds the pinned API and web into `deploy/out/`; use `API_SRC=../metamorphosis ./deploy/build.sh` for a local API checkout. Rollback leaves startup DB migrations applied; see `deploy/README.md`.
- Sync versions in `app/package.json` and `app/src-tauri/{tauri.conf.json,Cargo.toml,Cargo.lock}`. A push touching `tauri.conf.json` on `main` can publish an unreleased version when `AUTO_RELEASE=true`. Use `Bump the version to X.Y.Z` to omit the commit from release notes.
- For release/deploy edits, run the relevant checks in the `scripts` job of `.github/workflows/ci.yml` from the root.
- To sign Android builds locally, run `./deploy/android-release.sh [apk|aab|all]` from the root. It requires `ANDROID_HOME` and a private signing config (`MM_SIGNING_ENV`, default `~/.config/metamorph/release-signing.env`).
