from pathlib import Path
import os,shutil,subprocess,tempfile
root=Path(__file__).resolve().parent.parent
compiler=os.environ.get('EMXX') or shutil.which('em++') or shutil.which('em++.bat')
node=shutil.which('node')
if not compiler or not node: raise SystemExit('Activate the Emscripten SDK first; em++ and node are required.')
with tempfile.TemporaryDirectory() as d:
    target=Path(d)/'tests.cjs'
    subprocess.run([compiler,str(root/'tests/race_tests.cpp'),'-std=c++17','-O2','-sENVIRONMENT=node','-sSINGLE_FILE=1','-o',str(target)],check=True)
    subprocess.run([node,str(target)],check=True)
