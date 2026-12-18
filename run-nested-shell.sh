#!/bin/sh -e

# export G_MESSAGES_DEBUG=all
export MUTTER_DEBUG_DUMMY_MODE_SPECS=1600x900
# export SHELL_DEBUG=all

# Newer GNOME Shell releases replaced --nested with --devkit (needs the mutter-devkit package)
if gnome-shell --help 2>&1 | grep -q -- '--devkit'; then
    mode=--devkit
else
    mode=--nested
fi

dbus-run-session -- \
    gnome-shell "$mode" \
                --wayland
