Team Synergy Shiny Hunting Website + More!

## Localization

Translation resources live in `src/locales/` and use the same nested keys for every language. Add new language resources and register them in `src/i18n.js`; use `useTranslation()` and `t('section.key')` for UI text. The language selector remembers the user's choice in local storage, with English as the fallback.

## Local editors

Run `npm run resourceeditor` or `npm run mapeditor` to open the corresponding editor. Both listen only on `127.0.0.1`; use the URL printed by the server rather than a `localhost` or network address. Write requests require a same-origin session token. These protections do not isolate the editors from other programs running as the same user.

## Database backups

Set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_KV_NAMESPACE_ID`, and `CLOUDFLARE_API_TOKEN` in your local environment. The token needs Workers KV Storage Read permission for the namespace. Keep the token secret and out of the repository.

Run `npm run BackupDatabases` to save the raw values of `admin_access_config`, `admin_log`, `bounties_db`, `current_members`, `events_db`, `shiny_database`, and `streamers` in a timestamped UTC folder under `backups/`. The same backup runs automatically after a successful `npm run MergeData`; a backup failure makes the command fail even if the merge already succeeded. Configure the environment variables before merging. Backup files may contain sensitive data and are ignored by Git.

Set `DISCORD_BACKUP_WEBHOOK_URL` at the top of the local backup script or in your environment to send a ZIP to Discord after each backup. The script and its test are Git-ignored and must be kept locally; a fresh clone will not include them. The ZIP contains bounties, current members, events, shinies, and streamers; admin access settings and the admin log stay local. Keep the webhook URL secret; Git-ignore does not protect it from other local users or programs. If Discord delivery fails, the command reports an error and the local backup remains available.

These are value exports, not full namespace snapshots: KV metadata and expiration are not included, and the values are read separately rather than atomically. Cloudflare KV may also return recently updated values with a delay.

## Synergy Shiny War 2026

Update `src/data/synergy-shiny-war-2026.json` with captains and player names matching the Shiny Showcase. Captains are included automatically, even if they are not in the players array. The page loads showcase catches from December 25, 2026 through January 8, 2027 (UTC) and currently uses SHOTM tier and trait scoring. Rosters rank players by their hit totals, and the hit list can be viewed together or by team. Team scores are the sum of their hits; power bars are relative to the leading score. Roster changes require a site rebuild and deployment.

The `exampleHits` array in that file contains illustrative hits and placeholder points included in scores. Remove the array or set it to `[]` to remove all examples; rebuild and deploy for the change to take effect.

The Shiny War cave background is based on [Ruakuri Cave by Pseudopanax](https://commons.wikimedia.org/wiki/File:Stalactites,_stalagmites_and_columns_in_Ruakuri_Cave.jpg), released into the public domain by its author. The image was resized and converted to WebP.



We use AI here ;)
