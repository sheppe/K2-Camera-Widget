# AUR package — submission and maintenance instructions

The AUR package is `plasma6-applets-k2-camera-widget`. Ready files live in this
repository under `packaging/aur/` (`PKGBUILD`, `.SRCINFO`); the PKGBUILD was
build-tested against the `v0.1.0` release tarball (produces
`plasma6-applets-k2-camera-widget-0.1.0-1-any.pkg.tar.zst`, installs the
Plasmoid to `/usr/share/plasma/plasmoids/com.github.k2camerawidget/` plus the
LICENSE under `/usr/share/licenses/plasma6-applets-k2-camera-widget/`).

## One-time prerequisites

1. Create an AUR account: <https://aur.archlinux.org/register>.
2. Add your SSH public key: AUR → **My Account → SSH Public Key** (paste
   `~/.ssh/id_ed25519.pub` or `~/.ssh/id_ecdsa.pub`).
3. Make sure `base-devel` and `git` are installed:
   `sudo pacman -S --needed base-devel git`.
4. Test SSH access: `ssh aur@aur.archlinux.org help` — should print the AUR
   command list, not "Permission denied".

## Submit the package (first push creates it)

```bash
# 1. Clone the (empty) AUR repository. A warning that it is empty is normal.
git clone ssh://aur@aur.archlinux.org/plasma6-applets-k2-camera-widget.git
cd plasma6-applets-k2-camera-widget

# 2. Copy the ready files
cp ~/projects/K2-Camera-Widget/packaging/aur/PKGBUILD .
cp ~/projects/K2-Camera-Widget/packaging/aur/.SRCINFO .

# 3. Verify locally (optional but recommended)
updpkgsums            # refreshes sha256sums if the tag was re-cut
makepkg --printsrcinfo > .SRCINFO   # must match the copied .SRCINFO
makepkg -si           # builds and installs the package
namcap PKGBUILD

# 4. Commit and push — this publishes the AUR package
git add PKGBUILD .SRCINFO
git commit -m "initial commit: 0.1.0"
git push
```

The package page appears at
<https://aur.archlinux.org/packages/plasma6-applets-k2-camera-widget>
(no review gate; builds list is empty until `makepkg` users report).

If `git clone` reports the repository does not exist, initialize it manually:

```bash
mkdir plasma6-applets-k2-camera-widget && cd plasma6-applets-k2-camera-widget
git init -b master
git remote add origin ssh://aur@aur.archlinux.org/plasma6-applets-k2-camera-widget.git
# copy PKGBUILD + .SRCINFO, then add/commit/push as above
```

## Users install with

```bash
yay -S plasma6-applets-k2-camera-widget     # or: paru -S plasma6-applets-k2-camera-widget
```

After install, add **K2 Camera Widget** from **Add Widgets**.

## Publishing a new version (every release)

1. Bump `pkgver` in `PKGBUILD`, reset `pkgrel=1`.
2. Refresh checksum: `updpkgsums` (or download the new tag tarball and
   `sha256sum` it into `sha256sums`).
3. Rebuild and regenerate metadata:
   ```bash
   makepkg --printsrcinfo > .SRCINFO
   makepkg -si
   ```
4. Commit and push both files:
   ```bash
   git add PKGBUILD .SRCINFO
   git commit -m "update to 0.2.0"
   git push
   ```

Rules of thumb:

- Only `PKGBUILD` and `.SRCINFO` belong in the AUR repo — never binaries/build
  artifacts.
- Any PKGBUILD edit (depends, install paths) requires regenerating `.SRCINFO`;
  AUR rejects mismatched metadata.
- Bump `pkgrel` when you change dependencies/packaging without a new upstream
  version.
- Commit messages should be descriptive (`update to 0.2.0`, `add missing dep`).

## Files

| File | Purpose |
|---|---|
| `packaging/aur/PKGBUILD` | Arch build recipe (v0.1.0, tested; source tarball + sha256) |
| `packaging/aur/.SRCINFO` | AUR metadata generated from the PKGBUILD |
| `packaging/aur/.gitignore` | keeps makepkg build dirs out of git |

Package facts:

- `pkgname=plasma6-applets-k2-camera-widget`, `pkgver=0.1.0`, `pkgrel=1`
- `depends=('libplasma' 'kirigami' 'kcmutils' 'qt6-declarative' 'qt6-webengine')`
- `makedepends=('python3')` (runs `scripts/sync-viewer.sh` in `build()`)
- `arch=('any')`, `license=('GPL-2.0-or-later')`
- source: `https://github.com/sheppe/K2-Camera-Widget/archive/refs/tags/v0.1.0.tar.gz`
  (`sha256 b73683cb6694529846a784130ac6bf412809607c19d2212b5f01098c4185a5f8`)
- system install path: `/usr/share/plasma/plasmoids/com.github.k2camerawidget/`
  (`metadata.json`, `contents/` with generated `viewer.html`) and
  `/usr/share/licenses/plasma6-applets-k2-camera-widget/LICENSE`
