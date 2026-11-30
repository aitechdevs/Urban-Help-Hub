# Start UrbanHelpHub with a clean database

This procedure prepares a second database for the launch. It copies existing Admin and Super Admin accounts and their passwords, roles, statuses, profiles, and email confirmation records. It also copies service categories, platform settings and social links, and the migration history. The new database starts without Customers, Helpers, tasks, chats, payment records, payouts, sessions, or marketplace notifications. Historical records and audit logs stay in the original database.

## Prepare the new database

1. In cPanel, open **Manage My Databases** and create `urbanhelp_launch`. Use the full, prefixed database name shown by cPanel in the commands below.
2. Add the same database user that UrbanHelpHub currently uses to the new database and grant **All Privileges** on the new database. The existing database user still needs access to the original database during setup.
3. Open phpMyAdmin. Select the **current** UrbanHelpHub database and use **Export → Quick → SQL** to download a full backup. Store it privately.
4. Export the same database again using **Custom → SQL** and select **Structure** for every table, with **Data** cleared. Clear the **CREATE DATABASE / USE** option if shown. Keep **AUTO_INCREMENT** values if offered. Import this structure-only file while the **new** database is selected. If a **Routines, events, and triggers** section is offered, leave those options unchecked when exporting structure.
5. Upload `cpanel-fresh-launch-api.zip` to your cPanel home folder.

## Install and preview

Run this in cPanel Terminal. Set `LAUNCH_DB` to the exact name shown by cPanel for the new database.

```bash
cd "$HOME/urbanhelphub/project/backend-api"
PHP85=/opt/cpanel/ea-php85/root/usr/bin/php
LAUNCH_DB=cpkygjzj_urbanhelp_launch
unzip -tq "$HOME/cpanel-fresh-launch-api.zip" &&
unzip -oq "$HOME/cpanel-fresh-launch-api.zip" &&
"$PHP85" artisan marketplace:prepare-launch-database "$LAUNCH_DB"
```

Review the administrator count and make sure you see **Preview complete**. If the command reports live payments or payouts, review them before switching databases. A database switch has no effect on PayPal transactions themselves.

## Prepare and switch the site

Run the following in the same terminal during a brief maintenance window. Keep your cPanel tabs open.

```bash
(
  set -eu
  cd "$HOME/urbanhelphub/project/backend-api"
  umask 077
  backup=$(mktemp -d "$HOME/uhh-fresh-launch-backup.XXXXXX")
  cp -p .env "$backup/.env"
  chmod 600 "$backup/.env"
  echo "Environment backup saved in $backup"
)
```

```bash
"$PHP85" artisan down &&
"$PHP85" artisan marketplace:prepare-launch-database "$LAUNCH_DB" --apply
```

Confirm the prompt and wait for **Launch database prepared**. If the copy fails, restore public access with `"$PHP85" artisan up` while the original database is still configured.

In cPanel File Manager, edit the backend `.env`. Set **DB_DATABASE** to the new full database name. If you already use **DB_URL**, update its database name too. Keep the existing database user, database password, app key, and PayPal settings.

```bash
"$PHP85" artisan config:cache &&
"$PHP85" artisan migrate:status &&
"$PHP85" artisan paypal:check-live
```

Confirm the command reports **0 payments and 0 payouts** needing Sandbox review and your expected payment switches. Then bring the app back online.

```bash
"$PHP85" artisan up
```

Sign in again as Super Admin. Check the dashboard, settings and home-page services. Any long-running application workers should be restarted after the configuration change.

If the cutover needs to be reversed, restore the original database name in `.env`, run `artisan config:cache`, and bring the app back online. After accepting any new signups or payments on the new database, review them before reverting to the original database.
