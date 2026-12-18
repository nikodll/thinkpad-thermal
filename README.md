![ThinkPad Thermal GNOME Shell Extension](images/screen.png)
![Panel indicator, Dropdown menu, Quick settings fan control](images/screens.png)

# ThinkPad Thermal GNOME Shell Extension
<b>Extension that displays thermal and fan status on ThinkPads</b>

## About this fork

This is a fork of [fmujakitz/thinkpad-thermal](https://github.com/fmujakitz/thinkpad-thermal), the extension written and designed by Faris Mujakic. Every feature here is the original author's work.

GNOME Shell does not load an extension that does not declare the running Shell version. Distributions such as Fedora ship a new GNOME every six months, and on each upgrade the extension is marked **OUT OF DATE** and disappears from the panel until its metadata is updated. This fork exists to close that gap: it follows new GNOME Shell releases and makes the extension work on them as soon as they reach a distribution. Changes are kept minimal, so they can be offered back upstream.

### Donations

**Every donation link in this repository goes to the original author, Faris Mujakic, not to the maintainer of this fork.** That covers:

- the [Ko-fi page](https://ko-fi.com/fmujakitz) linked here,
- the **Sponsor** button GitHub shows for this repository (set in `.github/FUNDING.yml`),
- the **Donate** button the GNOME Extensions app shows for this extension (set in `donations` in `resources/metadata.json`).

If you find the extension useful, that is the place to support it.

### Compatibility

| GNOME Shell | Status |
|---|---|
| 46 – 50 | Supported upstream |
| 51 | Added in this fork; tested on Fedora 45 (GNOME Shell 51.2) |

### How a new GNOME version is checked

1. Read the extension porting guide for the new release on [gjs.guide](https://gjs.guide/extensions/upgrading/), and check the source for every API it removes or changes.
2. The guide does not cover private Shell APIs, so check every Shell API the extension calls (including the private `Main.panel._addToPanelBox`) against the code of the new Shell itself. That code is compiled into the installed library and can be read with `gresource extract /usr/lib64/gnome-shell/libshell-<version>.so /org/gnome/shell/ui/panel.js`.
3. Add the version to `shell-version` in `resources/metadata.json`.
4. Load the build in an isolated headless Shell (`dbus-run-session` with `gnome-shell --headless --wayland --virtual-monitor 1600x900`, in-memory GSettings and temporary XDG directories), enable it with `gnome-extensions enable`, and confirm with `gnome-extensions info` that it reports `ACTIVE` with no JavaScript errors in the Shell log. A control run with the old metadata must report `OUT OF DATE`, which proves the test can tell the difference. This needs no logout and does not touch the running desktop.
5. Run the data layer (`Sensors`, `IbmAcpi`, `Dmi`) under `gjs` against real hardware, and compare what the popup would show with `sensors`, `/proc/acpi/ibm/*` and `lsblk`.

### Changes in this fork

- **GNOME 51:** declared in `shell-version`. No code changes were needed: the Shell APIs the extension uses are unchanged in 51.
- **`run-nested-shell.sh`:** newer GNOME Shell releases replaced `--nested` with `--devkit`, so the script now uses whichever flag the installed Shell has.
- **Unreadable sensors:** lm-sensors leaves out a reading it cannot take, for example the Wi-Fi temperature while the radio is off. The popup showed such a sensor as `[object Object] °C`, or as `NaN °C` for a disk, and a sensor left with only one of its limits could show that limit as its temperature. A sensor without a reading is now left out, a CPU core included, and it reappears once it can be read again.
- ***Thermal* group:** it now lists only chips whose readings are temperatures. Fan and voltage chips used to appear there in °C. One of them is `acpi_fan`: on the test machine it stayed at 0 while the fans ran at about 3,700 RPM, so it is not shown at all. *Cooling* keeps showing the ThinkPad's own fan readings.

### Known issues

- The *Thermal* group assumes one reading per chip. A chip with several temperatures still shows `[object Object] °C`, and a chip that mixes a temperature with another kind of reading is left out.

### Installing from this fork

The extension keeps the original UUID, so it replaces a copy installed from extensions.gnome.org and keeps its settings.

```bash
git clone https://github.com/nikodll/thinkpad-thermal.git
cd thinkpad-thermal
yarn install
yarn dev   # builds and installs to ~/.local/share/gnome-shell/extensions/
```

On Wayland, log out and back in, then run `gnome-extensions enable thinkpadthermal@moonlight.drive.vk.gmail.com`.

## Requirements
- [thinkpad-acpi](https://www.kernel.org/doc/Documentation/laptops/thinkpad-acpi.txt), check contents of `/proc/acpi/ibm/thermal` and `/proc/acpi/ibm/fan`
- [lm-sensors](https://github.com/lm-sensors/lm-sensors), make sure to run `sensors-detect`
- `lscpu`
- `lsblk`


## Install

### GNOME Extensions Website

This extension is available on [GNOME Extensions Website](https://extensions.gnome.org/extension/986/thinkpad-thermal/).

[![ThinkPad Thermal on extensions.gnome.org](images/ego.svg)](https://extensions.gnome.org/extension/986/thinkpad-thermal/)


### Manually

You can clone this repo and build the extension manually with `yarn build:package`, and extract the generated archive from `dist` to your extensions path, ie. `~/.local/share/gnome-shell/extensions/`.


## Troubleshooting

- Make sure you have the required dependencies installed and configured
- Run `./run-log.sh` and check the generated logs `hw.log, err.log`
- Clone the repo, install dependencies, `yarn dev` and `./run-nested-shell.sh` (on shells that use `--devkit` instead of `--nested`, install the `mutter-devkit` package)


## Todo
  - [x] thinkpad-acpi
  - [x] lm-sensors
  - [x] lscpu
  - [x] lsblk
  - [x] Fan speed control
  - [x] Settings dialog
  - [ ] Multilang
