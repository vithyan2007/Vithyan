#!/usr/bin/env python3
"""Compile the real C++ simulation to WebAssembly and bundle an offline HTML."""
from pathlib import Path
import base64
import json
import os
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
compiler = os.environ.get('EMXX') or shutil.which('em++') or shutil.which('em++.bat')
if not compiler:
    sys.exit('Emscripten was not found. Activate emsdk_env.sh (Mac/Linux) or emsdk_env.bat (Windows). See README.md. The included PLAY.html needs no compiler.')
exports = ['_race_start','_race_tick','_race_next','_race_retry','_race_pause','_race_menu','_race_state','_race_track']
command = [compiler, str(ROOT/'src/race.cpp'), '-std=c++17', '-O2', '--no-entry',
           '-Wall', '-Wextra', '-sMODULARIZE=1', '-sEXPORT_NAME=createNightshift',
           '-sSINGLE_FILE=1', '-sENVIRONMENT=web,node', '-sFILESYSTEM=0',
           '-sALLOW_MEMORY_GROWTH=0', '-sINITIAL_MEMORY=16777216',
           '-sEXPORTED_FUNCTIONS='+json.dumps(exports),
           '-sEXPORTED_RUNTIME_METHODS=["HEAPF32"]',
           '-o', str(ROOT/'web/engine.js')]
print('Compiling C++ -> WebAssembly with', compiler)
subprocess.run(command, check=True)
subprocess.run([sys.executable, str(ROOT/'scripts/bundle.py')], check=True)
