# Customer profile approvals and mobile task location

Upload `cpanel-profile-approval-location-frontend.zip` to your cPanel home folder and run the following in cPanel Terminal. The update uses the existing Customer profile and task APIs.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-profile-approval-location-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-profile-approval-location-backup.XXXXXX")
  for path in admin/index.html admin/index.txt admin/__next*.txt admin/profile-approvals post-a-task; do
    if [ -e "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'
)
```

On **Admin → Dashboard**, use **Customer profile approvals** to open the pending queue. The dashboard count uses the review summary API.

On **Post a task**, tap **Go to task location**. Enter the written task address. Use your current GPS at the site, or find the address in Google Maps and paste the pin coordinates or a full Maps URL. For a short share link, open it in a browser and copy the full URL, or use latitude and longitude. Check the pin and confirm that it is the task location. The profile needs approval before the task can be submitted.
