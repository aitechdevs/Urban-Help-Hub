# Customer profile and direct edit shortcuts

Upload `cpanel-customer-profile-direct-edits-frontend.zip` to your cPanel home folder. The package includes the current profile photo editor and uses the already-installed Customer Profile and Marketplace Profile APIs.

```bash
(
  set -eu
  cd "$HOME/public_html"
  zip="$HOME/cpanel-customer-profile-direct-edits-frontend.zip"
  unzip -tq "$zip"

  backup=$(mktemp -d "$HOME/uhh-customer-profile-backup.XXXXXX")
  for path in dashboard account/photo customer/profile; do
    if [ -d "$path" ]; then cp -a --parents "$path" "$backup/"; fi
  done
  echo "Website pages backed up in $backup"

  unzip -oq "$zip" '_next/*'
  unzip -oq "$zip" -x '_next/*'
)
```

On the Customer dashboard, open the account menu and choose **Edit profile** or **Change profile photo**. The **Your profile** card also links directly to name, email, phone and address fields. The photo saves immediately. Changes to profile details are submitted through the existing Admin review process.
