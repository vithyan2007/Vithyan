[build.py](https://github.com/user-attachments/files/35938979/build.py)
"""Build Play.html. Run 'python3 build.py' to repack; add --compile to rebuild the C++ core with Clang and wasm-ld, or with Zig."""
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parent
src = root / 'src'
assets = root / 'assets'
exports = 'reset step time_now race_rank track_ptr cars_ptr track_count finish_distance pass_serial pass_code'.split()

def compile_race():
    zig = os.environ.get('ZIG') or shutil.which('zig')
    compiler = [zig, 'c++', '-target', 'wasm32-freestanding'] if zig else [os.environ.get('CXX', 'clang++'), '--target=wasm32']
    linker = [zig, 'wasm-ld'] if zig else [os.environ.get('WASM_LD', 'wasm-ld')]
    with tempfile.TemporaryDirectory() as temp:
        obj = Path(temp) / 'race.o'
        subprocess.run([*compiler, '-std=c++17', '-Oz', '-ffreestanding', '-nostdlib', '-fno-exceptions',
                        '-fno-rtti', '-c', str(src / 'race.cpp'), '-o', str(obj)], check=True)
        subprocess.run([*linker, '--no-entry', '--allow-undefined', '--export-memory', '--strip-all',
                        *['--export=' + name for name in exports], str(obj), '-o', str(assets / 'race.wasm')], check=True)

def encode(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')

if '--compile' in sys.argv:
    compile_race()
data = {p.stem: 'data:image/webp;base64,' + encode(p) for p in sorted(assets.glob('*.webp'))}
data['wasm'] = encode(assets / 'race.wasm')
scripts = ['geometry.js', 'scene.js', 'shaders.js', 'renderer.js', 'audio.js', 'game.js']
html = (src/'shell.html').read_text().replace('/*__CSS__*/', (src/'style.css').read_text())
html = html.replace('[game.js](https://github.com/user-attachments/files/35939008/game.js)[Uploading renderer.js…]()
[race.cpp](https://github.com/user-attachments/files/35939010/race.cpp)
[geometry.js](https://github.com/user-attachments/files/35939009/geometry.js)
/*__DATA__*/', 'const assets=' + json.dumps(data, separators=(',', ':')) + ';')
html = html.replace('/*__GAME__*/', '\n'.join((src / p).read_text() for p in scripts))
(root/'Play.html').write_text(html)


[audio.js](https://github.com/user-attachments/files/35939007/audio.js)

