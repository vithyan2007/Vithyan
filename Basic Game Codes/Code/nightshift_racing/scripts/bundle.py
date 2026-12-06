from pathlib import Path
root=Path(__file__).resolve().parent.parent
web=root/'web'
s=(web/'index.html').read_text()
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+(web/'style.css').read_text()+'</style>')
for name in ['engine.js','app.js']:
    s=s.replace('<script src="'+name+'"></script>','<script>'+(web/name).read_text().replace('</script','<\\/script')+'</script>')
(root/'PLAY.html').write_text(s)
print('Ready:',root/'PLAY.html')
