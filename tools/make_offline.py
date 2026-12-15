"""Emit an offline HTML with the same UI, Three.js, and locally bundled audio."""
from pathlib import Path
import base64, json, re, sys
src=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]).resolve()
read=lambda path:(src/path).read_text(encoding="utf-8")

def pair(line):
    part=line.strip().split(" as ")
    return part[0],part[-1]

def export_block(code,name,pre="",mirror=""):
    m=re.search(r"export\{([^{}]*)\};\s*$",code)
    assert m,name
    fields=[f"{public}:{local}" for local,public in map(pair,m[1].split(","))]
    return f"const {name}=(()=>{{\n{pre}\n{code[:m.start()]}\nreturn {{{mirror}{','.join(fields)}}};}})();\n"

core=export_block(read("vendor/three.core.min.js"),"ThreeCore")
v=read("vendor/three.module.min.js")
m=re.search(r'import\{([^{}]+)\}from["\']\./three\.core\.min\.js["\'];',v)
assert m
prefix="const {"+",".join(f"{orig}:{alias}" for orig,alias in map(pair,m[1].split(",")))+"}=ThreeCore;"
v=v[:m.start()]+v[m.end():]
v,n=re.subn(r'export\{[^{}]+\}from["\']\./three\.core\.min\.js["\'];','',v)
assert n==1
vendor=core+export_block(v,"ThreeModule",prefix,"...ThreeCore,")
def code(name):return re.sub(r"^import[^\n]*\n|^export ", "",read(name),flags=re.M)
def scope(file,exports,pre="",body=None):
    text=code(file) if body is None else body
    return f"const {{{exports}}}=(()=>{{\n{pre}\n{text}\nreturn {{{exports}}};}})();\n"
engine=scope("isles.mjs","makeWorld","const T=ThreeModule;")
gallery=scope("gallery.mjs","createGallery")
timer=scope("timer.mjs","createTimer")
audio=code("audio.mjs")
a=audio.index("fetchBuffer=url=>");b=audio.index(", clock=()=>",a)
audio=audio[:a]+"""fetchBuffer=key=>Promise.resolve(Uint8Array.from(atob(EmbeddedAudio[key]), byte=>byte.charCodeAt(0)).buffer)"""+audio[b:]
audio=audio.replace("fetchBuffer(new URL('./audio/'+key+'.mp3',import.meta.url))","fetchBuffer(key)")
assert "import.meta" not in audio
tracks={p.stem:base64.b64encode(p.read_bytes()).decode() for p in (src/"audio").glob("*.mp3")}
assert len(tracks)==8
sound=scope("audio.mjs","createSoundscape,soundscapes","const EmbeddedAudio="+json.dumps(tracks,separators=(",",":"))+";",audio)
program='(()=>{ "use strict";\n'+vendor+timer+engine+gallery+sound+code("main.mjs")+'\n})();'
assert '</script' not in program.lower()
html=read("index.html").replace('<link rel="stylesheet" href="./style.css">','<style>\n'+read("style.css")+'\n</style>')
html=html.replace('<script type="module" src="./main.mjs"></script>','<script>\n'+program+'\n</script>')
credits=read("vendor/THREE-LICENSE.txt")+"\nWinter field recording: TSP-Talk, Freesound 845502 (CC0 1.0)."
html=html.replace('</html>','<!-- Third-party notice:\n'+credits.replace("--","—")+'\n-->\n</html>')
out.write_text(html,encoding="utf-8")
