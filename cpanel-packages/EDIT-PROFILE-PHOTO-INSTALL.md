# Edit profile photos in UrbanHelpHub

This website update uses the existing photo upload endpoint from the Marketplace Profile release. Upload `cpanel-edit-profile-photo-frontend.zip` to your cPanel home folder and run this in cPanel Terminal.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-edit-profile-photo-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-edit-photo-backup.XXXXXX")
  for path in account/photo customer/profile dashboard helper/dashboard helper/profile; do
    if [ -d "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'
)
```

Helpers can select their dashboard photo or use **Edit profile → Change profile photo**. On mobile, the dashboard menu also has the **Change profile photo** link. Customers can open **Your profile** on the dashboard or find the link on their profile editor. Select a JPG, PNG or WebP image up to 2 MB, review the preview and choose **Save photo**.
