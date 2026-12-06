# UrbanHelpHub profile photos and job check-in

Back up the active database and upload both ZIP files to your cPanel home directory. The PHP and website changes are installed together during a brief maintenance window.

```bash
(
  set -eu
  PHP85=/opt/cpanel/ea-php85/root/usr/bin/php
  api_zip="$HOME/cpanel-job-check-in-api.zip"
  web_zip="$HOME/cpanel-job-check-in-frontend.zip"
  api_dir="$HOME/urbanhelphub/project/backend-api"
  web_dir="$HOME/public_html"

  unzip -tq "$api_zip"
  unzip -tq "$web_zip"
  backup=$(mktemp -d "$HOME/uhh-job-check-in-backup.XXXXXX")
  mkdir "$backup/api" "$backup/web"
  echo "Backup directory is $backup"

  cd "$api_dir"
  cp -p --parents routes/api.php "$backup/api/"
  unzip -Z1 "$api_zip" | while IFS= read -r path; do
    if [ -f "$path" ]; then cp -p --parents "$path" "$backup/api/"; fi
  done

  cd "$web_dir"
  for path in register post-a-task dashboard helper/dashboard; do
    if [ -d "$path" ]; then cp -a --parents "$path" "$backup/web/"; fi
  done

  cd "$api_dir"
  "$PHP85" artisan down
  unzip -oq "$api_zip"
  "$PHP85" artisan migrate --path=database/migrations/2026_12_06_000001_add_task_phone_sharing.php --force
  include="require __DIR__.'/profile-photos.php';"
  if ! grep -Fqx "$include" routes/api.php; then
    printf '\n%s\n' "$include" >> routes/api.php
  fi
  "$PHP85" artisan route:clear
  "$PHP85" artisan route:list --path=api/profile-photos

  cd "$web_dir"
  unzip -oq "$web_zip" '_next/*'
  unzip -oq "$web_zip" -x '_next/*'
  cd "$api_dir"
  "$PHP85" artisan up
)
```

For the arrival email, the existing UrbanHelpHub email cron must be running. In cPanel **Cron Jobs**, check for the existing command that runs `approvals:send-emails`. For timely arrival alerts, a once-per-minute schedule is appropriate. If that command is already scheduled, edit the schedule if needed.

```text
* * * * * cd "$HOME/urbanhelphub/project/backend-api" && /opt/cpanel/ea-php85/root/usr/bin/php artisan approvals:send-emails --limit=20
```

Once installed:

1. Register a Customer and Helper with profile photos. Confirm both email addresses.
2. Post a task, confirm its GPS pin and optionally enable calls. Before accepting, the Helper should see **Google Maps directions** in Opportunities.
3. Accept and confirm the booking as usual. The Helper can open the chat and, if the customer opted in and has a number on file, call the customer from the confirmed job.
4. When the existing start conditions are satisfied, use **Check in and start** near the task pin. The app checks one GPS reading against a 150-metre radius and requires reported GPS accuracy of 100 metres or better. The Customer receives a task chat entry and in-app alert immediately. The email is sent by the existing mail job.
5. Bookings created before GPS was added keep their original start flow. Editing and resubmitting an older task adds a GPS pin. Existing accounts can continue to sign in and display initials if they lack a photo.

If installation stops after maintenance mode begins, review the error before reopening the site. To restore the prior version, copy the backed-up API and web trees over their respective folders, run `artisan route:clear`, then run `artisan up`. The added phone-sharing column can stay in place.
