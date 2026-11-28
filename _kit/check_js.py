"""Syntax-check every inline <script> of a game page with node.  Usage: python check_js.py digger-dock [more games...]"""
import os, re, subprocess, sys, tempfile
ROOT = r"C:\Users\ansar\Documents\Ansarmou git work"
bad = 0
for name in sys.argv[1:]:
    t = open(os.path.join(ROOT, name, "index.html"), encoding="utf-8").read()
    scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", t, re.S)
    ok = True
    for i, js in enumerate(scripts):
        p = os.path.join(tempfile.gettempdir(), "lmchk_%s_%d.js" % (name, i)); open(p, "w", encoding="utf-8").write(js)
        r = subprocess.run(["node", "--check", p], capture_output=True, text=True)
        if r.returncode: ok = False; bad += 1; print("  script %d FAILED: %s" % (i, r.stderr.strip()[:400]))
    opens, closes = len(re.findall(r"<div\b", t)), len(re.findall(r"</div>", t))
    print("%-18s scripts=%d  js=%s  div open/close=%d/%d%s" % (name, len(scripts), "OK" if ok else "FAIL", opens, closes, "" if opens == closes else "  <-- MISMATCH"))
sys.exit(1 if bad else 0)
