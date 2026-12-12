# Profile photo format and resizing update

This website update accepts valid JPEG, PNG and WebP photos even when the device supplies a generic file type. It automatically resizes large photos and converts compatible GIF, BMP, AVIF and HEIC images to JPEG. AVIF and HEIC depend on the browser’s ability to open the original photo.

Upload `cpanel-profile-photo-formats-frontend.zip` to your cPanel home folder, then run this in cPanel Terminal.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-profile-photo-formats-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-photo-formats-backup.XXXXXX")
  for path in register account/photo customer/profile dashboard helper/dashboard helper/profile; do
    if [ -d "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'
)
```

Reload registration and select a PNG. The registration form and existing photo editors use the same image processing. The existing upload API continues to validate the resulting photo.
