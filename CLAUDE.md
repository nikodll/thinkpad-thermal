# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A GNOME Shell extension that monitors ThinkPad thermal sensors and fan speed. Published at UUID `thinkpadthermal@moonlight.drive.vk.gmail.com`, targeting GNOME Shell 46–51.

## Commands

```bash
# Development: compile TypeScript and install to local GNOME extensions folder
yarn dev

# Production: clean + Rollup bundle + zip archive in dist/
yarn build:package

# Recompile GSettings schema (required after changes to gschema.xml)
yarn schema:compile

# Lint / format (Biome, no dedicated yarn script)
npx biome check src/
npx biome format --write src/

# Debug: dump hardware readings to hw.log / err.log
./run-log.sh

# Test in a nested GNOME Shell session (Wayland; picks --devkit or --nested, whichever the shell has; --devkit needs mutter-devkit)
./run-nested-shell.sh
```

`yarn dev` compiles TypeScript via `tsc` and copies `resources/` into `dist/`, then syncs `dist/` to `~/.local/share/gnome-shell/extensions/thinkpadthermal@moonlight.drive.vk.gmail.com`. It does **not** bundle; Rollup bundling is only used for the release package (`yarn build:package`).

## Architecture

### Data layer (`ThermalData.ts`)
Owns a `GLib.timeout_add_seconds` interval that periodically calls `.update()` on three data utilities:

- **`IbmAcpi.ts`** — reads `/proc/acpi/ibm/thermal` + `/proc/acpi/ibm/fan`; exposes GObject properties (`cpu`, `gpu`, `speed`, `status`, `level`); handles fan level control via `pkexec`
- **`Sensors.ts`** — spawns `sensors -A -j`; uses `LscpuUtil` and `LsblkUtil` to resolve sensor keys to human-readable names. What a row may show is decided here and nowhere else: a reading is a feature's `*_input` (`parse`; a sensor without one is left out), and the Thermal group takes only chips whose inputs are all `temp*_input` (`findTemperatureChips`)
- **`Dmi.ts`** — reads `/sys/devices/virtual/dmi/id/` for device metadata (BIOS version, product name, etc.)

All three extend **`ConsoleUtil`** (`src/Console.ts`), which extends `GObject.Object` and wraps `Gio.Subprocess` for async process execution.

### UI layer
- **`ThermalButton.ts`** — panel indicator; extends `PanelMenu.Button`; subscribes to `IbmAcpi` GObject `notify::` signals to update CPU/GPU/fan labels reactively
- **`ThermalPopup.ts`** — dropdown menu; extends `PopupMenu`; shows sections for DMI info, lm-sensors readings, ACPI readings, and fan control; adds a `QuickDropdown` to the quick settings panel when fan control is available
- **`ThermalUI.ts`** — all reusable UI widgets: `ButtonSection`, `Item`, `Group`, `Groups`, `PopupSection`, `QuickDropdown`

### Preferences (`prefs.ts`)
Separate Rollup entry point (produces `prefs.js`). Uses `Gtk.Builder` with `resources/prefs.xml` to bind GSettings keys (`check-interval`, `temperature-unit`, `show-indicator-unit`, `position-*`) to UI widgets.

### Change detection
`src/vendor/microdiff.ts` (vendored) performs deep diff on sensor data objects. `PopupSection.sync()` uses microdiff output to update only changed UI elements, avoiding full re-renders.

### GObject pattern
Every data utility registers itself with `GObject.registerClass` in a `static {}` block. Properties and signals declared there enable GNOME's `connect('notify::prop', ...)` reactive binding pattern used throughout the UI layer.

## Key constraints

- GNOME Shell extensions run inside the shell process — no Node.js APIs, no CommonJS. All imports use `gi://` (GObject introspection) or `resource://` (shell built-ins).
- `gi://` and `resource://` imports are declared as Rollup `external` in `rollup.config.js` so they are not bundled.
- Fan level writes require `pkexec` (polkit privilege escalation) since `/proc/acpi/ibm/fan` is root-owned.
- TypeScript is configured in strict mode; `noImplicitAny` is intentionally disabled to accommodate GJS type gaps.
