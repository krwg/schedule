#!/usr/bin/env bash
set -euo pipefail
src="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
out="$2"
version="$(node -p "require('./launcher/package.json').version")"
work="$(mktemp -d)"
install -m 755 "$src" "$work/schedule"

deb="$work/deb"
mkdir -p "$deb/DEBIAN" "$deb/usr/bin" "$deb/usr/share/applications"
install -m 755 "$src" "$deb/usr/bin/schedule"
cat > "$deb/DEBIAN/control" <<EOF
Package: schedule
Version: $version
Section: utils
Priority: optional
Architecture: amd64
Depends: libwebkit2gtk-4.1-0, libgtk-3-0t64 | libgtk-3-0, libsoup-3.0-0
Maintainer: krwg <https://github.com/krwg>
Description: Portable launcher for a personal GitHub Pages schedule
EOF
cat > "$deb/usr/share/applications/schedule.desktop" <<'EOF'
[Desktop Entry]
Name=schedule
Comment=Personal schedule launcher
Exec=schedule
Terminal=false
Type=Application
Categories=Utility;
EOF
dpkg-deb --root-owner-group --build "$deb" "$out/schedule_${version}_amd64.deb"

arch="$work/arch"
mkdir -p "$arch/usr/bin"
install -m 755 "$src" "$arch/usr/bin/schedule"
size="$(du -sb "$arch" | cut -f1)"
cat > "$arch/.PKGINFO" <<EOF
pkgname = schedule
pkgbase = schedule
pkgver = ${version}-1
pkgdesc = Portable launcher for a personal GitHub Pages schedule
url = https://github.com/krwg/schedule
builddate = $(date +%s)
packager = krwg
size = $size
arch = x86_64
license = MIT
depend = webkit2gtk-4.1
depend = gtk3
depend = libsoup3
EOF
tar --zstd -C "$arch" -cf "$out/schedule-${version}-1-x86_64.pkg.tar.zst" .PKGINFO usr

rpmroot="$work/rpm"
mkdir -p "$rpmroot/BUILD" "$rpmroot/RPMS" "$rpmroot/SOURCES" "$rpmroot/SPECS" "$rpmroot/SRPMS"
cat > "$rpmroot/SPECS/schedule.spec" <<EOF
Name: schedule
Version: $version
Release: 1
Summary: Portable launcher for a personal GitHub Pages schedule
License: MIT
URL: https://github.com/krwg/schedule
Requires: webkit2gtk4.1, gtk3, libsoup3
%description
Portable launcher for a personal GitHub Pages schedule.
%install
mkdir -p %{buildroot}/usr/bin
install -m 755 $src %{buildroot}/usr/bin/schedule
%files
/usr/bin/schedule
EOF
rpmbuild --define "_topdir $rpmroot" --define "_build_id_links none" -bb "$rpmroot/SPECS/schedule.spec"
find "$rpmroot/RPMS" -name '*.rpm' -exec cp {} "$out/schedule-${version}-1.x86_64.rpm" \;
