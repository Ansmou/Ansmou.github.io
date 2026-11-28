"""Physics Lab 'next' preview build: stamps a fresh ?v= on its files, re-applies the shared kit, syntax-checks the js."""
import os, re, subprocess, sys, time
ROOT = r"C:\Users\ansar\Documents\Ansarmou git work"
KIT = os.path.dirname(os.path.abspath(__file__))
nx = os.path.join(ROOT, "physics-lab", "next")
p = os.path.join(nx, "index.html")
raw = open(p, "rb").read().decode("utf-8"); nl = "\r\n" if "\r\n" in raw else "\n"
t = raw.replace("\r\n", "\n"); v = time.strftime("%Y%m%d%H%M%S")
t = re.sub(r'((?:src|href)="(?:js|css)/[a-z0-9\-]+\.(?:js|css))\?v=[^"]*"', lambda m: m.group(1) + "?v=" + v + '"', t)
open(p, "wb").write(t.replace("\n", nl).encode("utf-8"))
subprocess.run([sys.executable, os.path.join(KIT, "apply_kit.py"), "physics-lab/next"], check=True)
bad = 0
for f in sorted(os.listdir(os.path.join(nx, "js"))):
    r = subprocess.run(["node", "--check", os.path.join(nx, "js", f)], capture_output=True, text=True)
    if r.returncode: bad += 1; print("SYNTAX", f, r.stderr[:300])
print("version", v, "| syntax", "FAILED" if bad else "ok")
sys.exit(1 if bad else 0)
