![42 Monkeytype](./frontend/static/images/githubbanner42.png)
<br />

# About

A typing test for 42 students: sign in with your 42 account and compete with your
campus and promo.

**Try it: https://monkeytype-42.vercel.app**

An unofficial fork of [Monkeytype](https://github.com/monkeytypegame/monkeytype),
not affiliated with Monkeytype or 42.

## Features

- Sign in with 42, with your intra login and photo
- Daily, weekly XP and all-time leaderboards: all of 42, your campus, your promo
  or your friends
- Profiles, results history, XP
- Server-side cheat checks and moderation commands
- Everything you know from Monkeytype: test modes, languages, themes, sounds
- No ads, no merch

## Run it locally

Needs Node 24.22.1, pnpm, Docker, a Firebase project and a
[42 API app](https://profile.intra.42.fr/oauth/applications).

1. Install:

   ```bash
   pnpm i
   ```

2. Follow the Firebase and config file steps in
   [CONTRIBUTING_ADVANCED.md](./docs/CONTRIBUTING_ADVANCED.md).

3. Copy `backend/example.env` to `backend/.env` and add:

   ```
   FT_CLIENT_ID=
   FT_CLIENT_SECRET=
   ```

   Set the redirect URI of your 42 app to
   `http://localhost:5005/auth/42/callback`.

4. Start MongoDB and Redis:

   ```bash
   cd backend && pnpm docker-db-only
   ```

5. From the project root, start the site on http://localhost:3000:

   ```bash
   pnpm dev
   ```

Never commit `backend/.env` or the Firebase service account key.

## Moderation

```bash
pnpm --filter @monkeytype/backend moderate flags
```

Also `ban <login>`, `unban <login>`, `badge <login> <id>` (18 is Maintainer) and
`remove-scores <login> --yes` (can't be undone).

The cheat check limits in the repository are loose defaults. Set stricter ones
privately in `ANTICHEAT_LIMITS`, see
[limits.ts](./backend/src/anticheat/limits.ts).

## Credits and license

Built on [Monkeytype](https://github.com/monkeytypegame/monkeytype) by Miodec and
its [contributors](https://github.com/monkeytypegame/monkeytype/graphs/contributors).

Licensed under [GPL-3.0](./LICENSE).
