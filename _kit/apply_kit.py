"""Inject (or refresh) the shared LM-KIT into the single-file games. Safe to re-run: it replaces its own
marked blocks and never touches anything else.  Usage: python apply_kit.py [game ...]"""
import json, os, re, sys, html

ROOT = r"C:\Users\ansar\Documents\Ansarmou git work"
KIT = os.path.dirname(os.path.abspath(__file__))
read = lambda p: open(p, encoding="utf-8").read()

JS, CSS = read(os.path.join(KIT, "lm-kit.js")), read(os.path.join(KIT, "lm-kit.css"))
GAMES = {f[:-5].replace("+", "/"): json.load(open(os.path.join(KIT, "games.d", f), encoding="utf-8"))
         for f in sorted(os.listdir(os.path.join(KIT, "games.d"))) if f.endswith(".json")}
SITE = "https://ansmou.github.io"

def meta_block(name, g, text):
    """Static <meta> tags (link previews, theme colour) - only the ones the page does not already have."""
    out = []
    def has(pattern): return re.search(pattern, text, re.I) is not None
    esc = lambda s: html.escape(s, quote=True)
    if g.get("description") and not has(r'name="description"'):
        out.append('<meta name="description" content="%s">' % esc(g["description"]))
    if g.get("themeColor") and not has(r'name="theme-color"'):
        out.append('<meta name="theme-color" content="%s">' % esc(g["themeColor"]))
    title = re.search(r"<title>(.*?)</title>", text, re.S)
    title = html.unescape(title.group(1).strip()) if title else name
    if not has(r'property="og:title"'):
        out += ['<meta property="og:type" content="website">',
                '<meta property="og:site_name" content="Little Machines">',
                '<meta property="og:title" content="%s">' % esc(title),
                '<meta property="og:url" content="%s/%s/">' % (SITE, name)]
        if g.get("description"):
            out.append('<meta property="og:description" content="%s">' % esc(g["description"]))
        if g.get("ogImage"):
            out += ['<meta property="og:image" content="%s">' % esc(g["ogImage"]),
                    '<meta name="twitter:card" content="summary_large_image">']
    return "\n".join(out)

def apply(name, g):
    path = os.path.join(ROOT, name, "index.html")
    raw = open(path, "rb").read().decode("utf-8")
    crlf = "\r\n" in raw
    text = raw.replace("\r\n", "\n")
    # remove blocks from an earlier run
    text = re.sub(r"<!-- LM-KIT:START -->.*?<!-- LM-KIT:END -->\n?", "", text, flags=re.S)
    text = re.sub(r"<!-- LM-FIXES:START -->.*?<!-- LM-FIXES:END -->\n?", "", text, flags=re.S)
    cfg = {k: g[k] for k in ("mute", "home", "homeStyle", "muteStyle", "leaveNote", "saveKeys", "savePrefixes") if k in g}
    cfg_json = json.dumps(cfg, ensure_ascii=False).replace("</", "<\\/")
    block = ["<!-- LM-KIT:START -->"]
    mb = meta_block(name, g, text)
    if mb: block.append(mb)
    block += ["<script>window.LM_CONFIG=%s;</script>" % cfg_json, "<script>" + JS.strip() + "</script>",
              '<style id="lm-kit">' + CSS.strip() + "</style>", "<!-- LM-KIT:END -->"]
    m = re.search(r'<meta name="viewport"[^>]*>\n', text)
    if not m: raise SystemExit("%s: no viewport meta found" % name)
    text = text[:m.end()] + "\n".join(block) + "\n" + text[m.end():]
    fx = os.path.join(KIT, "fixes", name.replace("/", "+") + ".css")
    if os.path.exists(fx):
        fixes = "<!-- LM-FIXES:START -->\n<style id=\"lm-fixes\">\n" + read(fx).strip() + "\n</style>\n<!-- LM-FIXES:END -->\n"
        i = text.index("</head>")
        text = text[:i] + fixes + text[i:]
    if crlf: text = text.replace("\n", "\r\n")
    open(path, "wb").write(text.encode("utf-8"))
    print("kit applied:", name, "(CRLF)" if crlf else "")

if __name__ == "__main__":
    for name in (sys.argv[1:] or GAMES):
        apply(name, GAMES[name])
