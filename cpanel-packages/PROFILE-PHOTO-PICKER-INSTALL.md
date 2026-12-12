# Open the photo picker from an UrbanHelpHub avatar

This website update uses the photo endpoint already installed by the Marketplace Profile release. Upload `cpanel-profile-photo-picker-frontend.zip` to your cPanel home folder and run this in cPanel Terminal.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-profile-photo-picker-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-photo-picker-backup.XXXXXX")
  for path in account/photo dashboard helper/dashboard helper/profile; do
    if [ -d "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'
)
```

Click the Helper avatar in the desktop dashboard or open the dashboard menu on mobile. The photo in Helper **Edit profile** and in the Customer dashboard’s **Your profile** card also opens the file picker. Choose an image, review the preview and select **Save photo**. The current page reloads to show the saved photo.
