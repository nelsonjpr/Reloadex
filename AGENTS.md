# Reloadex project notes

## Android release and updater checklist

Before publishing any Android release:

- Attach the complete installable APK to the GitHub release. A web ZIP or release-page URL is never an APK fallback.
- Point `update-manifest.json` to the exact APK asset for native updates, and confirm the release API reports that asset.
- Verify the downloaded asset is a real APK (valid ZIP/APK contents), not HTML or a redirect page saved as a file.
- Keep the Android application ID and signing certificate identical to the installed app, and increase `versionCode` above the prior release.
- Make the manifest's version and native version codes match the built APK.
- Confirm the updater handles a missing APK by showing a clear error and never passing a release page/ZIP to Android's package installer.
- Account for users updating from older app versions: their first upgrade still uses the updater already installed on their device; newer downloader fixes only help after that APK is installed.
- Do not commit, push, or publish a release unless the user explicitly asks for that action.
