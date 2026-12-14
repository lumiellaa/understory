#!/bin/sh
# Packs src/ into understory.xpi (updates the existing file in place)
cd "$(dirname "$0")/src" && zip -qrX -9 -FS ../understory.xpi . -x '.*' '*/.*' && echo "Built understory.xpi"
