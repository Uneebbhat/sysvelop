# Lead email campaigns: setup

`/admin/campaigns` sends one personal email per lead from `hello@sysvelop.com` through Hostinger
SMTP. Code: `src/lib/campaign/`.

## Before you send anything

- Hostinger does not allow unsolicited or mass email. A suspended mailbox also stops your normal
  business email. Upload only people who agreed to be contacted.
- Start low. The default is 50 a day. Raise it slowly, and stay under your plan's daily limit.

## Production setup (Vercel)

1. **Database.** Apply the new migration once, with the production `DATABASE_URL` / `DIRECT_URL` in
   `.env.local`:

   ```
   npm run db:migrate
   ```

   It only adds tables (`email_templates`, `campaigns`, `campaign_recipients`, `suppressions`,
   `mail_state`).

2. **Environment variables.** In Vercel, Settings, Environment Variables, scope **Production only**:

   | Name | Value |
   | --- | --- |
   | `MAIL_SEND_ENABLED` | `true` |
   | `SMTP_PASSWORD` | the `hello@sysvelop.com` mailbox password |
   | `MAIL_POSTAL_ADDRESS` | your mailing address (printed under every email) |
   | `NEXT_PUBLIC_SITE_URL` | the live `https://` address, without a trailing slash |

   Optional: `MAIL_DAILY_CAP` (50), `MAIL_SEND_INTERVAL_SECONDS` (30), `ADMIN_TIMEZONE` (the daily
   cap counts from midnight there; UTC if unset), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`.

3. **Redeploy**, so the variables take effect.

4. **First check.** In `/admin/campaigns/new`, send a test to yourself. This proves the password and
   the SMTP connection from Vercel. In the received message, check that SPF and DKIM pass. Then send
   a campaign to one or two of your own addresses and check that the unsubscribe link works.

## How it behaves

- "Sent" means the SMTP server accepted the message. It does not mean it was delivered. Bounces
  arrive in the `hello@` inbox and are not read by the dashboard.
- **Sending runs only while the campaign page is open.** It starts as soon as you confirm. Close the
  page and it waits; open it again and it carries on. There is no cron job or background worker.
- When the daily cap is reached, open the campaign again the next day to send the rest.
- A sign-in failure pauses at once. Five SMTP errors in a row pause too. Fix the cause, then press
  Resume.
- A row that says "May have been sent" or "Interrupted" is never resent, not even by Retry, because
  the person could get two copies. To send to them anyway, put them in a new campaign and tick
  "Include people already emailed".
- Unsubscribe links add the address to the do-not-email list. Some mail apps unsubscribe by sending
  an email to `hello@` with the subject "unsubscribe": add those addresses by hand under
  **Do not email**, and do the same for anyone who replies asking you to stop.
- Campaigns and their lead lists are deleted after 12 months. The do-not-email list is kept.

## On localhost (`npm run dev`)

| `MAIL_SEND_ENABLED` | Where emails go |
| --- | --- |
| anything but `true` | only to the address you sign in to `/admin` with (test mode, tagged "Test") |
| `true` | **to the leads in your file** |

To send to leads from your computer, also set `MAIL_POSTAL_ADDRESS` and
`MAIL_LINK_URL=https://www.sysvelop.com`, then restart `npm run dev`.

- Unsubscribe links point at the live site, so they work only once this feature is deployed there
  and both use the same database. Until then, a reply or the mail app's unsubscribe button reaches
  `hello@`: add those addresses under **Do not email**.

## Lead files

CSV or Excel (`.xlsx`, first sheet only). Old `.xls` and PDF are not read: save those as `.xlsx` or
"CSV UTF-8". Keep lead files out of the project, and especially out of `public/`, which is published.

## Tests

```
npm run db:up       # local Postgres in Docker
npm run test:unit   # mocked mailer, throwaway schema
```
