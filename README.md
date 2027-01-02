<p align="center">
  <img src="docs/assets/icon.png" width="112" alt="Alpha Premier Branding Studio icon" />
</p>

<h1 align="center">Alpha Premier Branding Studio</h1>

<p align="center">
  <strong>The desktop app that puts the Alpha Premier frame on property photos and videos.</strong><br />
  Crop, align and brand a whole batch, all on your own computer.
</p>

<p align="center">
  <a href="https://github.com/Deign86/Alpha_Branding/releases/latest"><img src="https://img.shields.io/github/v/release/Deign86/Alpha_Branding?style=flat-square&color=C6A254&labelColor=151613&label=version" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%C2%B7%20macOS-C6A254?style=flat-square&labelColor=151613" alt="platform Windows · macOS" />
  <img src="https://img.shields.io/badge/.NET-8%20WPF-C6A254?style=flat-square&labelColor=151613" alt=".NET 8 WPF" />
  <img src="https://img.shields.io/badge/Swift-SwiftUI-C6A254?style=flat-square&labelColor=151613" alt="Swift SwiftUI" />
  <img src="https://img.shields.io/badge/processing-100%%20local-C6A254?style=flat-square&labelColor=151613" alt="100% local processing" />
  <img src="https://img.shields.io/badge/license-MIT-C6A254?style=flat-square&labelColor=151613" alt="license MIT" />
</p>

<p align="center">
  <a href="#overview">Overview</a> ·
  <a href="#download">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#self-updating">Updates</a> ·
  <a href="#tech-stack">Tech stack</a> ·
  <a href="#development">Development</a> ·
  <a href="#the-apg-systems">APG systems</a>
</p>

<p align="center">
  <img src="docs/assets/app-screenshot-main.png" width="800" alt="Branding Studio main window with sample property photos" />
</p>

<p align="center">
  <em>The main window with a batch ready to brand. Every screenshot uses drawn sample photos.</em>
</p>

---

## Overview

Alpha Premier Realty Branding Studio is a **high-performance native desktop application for Windows and macOS** designed specifically for real estate media teams, brokers, and photographers. Originally conceived as a lightweight browser tool, it has been fully refactored and engineered into a robust C# / .NET 8 WPF application, with a native SwiftUI Mac app producing identical output. Neither uses a browser shell, Electron, or webview. A separate [web version](web/README.md) does the same work in a browser, for phones and computers without the app.

The application applies the official Alpha Premier Realty luxury gold branding frame to listing photos with sub-millisecond precision, preserving aspect ratios and eliminating distortions while giving operators an interactive, non-destructive cropping and alignment canvas.

- **100% Local & Private** — All image processing, cropping, watermarking, and ZIP archiving take place entirely on-device; no cloud servers, API keys, credentials, or telemetry.
- **Native on Both Platforms** — Windows: C#, .NET 8, and XAML utilizing DirectWrite and hardware acceleration. Mac: Swift and SwiftUI on Apple's own imaging and video frameworks, universal for Apple silicon and Intel. No WebViews or Electron bloat.
- **Interactive Crop & Alignment Studio** — Non-destructive panning, smooth mouse-wheel zooming (10%–400%), 90° clockwise rotation, and instant Fit/Fill presets with a live branding overlay preview.
- **Smart Photo Layout Engine** — Choose between **Combine Pairs** (stitching two vertical shots into a balanced 6:5 frame) and **Separate All** (processing each photo independently).
- **Multi-Format Ingestion** — Supports JPG, JPEG, PNG, BMP, WEBP, and **JFIF** image files.
- **High-DPI Adaptive UI** — Pixel-perfect responsiveness across 100%, 125%, 150%, 175%, and 200% display scaling factors, guaranteeing no clipped buttons on compact laptops or high-resolution displays.
- **Batch Export & Packaging** — Generates sanitized sequential filenames (`AlphaPremier_Photo_01.jpg`) and exports entire batches to a compressed ZIP archive with one click.
- **Authenticode Auto-Updates (Windows)** — Checks for new GitHub releases silently in the background, verifies digital signatures to prevent tampering, and displays a rich markdown changelog.
- **Enterprise & RMM Deployment (Windows)** — Includes a dedicated unattended PowerShell script (`Install.ps1`) engineered for Action1 RMM, Microsoft Intune, and CI/CD runners.

## Download

