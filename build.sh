#!/bin/sh
# Packs src/ into build/understory.xpi. That copy is unsigned; the signed one in the
# repository's top folder comes from Mozilla and should only be replaced by a newer signed file.
cd "$(dirname "$0")" && mkdir -p build && cd src && zip -qrX -9 -FS ../build/understory.xpi . -x '.*' '*/.*' && echo "Built build/understory.xpi (unsigned)"
