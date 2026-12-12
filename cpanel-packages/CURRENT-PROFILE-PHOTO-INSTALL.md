# Make the current profile photo visible and editable

This package includes the dashboard photo picker and displays the current profile photo on the dedicated editor. The existing photo API from the Marketplace Profile release handles saving.

Upload `cpanel-current-profile-photo-frontend.zip` to your cPanel home folder. Run this in cPanel Terminal.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-current-profile-photo-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-current-photo-backup.XXXXXX")
  for path in account/photo customer/profile dashboard helper/dashboard helper/profile; do
    if [ -d "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'
)
```

Reload the Helper dashboard after installation. Clicking the current avatar opens your device’s file picker. On the separate photo editor, you can also click your current photo or use **Choose File**. Choosing a new image shows a preview. Use **Save photo** to apply it.
