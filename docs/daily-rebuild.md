# Daily rebuild

The board day is fixed when the edition is built, so a new Singapore day needs a new build. `scripts/daily-rebuild.mjs` builds the live edition, stages it, publishes it to Cloudflare Pages project `msme-launch` and verifies it. `.github/workflows/daily-rebuild.yml` runs it at 16:05 UTC (00:05 in Singapore).

## Options considered

| Option | Free tier | Secrets | Weakness | Verdict |
|---|---|---|---|---|
| GitHub Actions schedule | Yes. Public repo minutes are free, and a run takes a few minutes. | Two repository secrets the owner must set | GitHub may delay a scheduled run by minutes. It pauses schedules after 60 days without repository activity. | **Chosen.** Runs without the owner's Mac and fails loud by email and a red run. |
| Local scheduled job (launchd) | Yes | None beyond the existing `wrangler login` | Misses days when the Mac sleeps or is off. Nobody is told when a run is missed. | Fallback. Run the same script by hand. |
| Compute the date in the browser | Yes | None | The public projection drops future-dated, pending and withdrawn records at build time. A client cannot reveal a listing that is not in the file. Offline devices would show a clock date over stale data. | Rejected. |

## Owner action to turn the schedule on

1. Create a Cloudflare API token limited to **Account / Cloudflare Pages / Edit** for this account. Nothing else.
2. In the GitHub repository settings, add secrets `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID`.
3. Run the workflow once from the Actions tab with **publish** unticked (dry run), then once ticked.

Until the secrets exist, every scheduled run fails at the first step with a message naming them. That is deliberate.

## What a run does

1. Fetch the six pinned owner repositories, `npm ci`, `npm run check`.
2. Build the live edition and check that its day is today in Singapore.
3. Stop with `unchanged` if production already serves that build and day.
4. Stage the edition, overlay `deploy/pages/`, and copy the core files of the edition now live, so devices still running it can update.
5. Upload to branch `dev`, check `health.json`, the edition shell, a 404 for a missing chunk and the previous edition. Then upload the same stage to `main` and check again, retrying for about a minute while the alias updates.

Any failed step exits non-zero. A failed verify on `dev` never reaches `main`. The demo branch is not touched.

Dry run locally: `KIROCREW_SCRATCH=<dir> node scripts/daily-rebuild.mjs --dry-run`. It builds and stages, reads only public URLs and uploads nothing. `--publish` uploads, using `wrangler login` or the two environment variables.

## Rollback

List deployments: `npx wrangler pages deployment list --project-name msme-launch`. In the Cloudflare Pages dashboard, choose the earlier production deployment and **Rollback to this deployment**. Or rebuild the earlier commit, stage it as in `docs/handoff.md` and run `npx wrangler pages deploy <dir> --project-name msme-launch --branch main`. To stop the schedule, disable the workflow in the Actions tab.

## Limits

- Only the core files of the previous edition are carried forward. Its lazily loaded map chunks are not, so a device still on the old edition falls back to the list until it updates.
- The wrangler version is pinned in the script and needs a manual bump.
- `test/daily-rebuild.test.mjs` is not yet in `npm run check` or the required checks.
