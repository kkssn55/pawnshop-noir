#!/bin/sh
# clang + wasm-ld, no system or Emscripten runtime.
set -eu
cd "$(dirname "$0")"
clang --target=wasm32 -flto -O3 -ffast-math -msimd128 -nostdlib -fno-builtin \
  -Wl,--no-entry -Wl,--export=__heap_base -Wl,--strip-all -Wl,--export=pack -Wl,--export=next \
  -Wl,--initial-memory=131072 -Wl,-z,stack-size=32768 blocks.c -o ../../../src/live/blocks.bin
