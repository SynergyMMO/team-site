Team Synergy Shiny Hunting Website + More!

## Localization

Translation resources live in `src/locales/` and use the same nested keys for every language. Add new language resources and register them in `src/i18n.js`; use `useTranslation()` and `t('section.key')` for UI text. The language selector remembers the user's choice in local storage, with English as the fallback.

## Local editors

Run `npm run resourceeditor` or `npm run mapeditor` to open the corresponding editor. Both listen only on `127.0.0.1`; use the URL printed by the server rather than a `localhost` or network address. Write requests require a same-origin session token. These protections do not isolate the editors from other programs running as the same user.

## Synergy Shiny War 2026

Update `src/data/synergy-shiny-war-2026.json` with captains and player names matching the Shiny Showcase. Captains are included automatically, even if they are not in the players array. The page loads showcase catches from December 25, 2026 through January 8, 2027 (UTC) and currently uses SHOTM tier and trait scoring. Rosters rank players by their hit totals, and the hit list can be viewed together or by team. Team scores are the sum of their hits; power bars are relative to the leading score. Roster changes require a site rebuild and deployment.

The `exampleHits` array in that file contains illustrative hits and placeholder points included in scores. Remove the array or set it to `[]` to remove all examples; rebuild and deploy for the change to take effect.

The Shiny War cave background is based on [Ruakuri Cave by Pseudopanax](https://commons.wikimedia.org/wiki/File:Stalactites,_stalagmites_and_columns_in_Ruakuri_Cave.jpg), released into the public domain by its author. The image was resized and converted to WebP.



We use AI here ;)
