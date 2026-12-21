# Migrate a legacy `protectCalls` setting

[Peak Guard](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md)

Stop work and close the host, including tray windows. Keep the exact previous package. Review each profile separately. Do not install over an explicit legacy `protectCalls` override until it has been converted. A profile without this setting defaults to observe. The converter never writes browser preferences or changes other plugins' settings.

From a source checkout with Node 24+, npm and tar run `npm ci`, `npm test` and `npm pack`. The migration command is also in the tarball at `package/dist/migrate.cjs`. If using the archive alone, extract it into a new folder before running the converter.

```powershell
# Set this to the actual profile path. Repeat for desktop if installed.
$patch = Join-Path $env:DSH_HOME 'profiles/web/cordis.patch.yml'
node ./dist/migrate.cjs check $patch
# After reviewing the reported mode
node ./dist/migrate.cjs apply $patch
```

Use an explicit absolute path if DSH_HOME is unset. The tool updates only a single explicit peak-guard entry in a regular patch list. It maps false to observe and true to enforce, records the original mode beside the patch in `.peak-guard-v1.json`, checks for concurrent edits and preserves unrelated text. Mixed, invalid or duplicate settings stop conversion. If the profile has custom base configuration, check those overrides separately. Do not edit while the host is running.

## Rollback

Stop the host again. For a migrated override run `node ./dist/migrate.cjs rollback $patch`, then install the saved 0.6.0 package using the same profile command. The converter refuses rollback without a matching receipt or after a mode change. When a policy was created after migration, review the change and restore the previous plugin configuration explicitly. The v0.6 browser key remains available; v1 edits do not propagate backwards. Previously submitted requests, tool actions and charges cannot be undone. To uninstall, use `dsh plugin --profile web remove @0disoft/dsh-peak-guard` and restart.
