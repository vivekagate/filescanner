# Code signing & release secrets

The [Release workflow](../.github/workflows/release.yml) signs each platform only
when its secrets are present. Missing secrets produce a warning and an unsigned
build, so you can add them one platform at a time.

Add secrets under **GitHub → Settings → Secrets and variables → Actions**.

## macOS (Developer ID + notarization)

Needs an Apple Developer Program membership and a **Developer ID Application**
certificate.

| Secret | Value |
| --- | --- |
| `APPLE_CERTIFICATE` | Base64 of the exported `.p12`: `base64 -i cert.p12 \| pbcopy` |
| `APPLE_CERTIFICATE_PASSWORD` | Password you set when exporting the `.p12` |
| `APPLE_SIGNING_IDENTITY` | e.g. `Developer ID Application: Vivek Agate (TEAMID1234)` — run `security find-identity -v -p codesigning` |

Notarization: pick **one** of these.

*App Store Connect API key (recommended)*

| Secret | Value |
| --- | --- |
| `APPLE_API_KEY` | Key ID (e.g. `ABCD123456`) |
| `APPLE_API_ISSUER` | Issuer ID (UUID) |
| `APPLE_API_KEY_P8` | Full contents of the `AuthKey_<KEYID>.p8` file |

*Apple ID*

| Secret | Value |
| --- | --- |
| `APPLE_ID` | Your Apple ID email |
| `APPLE_PASSWORD` | An [app-specific password](https://support.apple.com/en-us/102654) |
| `APPLE_TEAM_ID` | 10-character Team ID |

## Windows (Authenticode)

Needs an OV/EV code-signing certificate exportable as `.pfx`.

| Secret | Value |
| --- | --- |
| `WINDOWS_CERTIFICATE` | Base64 of the `.pfx`: `base64 -w0 cert.pfx` (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx"))`) |
| `WINDOWS_CERTIFICATE_PASSWORD` | The `.pfx` password |

The workflow imports the certificate and passes its thumbprint to the bundler;
`digestAlgorithm` and `timestampUrl` live in `src-tauri/tauri.conf.json`.

> Certificates issued after June 2023 usually live on a hardware token or in a
> cloud HSM and cannot be exported as `.pfx`. In that case use Azure Trusted
> Signing or your vendor's tool via `bundle.windows.signCommand` instead — see
> <https://v2.tauri.app/distribute/sign/windows/>.

## Linux (AppImage GPG signature)

| Secret | Value |
| --- | --- |
| `LINUX_GPG_PRIVATE_KEY` | `gpg --armor --export-secret-keys <KEY_ID>` |
| `LINUX_GPG_KEY_ID` | The key ID / fingerprint |
| `LINUX_GPG_PASSPHRASE` | The key's passphrase |

The signature is embedded in the `.AppImage`. `.deb`/`.rpm` packages are
normally signed by the apt/yum repository that serves them.

## Cutting a release

1. Bump `version` in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and `package.json`.
2. Commit, then `git tag v0.2.0 && git push origin v0.2.0`.
3. The workflow builds macOS (arm64 + x64), Linux (x64 + arm64) and Windows (x64)
   and uploads everything to a **draft** release. Review and publish it.
