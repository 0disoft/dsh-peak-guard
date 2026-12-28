# Publish Peak Guard from GitHub Actions

Run [release.yml](https://github.com/0disoft/dsh-peak-guard/actions/workflows/release.yml) on `main`. An ordinary push never publishes. The existing stable Git tag must be an ancestor of the selected commit and its package and build inputs must match. Line-ending attributes, workflow, release helper, documentation under docs/ and test changes can follow the tag.

## One-time setup

In the [npm package settings](https://www.npmjs.com/package/@0disoft/dsh-peak-guard/access), add a GitHub Actions trusted publisher with the following values.

| Field | Value |
| --- | --- |
| User | `0disoft` |
| Repository | `dsh-peak-guard` |
| Workflow filename | `release.yml` |
| Environment | `npm-release` |
| Allowed actions | Enable direct `npm publish`. Separate dist-tag management is unnecessary. |

Restrict the GitHub environment to the `main` branch. Leave npm account 2FA enabled. No npm secret is required. See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

## Release

After pushing the tested commit and matching version tag, run one of these commands from this checkout. Substitute the exact stable version without the leading v.

```sh
# Validate only
gh workflow run release.yml --ref main -f version=1.13.0 -f publish=false

# Verify live OIDC without uploading or changing dist-tags
gh workflow run release.yml --ref main -f version=1.13.1 -f verify_oidc=true

# Validate again and publish
gh workflow run release.yml --ref main -f version=1.13.0 -f publish=true
```

The validation job runs npm ci and npm test, including the archive checks in test/package.test.mjs. It checks the Git diff, performs a dry run for unpublished versions and uploads the tested tarball for seven days. Only the publish job can request an OIDC token. It checks the downloaded SHA-512 and the registry before uploading and verifies the public version, latest tag and integrity afterward.

The verify_oidc option takes precedence over publish. It checks the archive and exchanges the GitHub identity for a short-lived npm token in the npm-release environment. It never logs or persists the token.

If publication is interrupted, check npm before rerunning. Identical published bytes are skipped. A mismatch or an attempted downgrade stops the release. A verification failure never causes an automatic second upload. If npm reports a permission error, check the publisher fields and account status before retrying.
