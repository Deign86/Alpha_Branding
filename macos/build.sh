#!/bin/bash
# Builds "Alpha Branding Studio.app" (universal: Apple silicon + Intel), a release zip and a .pkg installer
# into macos/build.
# Needs only the Xcode Command Line Tools (xcode-select --install).
#
#   ./build.sh            version taken from src/Alpha.Branding/Alpha.Branding.csproj
#   ./build.sh 2.5.0      explicit version (the release workflow passes the tag's version)
set -euo pipefail
cd "$(dirname "$0")"

ASSETS="../src/Alpha.Branding/Assets"
VERSION="${1:-$(sed -n 's:.*<Version>\(.*\)</Version>.*:\1:p' ../src/Alpha.Branding/Alpha.Branding.csproj | head -1)}"
if [[ -z "$VERSION" ]]; then
  echo "Could not determine the version; pass it as the first argument." >&2
  exit 1
fi

APP="build/Alpha Branding Studio.app"
OBJ="build/obj"
ZIP="build/Alpha.Branding-v$VERSION-macos.zip"
PKG="build/Alpha.Branding-v$VERSION-macos.pkg"
rm -rf build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$OBJ"

for arch in arm64 x86_64; do
  echo "Compiling for ${arch}..."
  swiftc -O -swift-version 5 -parse-as-library \
    -target "$arch-apple-macos13.0" \
    Sources/*.swift -o "$OBJ/AlphaBranding-$arch"
done
lipo -create "$OBJ"/AlphaBranding-* -output "$APP/Contents/MacOS/AlphaBranding"

cp Info.plist "$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $VERSION" -c "Set :CFBundleVersion $VERSION" \
  "$APP/Contents/Info.plist"
cp "$ASSETS/alpha_branding.png" "$ASSETS/logo_phoenix.png" "$APP/Contents/Resources/"
mkdir -p "$APP/Contents/Resources/Fonts"
cp ../src/Alpha.Branding/Fonts/* "$APP/Contents/Resources/Fonts/"

ICONSET="$OBJ/AppIcon.iconset"
mkdir -p "$ICONSET"
for size in 16 32 128 256 512; do
  sips -z $size $size "$ASSETS/app.png" --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
  sips -z $((size * 2)) $((size * 2)) "$ASSETS/app.png" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"

# Ad-hoc signature. Without an Apple Developer ID, other Macs ask the user to confirm the first launch.
codesign --force --sign - "$APP"
ditto -c -k --norsrc --noextattr --keepParent "$APP" "$ZIP"

PKGROOT="$OBJ/pkgroot"
mkdir -p "$PKGROOT"
ditto "$APP" "$PKGROOT/$(basename "$APP")"
pkgbuild --analyze --root "$PKGROOT" "$OBJ/component.plist" >/dev/null
# Always install into /Applications, even when another copy of the app is registered elsewhere on the Mac.
/usr/libexec/PlistBuddy -c "Set :0:BundleIsRelocatable false" "$OBJ/component.plist"
pkgbuild --quiet --root "$PKGROOT" --component-plist "$OBJ/component.plist" --install-location /Applications \
  --identifier com.alphapremier.brandingstudio --version "$VERSION" "$PKG"
echo "Built $APP (v$VERSION), $ZIP and $PKG"
