# Hosting the 42 edition for free

No domain to buy: both hosts give a free address with HTTPS.

| part     | service             | address                  |
| -------- | ------------------- | ------------------------ |
| frontend | Vercel, Hobby       | `<project>.vercel.app`   |
| backend  | Render, free        | `<service>.onrender.com` |
| database | MongoDB Atlas, free |                          |
| redis    | Redis Cloud, free   |                          |
| sign in  | 42 and Firebase     |                          |

Use the addresses the services actually show, they add a suffix when a name is
taken. Below, `<frontend>` and `<backend>` are those two, without `https://`.

If a service asks for a bank card, check you picked the free plan.

Secrets go only into the services' own settings, never into the repository.
Render, Atlas and Redis Cloud should use the same region, close to the campus.

## 1. Vercel

The Hobby plan is for non-commercial use only.

1. Sign up, then create the project by deploying any placeholder `index.html`
   from a folder named after it: `npx vercel@68 login`, then
   `npx vercel@68 deploy --prod`. The production domain gives `<frontend>`.
2. Create a token in the account settings. Note the project ID (project
   settings) and your team or account ID (its settings).

## 2. Databases

- Atlas: create a free cluster and a database user with a long random password
  (letters and digits, so the connection string needs no escaping). Under network
  access allow `0.0.0.0/0`, Render's free addresses change.
- Redis Cloud: create a free database. If it lets you pick the eviction policy,
  choose `noeviction`. Without TLS on the free plan, traffic to it isn't
  encrypted.

## 3. Other services

`<backend>` exists once the Render service is created (step 4), come back for
the redirect URI then.

- 42 app: add the redirect URI `https://<backend>/auth/42/callback`, create a
  new secret, remove scopes the site doesn't need.
- Firebase: add `<frontend>` under Authentication, Settings, Authorized domains.
  Create a service account key.
- reCAPTCHA: create v2 checkbox keys for `<frontend>`.

## 4. Backend on Render

1. New web service from the GitHub repository, branch `42-edition`, runtime
   Docker, instance type Free. Its name gives `<backend>`.
2. Dockerfile path `docker/backend/Dockerfile`, root directory empty.
3. Environment: the variables in `env.example`.
4. Secret files: add `serviceAccountKey.json` with the Firebase key.

Render redeploys on every push to the branch.

## 5. Keep it awake

Free services sleep after 15 minutes without visitors, which also stops the
leaderboard updates. In UptimeRobot (free), add an HTTP monitor for
`https://<backend>/` every 5 minutes. One service fits the monthly free
hours, a second one on the same account wouldn't.

## 6. Frontend

In the repository, enable Actions, then under Settings, Secrets and variables,
Actions:

| kind     | name                    | value                                  |
| -------- | ----------------------- | -------------------------------------- |
| variable | `BACKEND_URL`           | `https://<backend>`                    |
| variable | `VERCEL_PROJECT_ID`     | the project ID                         |
| variable | `VERCEL_ORG_ID`         | the team or account ID                 |
| variable | `RECAPTCHA_SITE_KEY`    | site key                               |
| variable | `FIREBASE_CONFIG`       | the Firebase web config as strict JSON |
| secret   | `VERCEL_TOKEN`          | the token                              |

Push `42-edition`.

## Backups and moderation

Both run from your computer. Put `MODE=prod`, `DB_NAME`, `DB_URI` and
`REDIS_URI` into `~/monkeytype-42.env`, without quotes, outside the repository.

```bash
docker run --rm --env-file ~/monkeytype-42.env mongo:8 sh -c 'mongodump --uri "$DB_URI" --db "$DB_NAME" --archive --gzip' > "backup-$(date +%F).gz"
```

```bash
DOTENV_CONFIG_PATH="$HOME/monkeytype-42.env" pnpm --filter @monkeytype/backend moderate flags
```

Backups contain students' names, emails and photos. Redis, with the daily and
weekly boards, has no backup on the free plan.

## Limits worth watching

- Render: 512 MB RAM, little CPU, limited monthly traffic.
- Atlas: 0.5 GB of storage, and it ignores `allowDiskUse`, so very large sorts
  fail.
- Redis Cloud: 30 MB and 30 connections.
