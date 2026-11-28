"""Physics Lab v2 build helper:  python plab_build.py
 1. lists js/content-*.js in order inside index.html (between the CONTENT markers)
 2. stamps every script/css link with a fresh ?v= (so phones never mix old and new files)
 3. re-applies the shared kit, syntax-checks every .js file, runs the content checker"""
import os, re, subprocess, sys, time
ROOT = r"C:\Users\ansar\Documents\Ansarmou git work"
KIT = os.path.dirname(os.path.abspath(__file__))
lab = os.path.join(ROOT, "physics-lab", "classic")
idx = os.path.join(lab, "index.html")
raw = open(idx, "rb").read().decode("utf-8")
nl = "\r\n" if "\r\n" in raw else "\n"
t = raw.replace("\r\n", "\n")
v = time.strftime("%Y%m%d%H%M")
skip = [a[7:].split(",") for a in sys.argv if a.startswith("--skip=")]
skip = skip[0] if skip else []
files = sorted(f for f in os.listdir(os.path.join(lab, "js")) if re.match(r"content-.*\.js$", f) and f not in skip)
block = "<!-- CONTENT:START (words and discoveries; loaded before the engine) -->\n" + "".join('<script src="js/%s?v=%s"></script>\n' % (f, v) for f in files) + "<!-- CONTENT:END -->"
t = re.sub(r"<!-- CONTENT:START.*?<!-- CONTENT:END -->", lambda m: block, t, flags=re.S)
t = re.sub(r'(src="js/(?:core|map|simlib|engine)\.js)\?v=[^"]*"', lambda m: m.group(1) + "?v=" + v + '"', t)
t = re.sub(r'(href="css/app\.css)\?v=[^"]*"', lambda m: m.group(1) + "?v=" + v + '"', t)
open(idx, "wb").write(t.replace("\n", nl).encode("utf-8"))
print("index.html: %d content files, version %s" % (len(files), v))
subprocess.run([sys.executable, os.path.join(KIT, "apply_kit.py"), "physics-lab/classic"], check=True)
bad = 0
for f in sorted(os.listdir(os.path.join(lab, "js"))):
    if f.endswith(".js"):
        r = subprocess.run(["node", "--check", os.path.join(lab, "js", f)], capture_output=True, text=True)
        if r.returncode: bad += 1; print("SYNTAX", f, r.stderr.strip()[:300])
print("syntax:", "FAILED" if bad else "ok")
r = subprocess.run(["node", os.path.join(KIT, "plab_check.js"), lab, "--quiet"] + (["--only=" + ",".join(files)] if skip else []), capture_output=True, text=True)
print(r.stdout.strip()[-1500:] or r.stderr.strip()[-800:])
sys.exit(1 if (bad or r.returncode) else 0)
