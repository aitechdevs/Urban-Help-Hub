# Improve mobile GPS and location messages

This website update includes the Customer profile approval shortcut and mobile task location improvements. It waits up to 30 seconds for a current GPS reading with reported accuracy of 100 metres or better. It gives separate messages for denied access, an approximate reading, an unavailable fix, and timeout. Customers can cancel the GPS lookup and enter a map pin instead.

Download the corrected `cpanel-mobile-gps-frontend.zip` from the same revision as this guide. The original archive used owner-only permissions, which could cause a 403. Replace any earlier ZIP in your cPanel home folder and run this in cPanel Terminal to install or repair the update.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-mobile-gps-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-mobile-gps-backup.XXXXXX")
  for path in admin/index.html admin/index.txt admin/__next*.txt admin/profile-approvals helper/dashboard post-a-task; do
    if [ -e "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'

  # Repair permissions on files and directories listed in this package.
  unzip -Z1 "$zip" | while IFS= read -r path; do
    case "$path" in
      */) chmod 755 "./${path%/}" ;;
      *)  chmod 644 "./$path" ;;
    esac
  done
)
```

On Android, allow **Location** and **Precise location** for Chrome in the phone’s app permissions. Open UrbanHelpHub and allow Location in Chrome’s site permissions. Then go to **Post a task → Go to task location → Use my current location**. Keep the page open while the device gets a GPS fix.
