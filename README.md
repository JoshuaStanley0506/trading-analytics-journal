# TradeLedger

TradeLedger logs closed trades and calculates realized performance in USD. It uses Next.js App Router, Tailwind CSS, Recharts, Supabase Auth and PostgreSQL. Private reads and writes use the signed-in user's Supabase session and PostgreSQL row-level security.

## Structure

| Path | Responsibility |
| --- | --- |
| `app/dashboard`, `components` | Dashboard, calendar, charts, trade journal and profile |
| `app/api`, `app/auth`, `proxy.ts` | Validated data routes, session refresh and auth callbacks |
| `lib` | Zod contracts, closed-trade CSV parser, queries and decimal arithmetic |
| `supabase/migrations` | Profiles, strategy registry, trades, indexes and row-level security |
| `supabase/tests`, `tests` | Owner isolation checks and calculation, validation and import tests |

## Local setup

Use Node.js 22 and npm. Copy the example file and fill in the Supabase URL and anon key for a linked project, or start the local Supabase stack with Docker.

```bash
npm ci
cp .env.example .env.local
npx supabase start
npx supabase status
npm run dev
```

For the local stack, set the URL and anon key printed by Supabase in `.env.local`. Local confirmation email is available through the email testing URL reported by `supabase status`. The app uses the local confirmation template in `supabase/config.toml`. Google sign-in requires separately configuring a Google provider.

```bash
npm run lint
npm run typecheck
npm test
npm run build
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f supabase/tests/isolation.sql
```

The SQL test expects the migrations to be applied. It wraps fixtures in a transaction and rolls them back.

## Import closed trades

[Download the example CSV](public/trades-template.csv). Upload a comma-delimited `.csv` file with one row per matched round trip. The importer accepts UTF-8, UTF-16 files with a byte order mark, and Windows-1252 exports. Reports with headers such as `Ticker`, `Direction`, `Open Price`, `Close Price`, `Qty`, `Open Date`, and `Close Date` are supported. **Buy/Sell refers to opening direction.** Convert execution or fill ledgers into closed round trips using your broker's matching and fee allocation before importing. Enter ISO dates or US month/day/year dates. Dates in timestamp columns retain the calendar date written in the file.

Use USD prices and fees. Enter the correct multiplier for options and futures. Omitted multiplier defaults to 1, omitted fees to zero, and omitted asset class to Stock. If an export uses a different quantity or commission sign convention, the importer treats each as its absolute magnitude. Separate CSV strategy tags with `|` or `;`. Each file can contain up to 500 trades, plus the header, and be up to 512 KB. A validation error rejects the entire file. A repeated exact normalized row is tracked by occurrence within its file. Identical fills exported in different subsets can be ambiguous without a broker trade ID. A deleted imported row can be restored by importing its source file again.

## Metric definitions

- Net P&L = signed price change × quantity × contract multiplier − fees. The decimal precision is preserved between PostgreSQL and the calculation engine. Display amounts round to USD cents at the end.
- Win rate counts wins over all closed trades, including breakeven trades in the denominator. Profit factor divides gross positive P&L by absolute gross negative P&L. When only gains exist, it displays infinity.
- Average R:R is mean realized net P&L divided by initial adverse price risk × size × multiplier, using only trades with an initial stop.
- Equity starts from zero. Drawdown is the largest peak-to-trough drop across daily realized balances, including the starting zero. It measures realized daily drawdown.
- Periods use recorded exit dates. Every tagged trade contributes to each applicable strategy group.

## Supabase and Vercel production deployment

Create the Supabase project and run the following from this application directory.

```bash
npx supabase login
read -r -p 'Supabase project ref: ' project_ref
npx supabase link --project-ref "$project_ref"
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

In Supabase Auth URL Configuration, set **Site URL** to the production origin and allow `https://YOUR_DOMAIN/auth/callback` and `https://YOUR_DOMAIN/auth/confirm`. Keep the localhost equivalents only where local testing is intended. TradeLedger supports the default confirmation link and the optional template in `supabase/templates-confirmation.html`. Configure a custom SMTP sender to deliver confirmation emails to people outside the Supabase team. For Google OAuth, enable the provider in Supabase and register the Supabase Auth callback URL shown on that provider's settings page in Google Cloud.

Create a private GitHub repository and push this directory as the repo root.

```bash
git init -b main
git add .
git commit -m "Build TradeLedger trading analytics journal"
gh auth login
gh repo create trading-analytics-journal --private --source=. --remote=origin --push
```

Link or create the Vercel project. Add each value at the prompt. The service-role key is documented in `.env.example` for server-side extensions. The application does not require it in Vercel.

```bash
npx vercel login
npx vercel link
npx vercel env add NEXT_PUBLIC_SUPABASE_URL --environment production
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY --environment production
npx vercel env add SITE_URL --environment production
npx vercel git connect
npx vercel --prod
```

Set `SITE_URL` to the stable Vercel production domain or custom domain. Use that same domain in Supabase Auth. For Vercel preview builds, configure preview-scoped variables and a matching Auth allow-list. Confirm the deployed login and test sign-up, Google sign-in, profile edit, manual trade CRUD, CSV re-import, filters and charts. Repeat with a second account to verify isolation end to end.

Official setup references: [Supabase SSR setup](https://supabase.com/docs/guides/auth/server-side/nextjs), [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations), [Vercel CLI deployment](https://vercel.com/docs/projects/deploy-from-cli).
