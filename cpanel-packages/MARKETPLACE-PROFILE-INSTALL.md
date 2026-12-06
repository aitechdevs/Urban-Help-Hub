# UrbanHelpHub profile requirements and GPS check-in

These packages include the previous profile photo, GPS, and arrival alert release. Install this pair directly if you skipped that release. Back up the active database and upload both ZIP files to your cPanel home directory. The PHP and website changes are installed together during a brief maintenance window.

```bash
(
  set -eu
  PHP85=/opt/cpanel/ea-php85/root/usr/bin/php
  api_zip="$HOME/cpanel-marketplace-profile-api.zip"
  web_zip="$HOME/cpanel-marketplace-profile-frontend.zip"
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
  for path in account/photo register post-a-task dashboard helper/dashboard; do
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

## Verify the profile requirements

- A Customer needs a profile photo and an approved city, province or state, country, and postal code to post or resubmit a task. Customers can still use their dashboard and existing bookings. Complete the location details through **Edit Customer profile** and approve the submitted change in the Admin review queue.
- An incomplete Helper can browse previews of published tasks. The previews show the service, title and general location. Complete the service area, profile photo, and administrator verification. An active approved service and current approved government photo ID are required to accept or start that service. The server checks eligibility again when the customer confirms a Helper and when the Helper starts a booked job.
- The **Upload profile photo** link lets existing Customers and Helpers supply a missing photo. Government identity documents remain a separate step under **Manage identity documents**.
- Once approved, Helpers can see Google Maps directions for matched tasks and check in at the task location to start. Arrival adds a chat message and in-app alert. The existing mail job sends the arrival email. Old bookings with no pin use the original start button and still require Helper eligibility.

If installation stops after maintenance mode begins, review the error before reopening the site. To restore the prior version, copy the backed-up API and web trees over their respective folders, run `artisan route:clear`, then run `artisan up`. The added phone-sharing column can stay in place.