| Package | Platform | Format | Description |
| :--- | :--- | :--- | :--- |
| **Windows Installer** | Windows 10 / 11 (x64) | `Alpha.Branding.Setup.exe` | Self-contained single-file bootstrapper. Installs per-user without admin rights. |
| **Portable Archive** | Windows 10 / 11 (x64) | `Alpha.Branding-v*-win-x64.zip` | Standalone portable executable. Extract and run directly without installation. |
| **Mac Installer** | macOS 13 Ventura or later (Apple silicon & Intel) | `Alpha.Branding-v*-macos.pkg` | Native SwiftUI app. Installs **Alpha Branding Studio** into Applications. |
| **Mac App Archive** | macOS 13 Ventura or later (Apple silicon & Intel) | `Alpha.Branding-v*-macos.zip` | Same app without an installer. Unzip and drag it into Applications. |
| **Silent RMM Script** | Windows PowerShell | `Install.ps1` | Headless unattended deployment for Action1 RMM, Intune, or automated scripts. |

> **[Download the latest release binaries →](https://github.com/Deign86/Alpha_Branding/releases/latest)**

### Installer characteristics

- Requires **no separate .NET Desktop Runtime** installation (fully self-contained).
- Installs into `%LOCALAPPDATA%\Alpha Premier Realty\Branding Studio`.
- Requires **no administrator elevation**, MSIX certificates, or UAC prompts.
- Registers a Start Menu shortcut and Windows Apps & Features uninstall entry.
- Clean uninstallation via Apps & Features or by invoking:

```powershell
Alpha.Branding.Setup.exe --uninstall
```

### Mac app

- Same workflow and output as Windows: 1200×1000 JPEGs, portrait pairing, crop editor with pixelate, templates, ZIP export.
- Videos: MP4, MOV and M4V (WMV, AVI, MKV and WEBM are Windows-only).
- The installer and app are not signed with an Apple Developer ID yet, so macOS blocks the first open of a downloaded copy. Open **System Settings → Privacy & Security** and click **Open Anyway** (on macOS 13–14, **right-click → Open** also works).
- Custom templates are stored in `~/Library/Application Support/Alpha Premier Realty/Branding Studio/Templates`.
- Updates itself: it checks for a new release at launch and every 8 hours, or on demand from **Alpha Branding Studio › Check for Updates…**. Versions before 2.8.0 have no updater, so install 2.8.0 once from the releases page.

## Features

### Interactive crop and alignment studio

<p align="center">
  <img src="docs/assets/app-screenshot-crop-editor.png" width="800" alt="Crop and alignment editor" />
</p>

Fine-tune every photo before watermarking with the built-in Crop Editor:

| Tool | Shortcut / Action | Functionality |
| :--- | :--- | :--- |
| **Pan / Position** | Click & Drag | Freely adjust photo position behind the branding frame mask |
| **Zoom Slider** | Scroll Wheel / Slider | Zoom seamlessly between 10% and 400% with real-time percentage badge |
| **Fit to Frame** | One-Click Button | Scales image down so entire frame is contained with zero cropping |
| **Fill Frame** | One-Click Button | Scales image up to completely fill the 1200×1000 branding canvas |
| **Rotate 90°** | One-Click Button | Clockwise 90-degree orientation correction |
| **Pixelate** | Click & Drag | Hide phone numbers on tarps and signs, house numbers, plates or faces; a bigger brush makes bigger squares |
| **Reset Crop** | One-Click Button | Restores default geometry and alignment instantly |

### Branded results

<p align="center">
  <img src="docs/assets/app-screenshot-results.png" width="800" alt="Gallery of branded photos, ready to save or export" />
</p>

Each branded photo can be previewed, saved or cropped again, and the whole batch exports as one ZIP.

### Smart layout modes

| Layout Mode | Description | Ideal For |
| :--- | :--- | :--- |
| **Combine Pairs** | Automatically stages portrait photographs in side-by-side pairs within a single 6:5 branding frame | Dual room perspectives, detail vignettes, portrait pairs |
| **Separate All** | Treats each photograph as an independent watermarked item | Standard landscape listings, wide exterior shots |

### High-DPI layout

The application layout dynamically adapts across standard and high-density monitors:

| Scaling Factor | Equivalent Usable Canvas | Layout Behavior |
| :--- | :--- | :--- |
| **100% DPI (96 DPI)** | 1920×1080 / 1220×840 | Baseline luxury desktop presentation with spacious cards |
| **125% DPI (120 DPI)** | 1536×864 | Responsive compression of padding and badges |
| **150% DPI (144 DPI)** | 1280×720 (672px usable) | Compact header, auto-wrapping button rows, scrollable staging |
| **175% / 200% DPI** | 960×540 / 480px height | Minimum floor enforcement (`840×480`) ensuring zero obscured buttons |

<p align="center">
  <img src="docs/assets/app-screenshot-highdpi.png" width="800" alt="The main window at 150% scaling" />
</p>

## Silent RMM deployment

For automated enterprise rollout via **Action1 RMM**, **Microsoft Intune**, or headless CI/CD runners:

```powershell
# 1. Standard silent local installation (Current User):
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1

# 2. Remote Action1 RMM deployment with direct GitHub download:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 `
  -DownloadUrl "https://github.com/Deign86/Alpha_Branding/releases/latest/download/Alpha.Branding.Setup.exe" `
  -AllUsers `
  -CreateDesktopShortcut

# 3. Silent uninstallation:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install.ps1 -Uninstall
```

### Parameter reference

- `-DownloadUrl <string>`: Automatically fetches the installer binary if not present locally.
- `-AllUsers`: Configures system-wide start shortcuts for all users on the workstation.
- `-CreateDesktopShortcut`: Places an Alpha Premier branding shortcut directly on the desktop.
- `-Uninstall`: Silently removes binaries, shortcuts, and registry entries.

## Self-updating

Alpha Premier Realty Branding Studio features a native auto-updater connecting to the GitHub Releases API, on Windows and Mac:

<p align="center">
  <img src="docs/assets/app-screenshot-update-dialog.png" width="600" alt="The update dialog" />
</p>

- **Update Triggers:**
  - Non-blocking automatic check 3 seconds after launch.
  - Background periodic check every 8 hours while running.
  - On-demand check via the **"CHECK FOR UPDATES"** header button (Windows) or **Alpha Branding Studio › Check for Updates…** (Mac).
- **Mac Installs:**
  - **Update Now** downloads the release's `.pkg`, checks it against the release's `SHA256SUMS.txt`, opens it in Installer and quits the app.
- **Authenticode Signature Verification:**
  - All downloaded update packages are cryptographically validated against official publisher certificates (`Alpha Premier`) prior to execution.
- **User Preferences:**
  - **UPDATE NOW**: Downloads in-place with real-time byte progress, validates signature, and launches bootstrapper.
  - **REMIND ME LATER**: Snoozes notification for 8 hours.
  - **SKIP THIS VERSION**: Ignores specific release tag until a newer version is published.
- **Enterprise Policy Lockdown (Windows):**
  - Disable update checks globally via machine environment variable:
    ```powershell
    [Environment]::SetEnvironmentVariable("ALPHA_BRANDING_DISABLE_AUTO_UPDATE", "1", "Machine")
    ```

## Tech stack

### Windows

- **Language:** C# 12
- **Framework:** .NET 8 (`net8.0-windows10.0.19041.0`)
- **UI Architecture:** Windows Presentation Foundation (WPF), XAML, MVVM
- **Imaging Core:** `Magick.NET-Q8-x64` (v14.17.1) for image decoding (including HEIC), compositing, and JPEG encoding
- **Packaging:** `System.IO.Compression` for native multi-threaded ZIP export
- **Test Suite:** xUnit covering layout calculations, filename sanitization, image compositing, and DPI scaling

### macOS

- **Language:** Swift 5 language mode (builds with Swift 6 toolchains), macOS 13+ deployment target
- **UI Architecture:** SwiftUI with an AppKit app delegate for Finder/Dock file opening and quit confirmation
- **Imaging Core:** ImageIO and CoreGraphics for decoding (including HEIC and EXIF orientation), compositing, and JPEG encoding
- **Video:** AVFoundation with a Core Image compositor, keeping source audio
- **Packaging:** `ditto` ZIP export; `pkgbuild` installer
- **Test Suite:** `macos/test.sh` engine checks on generated photos and videos (planner, layout, overlay, pan, rotation, pixelate marks, video framing)

## Development

### Prerequisites (Windows app)

- Windows 10 (1809+) or Windows 11
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)

### Restore, build, test and format

```powershell
# Restore dependencies
dotnet restore Alpha_Branding.sln -r win-x64

# Compile Release build
dotnet build Alpha_Branding.sln --configuration Release --no-restore

# Execute xUnit test suite
dotnet test Alpha_Branding.sln --configuration Release --no-build

# Verify code formatting
dotnet format Alpha_Branding.sln --verify-no-changes --no-restore
```

### Run locally

```powershell
dotnet run --project src/Alpha.Branding/Alpha.Branding.csproj
```

### Build the installer

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\installer\Build-Installer.ps1 `
  -Version 2.2.0.0
```

Output binary: `artifacts/Alpha.Branding.Setup.exe`

### Mac app build

Needs only the Xcode Command Line Tools (`xcode-select --install`).

```bash
# Branding engine checks on generated photos and videos
macos/test.sh

# Universal app, release zip and .pkg installer (version defaults to the .csproj <Version>)
macos/build.sh
```

Output: `macos/build/Alpha Branding Studio.app`, `macos/build/Alpha.Branding-v<version>-macos.zip` and `macos/build/Alpha.Branding-v<version>-macos.pkg`. Each release publishes the Mac zip and installer alongside the Windows installer.

### Releases

Merging a pull request into `main` publishes a release with the Windows installer and portable zip and the Mac zip and `.pkg` (`.github/workflows/release.yml`). Its version is the last `v*` tag bumped by the merged pull request titles: `feat:` raises the minor version, `!` or `BREAKING CHANGE:` the major version, anything else the patch. To pick a version, raise `<Version>` in `src/Alpha.Branding/Alpha.Branding.csproj` in the pull request; a higher value there wins. Pushing a `v*` tag, or running the workflow by hand with a version, publishes exactly that version.

## Automated disk cleanup

Keep repository footprint minimal by automatically pruning build artifacts (`bin/`, `obj/`, `artifacts/`, `TestResults/`):

```powershell
# Standard threshold cleanup (triggers if artifacts exceed 500 MB):
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Auto-Clean.ps1

# Custom threshold (e.g. 250 MB):
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Auto-Clean.ps1 -ThresholdMB 250

# Dry-run inspection:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Auto-Clean.ps1 -DryRun

# Force immediate purge:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Auto-Clean.ps1 -Force

# Install automatic post-commit Git hook:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Auto-Clean.ps1 -InstallGitHook -ThresholdMB 300
```

## Repository layout

```text
Alpha_Branding.sln
├── src/
│   └── Alpha.Branding/              # Native WPF desktop application
│       ├── Assets/                  # Official logo, branding overlays, icons
│       ├── Models/                  # Processed image, crop settings, release models
│       ├── Services/                # Image processing, template management, update services
│       └── ViewModels/              # MVVM workflow, layout coordination, UI commands
├── macos/                           # Native SwiftUI Mac app (shares src/Alpha.Branding/Assets)
│   ├── Sources/                     # Views, studio model, image & video branding engines
│   ├── Tests/                       # Engine checks run by test.sh
│   └── build.sh                     # Universal .app + release zip
├── installer/
│   ├── Bootstrapper/                # Lightweight native C# bootstrapper
│   └── Build-Installer.ps1          # Single-file packaging script
├── tests/
│   └── Alpha.Branding.Tests/        # xUnit tests & scaling audit screenshot generator
├── docs/
│   └── assets/                      # Application screenshots & visual documentation
├── scaling_audit_issues/            # High-DPI verification snapshots & Nuphus scripts
├── Install.ps1                      # Unattended RMM deployment script
└── Auto-Clean.ps1                   # Automated build artifact cleanup utility
```

## License

This project is licensed under the MIT License.

## The APG systems

| System | What it is for |
| --- | --- |
| [Keystone](https://github.com/Deign86/apg-keystone) | The admin app: vouchers, funds, billing, directory and payroll |
| [Alpha Premier Attendance](https://github.com/Deign86/alpha-premier-attendance) | The front desk RFID kiosk, live attendance and intern payroll |
| **Alpha Premier Branding Studio** | Puts the Alpha Premier frame on property photos and videos |
| [APG Onboard, Certify and Daily Progress](https://github.com/Deign86/apg-onboarding-system) | Intern records, certificates and the daily work log |
| [Alpha Premier ID Maker](https://github.com/Deign86/apg-id-creator) | Makes and prints the employee and intern ID cards |
| [Alpha Premier Group website](https://github.com/Deign86/apg-website) | The public website, listings, careers and its admin portal |

---

<p align="center">
  <strong>Alpha Premier Group of Companies</strong><br />
  <a href="https://github.com/Deign86/Alpha_Branding">Deign86/Alpha_Branding</a>
</p>
