#!/usr/bin/env python3
"""Static site generator. Run: python3 build.py
Reads /data/*.json, writes the HTML pages. Edit the JSON, then rebuild."""
import hashlib, json, re, sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).parent
D = lambda n: json.loads((ROOT / "data" / n).read_text(encoding="utf-8"))
SITE, GLOSS, PROJ, PAGES = D("site.json"), D("glossary.json"), D("projects.json"), D("pages.json")
WARN = []
# Changes whenever the CSS or JS changes, so visitors never get an old cached copy.
VER = hashlib.md5(b"".join(p.read_bytes() for p in sorted((ROOT / "assets").glob("*s/*.*s*")))).hexdigest()[:8]

ICONS = {
    "robot": '<rect x="5" y="8" width="14" height="10" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M3 12v3M21 12v3"/>',
    "leaf": '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19l8-8"/>',
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    "eye": '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    "wifi": '<path d="M2 9a15 15 0 0120 0M5 12.5a10 10 0 0114 0M8.5 16a5 5 0 017 0M12 19.5h.01"/>',
    "lock": '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    "chip": '<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    "pin": '<path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    "drop": '<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>',
    "plane": '<path d="M21 3L3 11l7 2 2 7 9-17z"/>',
    "board": '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h4M7 14h2M15 10h2M15 14h2"/>',
    "drone": '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M7 7l2 2M17 7l-2 2M7 17l2-2M17 17l-2-2"/>',
    "plug": '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4"/>',
    "talk": '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
    "tools": '<path d="M14.5 6.5a4 4 0 015-3.5l-2.5 2.5 1.5 1.5L21 4.5a4 4 0 01-5.5 5L7 18a2.1 2.1 0 01-3-3l8.5-8.5"/>',
    "code": '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
}

def icon(name, cls="ico"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS.get(name, ICONS["chip"])}</svg>'

def rich(text):
    """Escape text, then turn [[term]] / [[term|shown]] into tap-to-explain terms."""
    out = escape(text)
    def sub(m):
        key, _, shown = m.group(1).partition("|")
        shown = shown or key
        k = key.strip().lower()
        d = GLOSS.get(k) or GLOSS.get(k.rstrip("s"))
        if not d:
            WARN.append(f"glossary term missing: {key}")
            return shown
        return f'<span class="term" tabindex="0" role="button" data-def="{escape(d, quote=True)}">{shown}</span>'
    return re.sub(r"\[\[(.+?)\]\]", sub, out)

def plain(text):
    return re.sub(r"\[\[(.+?)\]\]", lambda m: m.group(1).partition("|")[2] or m.group(1), text)

def find_files(folder, stem):
    d = ROOT / "assets" / folder
    return sorted(p.name for p in d.glob(f"{stem}*") if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"))

NAME = SITE["name"]
C = SITE["contact"]
HAS_CONTACT = any(C.values())
if not HAS_CONTACT:
    WARN.append("site.json contact is empty: Contact page and nav button were NOT generated")
NAV = [("index.html", "Home"), ("about.html", "About me"), ("projects.html", "Projects"), ("services.html", "Services"), ("achievements.html", "Achievements"),
       ("certificates.html", "Certificates"), ("learning.html", "Learning")]
if HAS_CONTACT:
    NAV.append(("contact.html", "Contact"))

FAV = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230b3b2e'/%3E"
       "%3Ctext x='16' y='22' font-family='Arial' font-size='18' font-weight='700' text-anchor='middle' fill='%23fff'%3E" + NAME[0] + "%3C/text%3E%3C/svg%3E")

def page(fname, title, desc, body, depth=0, active=None, extra_head=""):
    p = "/" if fname == "404.html" else "../" * depth  # 404 can appear at any address
    nav = "".join(
        f'<a href="{p}{h}"' + (' aria-current="page"' if h == active else "") + f">{t}</a>" for h, t in NAV)
    base = SITE["base_url"].rstrip("/")
    seo = ""
    if base:
        seo = (f'<link rel="canonical" href="{base}/{fname}">'
               f'<meta property="og:url" content="{base}/{fname}">')
        if (ROOT / "assets/img/og.jpg").exists():
            seo += f'<meta property="og:image" content="{base}/assets/img/og.jpg">'
    body = re.sub(r'^<section class="(wrap[^"]*)">\s*(<h1>.*?</h1>\s*<p class="lead">.*?</p>)',
                  r'<div class="pcb phead"><div class="\1">\2</div></div><section class="\1">', body, count=1, flags=re.S)
    demo_js = f'<script src="{p}assets/js/demos.js?v={VER}" defer></script>' if 'class="demo"' in body else ""
    api = f'<meta name="api" content="{escape(SITE["backend"], quote=True)}">' if SITE["backend"] else ""
    foot = "".join(f'<a href="{p}{h}">{t}</a>' for h, t in NAV)
    full_title = f"{title} | {NAME}" if title != NAME else f"{NAME} | {SITE['tagline']}"
    return f"""<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(full_title)}</title>
<meta name="description" content="{escape(desc, quote=True)}">
<meta property="og:title" content="{escape(full_title, quote=True)}">
<meta property="og:description" content="{escape(desc, quote=True)}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#0b3b2e">
<link rel="icon" href="{FAV}">
{seo}{api}{extra_head}
<script>try{{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<link rel="preload" href="{p}assets/fonts/saira.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{p}assets/css/style.css?v={VER}">
<script src="{p}assets/js/main.js?v={VER}" defer></script>{demo_js}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap bar">
    <a class="brand" href="{p}index.html">{escape(NAME)}</a>
    <button class="burger" aria-expanded="false" aria-controls="nav" aria-label="Menu"><span></span><span></span><span></span></button>
    <nav id="nav" aria-label="Main">{nav}</nav>
    <button class="theme" aria-label="Switch light or dark mode" title="Light / dark">◐</button>
  </div>
</header>
<main id="main">
{body}
</main>
<footer class="foot pcb">
  <div class="wrap">
    <nav aria-label="Footer">{foot}</nav>
    <p>© <span id="yr">2026</span> {escape(NAME)}. {escape(SITE['tagline'])}.</p>
  </div>
</footer>
</body>
</html>"""

def write(rel, html):
    path = ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html, encoding="utf-8")

def btn(href, label, kind=""):
    return f'<a class="btn {kind}" href="{href}">{label}</a>'

# ---------------- Interactive demos (logic is in assets/js/demos.js) ----------------
DEMO_DEVLA = """<div class="demo" id="demo-devla">
  <div class="demo-bar"><span class="demo-lab">Pillar to add</span>
    <button class="chip-btn" data-col="red" aria-pressed="true"><i class="sw red"></i>Red</button>
    <button class="chip-btn" data-col="green" aria-pressed="false"><i class="sw green"></i>Green</button>
    <button class="chip-btn demo-rand">Add for me</button>
    <button class="chip-btn demo-clear">Clear</button>
    <button class="chip-btn demo-go">Pause</button></div>
  <canvas role="img" aria-label="Top view of a robot car driving laps around a walled track and steering around coloured pillars"></canvas>
  <dl class="read"><div class="wide"><dt>Robot is</dt><dd class="v-mode"></dd></div><div><dt>Lap</dt><dd class="v-lap"></dd></div>
    <div><dt>Left wall</dt><dd class="v-l"></dd></div><div><dt>Front wall</dt><dd class="v-f"></dd></div><div><dt>Right wall</dt><dd class="v-r"></dd></div></dl>
  <p class="demo-say" aria-live="polite">Tap the track to add a pillar. Tap a pillar to remove it.</p>
  <p class="tech">A simplified simulation, not the robot's real firmware. The blue lines show what its distance sensors measure.</p>
</div>"""
DEMO_KOBAI = """<div class="demo" id="demo-kobai">
  <svg viewBox="0 0 320 190" role="img" aria-label="A small plane seen from behind that tilts as you move the joysticks">
    <rect width="320" height="190" fill="#8ec5f4"/><g class="kb-sky"><rect x="0" y="125" width="320" height="160" fill="#6aa84f"/><path d="M0 126l50-18 46 18 60-26 58 26 50-16 56 16z" fill="#5b8f49"/></g>
    <g class="kb-plane"><rect x="-90" y="-4" width="180" height="7" rx="3" fill="#fff" stroke="#141414" stroke-width="1.5"/>
      <rect class="al" x="-88" y="2" width="34" height="6" fill="#0b5fff"/><rect class="ar" x="54" y="2" width="34" height="6" fill="#0b5fff"/>
      <rect x="-32" y="-15" width="64" height="5" rx="2" fill="#fff" stroke="#141414" stroke-width="1.5"/><rect x="-2.5" y="-38" width="5" height="28" fill="#0b5fff"/>
      <circle r="13" fill="#141414"/><g class="kb-prop"><rect x="-24" y="-1.5" width="48" height="3" rx="1.5" fill="#777"/></g></g></svg>
  <div class="sticks"><div><div class="stick" data-s="l" tabindex="0" role="group" aria-label="Throttle stick. Use the up and down arrow keys"><span></span></div><p>Throttle</p></div>
    <div><div class="stick" data-s="r" tabindex="0" role="group" aria-label="Steering stick. Use the arrow keys"><span></span></div><p>Steer and climb</p></div></div>
  <dl class="read"><div><dt>Throttle</dt><dd class="k-thr"></dd></div><div><dt>Aileron servo</dt><dd class="k-ail"></dd></div><div><dt>Elevator servo</dt><dd class="k-ele"></dd></div></dl>
  <p class="tech">Drag the sticks, or use your arrow keys. Pull the right stick down to climb. This is a simplified demo and the servo angles are examples.</p>
</div>"""
DEMO_CSI = """<div class="demo" id="demo-csi">
  <div class="demo-bar"><button class="chip-btn c-add">Add a person</button><button class="chip-btn c-sub">Remove one</button><button class="chip-btn c-walk">Stand still</button></div>
  <canvas role="img" aria-label="A room seen from above. Wi-Fi waves travel from a router to an ESP32 and bounce off the people inside"></canvas>
  <dl class="read"><div class="wide"><dt>SafeSpace says</dt><dd class="c-out"></dd></div><div><dt>Signal change</dt><dd class="c-d"></dd></div><div><dt>People you added</dt><dd class="c-n"></dd></div></dl>
  <p class="demo-say" aria-live="polite"></p>
  <p class="tech">Tap the floor to add a person, or drag someone around. The dashed line is the empty room. This is a simplified illustration with made-up signal values. The real project tells you whether someone is there, not how many people.</p>
</div>"""
DEMO_SIGHT = """<div class="demo" id="demo-sight">
  <div class="demo-bar"><span class="demo-lab">The driver is</span><button class="chip-btn" data-m="awake">Awake</button><button class="chip-btn" data-m="tired">Getting tired</button><button class="chip-btn" data-m="asleep">Falling asleep</button></div>
  <canvas role="img" aria-label="A driver seen by a camera on the dashboard, with dots marking the eyes, mouth and face"></canvas>
  <div class="level"><span>Sleepiness level</span><strong class="s-num"></strong><div class="meter"><i></i></div></div>
  <dl class="read"><div><dt>Eyes</dt><dd class="s-eye"></dd></div><div><dt>Yawning</dt><dd class="s-yawn"></dd></div><div><dt>ESP32</dt><dd class="s-esp"></dd></div></dl>
  <p class="demo-say" aria-live="polite"></p>
  <div class="demo-bar"><label class="opt"><input type="checkbox" class="s-dots" checked> Show face points</label><label class="opt"><input type="checkbox" class="s-snd"> Warning sound</label></div>
  <p class="tech">The mark on the bar is where the warning starts. This is a simplified simulation with a cartoon driver and example numbers, not the real AI model.</p>
</div>"""
DEMOS = {"devla-robot": ("Drive it yourself", "Add red and green pillars and watch the robot react. It passes red on the right and green on the left.", DEMO_DEVLA),
         "kobai": ("Try the controls", "These work like the two joysticks on the phone page.", DEMO_KOBAI),
         "safespace-csi": ("Put people in the room", "Add people, move them around and watch how they change the Wi-Fi signal.", DEMO_CSI),
         "safesight-ai": ("Test the driver", "Choose how sleepy the driver is and see when the car reacts.", DEMO_SIGHT)}

# ---------------- Home ----------------
def board():
    """The circuit board on the Home page: a chip wired to six projects."""
    names = {p["slug"]: p for p in PROJ["projects"]}
    spots = [(52, 52, "M178 158H128L92 122V52"), (52, 200, "M178 200H52"), (52, 348, "M178 242H128L92 278V348"),
             (408, 52, "M282 158H332L368 122V52"), (408, 200, "M282 200H408"), (408, 348, "M282 242H332L368 278V348")]
    traces = nodes = ""
    for k, (slug, (x, y, path)) in enumerate(zip(SITE["board"], spots)):
        pr = names[slug]
        path = path.replace("V52", f"V52H{x}").replace("V348", f"V348H{x}")
        traces += f'<path class="tr" d="{path}"/><path class="pulse" pathLength="100" style="animation-delay:-{k * 0.7:.1f}s" d="{path}"/>'
        nodes += (f'<a href="projects/{slug}.html"><rect class="hit" x="{x-52}" y="{y-34}" width="104" height="88" rx="8"/><circle class="pad" cx="{x}" cy="{y}" r="29"/>'
                  f'<svg x="{x-16}" y="{y-16}" width="32" height="32" viewBox="0 0 24 24" class="bi">{ICONS[pr["icon"]]}</svg>'
                  f'<text x="{x}" y="{y+48}">{escape(pr["name"])}</text></a>')
    pins = "".join(f'<rect class="pin" x="{230 + (i - 3) * 16 - 4}" y="{y}" width="8" height="12"/>' for i in range(7) for y in (130, 258))
    pins += "".join(f'<rect class="pin" x="{x}" y="{200 + (i - 3) * 14 - 3.5}" width="12" height="7"/>' for i in range(7) for x in (160, 288))
    inner = f'<circle cx="184" cy="154" r="4" class="dot"/><text class="chipname" x="230" y="208">{escape(NAME)}</text>'
    return f'<svg class="board" viewBox="-14 0 488 410" role="group" aria-label="A circuit board linking to my projects">{traces}{pins}<rect class="chip" x="170" y="140" width="120" height="120" rx="6"/>{inner}{nodes}</svg>'

def home():
    chips = "".join(f"<li>{escape(c)}</li>" for c in SITE["chips"])
    bio = "".join(f"<p>{escape(b)}</p>" for b in SITE["bio"])
    btns = btn("services.html#book", "Book an appointment", "primary") + btn("projects.html", "See my projects")
    if HAS_CONTACT:
        btns += btn("contact.html", "Contact me")
    tabs = panels = ""
    for slug, label, text in SITE["demos"]:
        tabs += f'<button role="tab" id="t-{slug}" aria-controls="p-{slug}">{escape(label)}</button>'
        panels += (f'<div role="tabpanel" id="p-{slug}" aria-labelledby="t-{slug}"><p>{escape(text)} '
                   f'<a href="projects/{slug}.html">How the real one works</a></p>{DEMOS[slug][2]}</div>')
    offers = "".join(f'<a class="offer" href="services.html?service={v["id"]}#book"><span class="tile">{icon(v["icon"])}</span><span><strong>{escape(v["name"])}</strong>{escape(v["short"])}</span></a>' for v in SITE["services"])
    featured = "".join(card(p) for p in PROJ["projects"] if p["slug"] in SITE["featured"])
    body = f"""<section class="pcb"><div class="wrap hero">
  <div class="hero-text">
    <p class="open-work">Open to work</p>
    <p class="eyebrow">Hello, I am</p>
    <h1>{escape(NAME)}</h1>
    <p class="lead">{escape(SITE['tagline'])}</p>
    {bio}
    <ul class="chips" aria-label="Highlights">{chips}</ul>
    <div class="actions">{btns}</div>
  </div>
  {board()}
</div></section>
<section class="wrap block">
  <h2>Try my projects</h2>
  <div class="tabs" role="tablist" aria-label="Project demos" hidden>{tabs}</div>
  {panels}
</section>
<section class="wrap block">
  <h2>What I can do for you</h2>
  <div class="offers">{offers}</div>
  <div class="actions">{btn("services.html", "See services and book")}</div>
</section>
<section class="wrap block">
  <h2>Start with these projects</h2>
  <div class="grid">{featured}</div>
  <div class="actions">{btn("projects.html", f"See all {len(PROJ['projects'])} projects")}</div>
</section>
<section class="band"><div class="wrap narrow">
  <h2>My aim</h2>
  <p class="big">{escape(SITE['aim'])}</p>
  <div class="actions">{btn("about.html", "Read my story")}</div>
</div></section>"""
    write("index.html", page("index.html", NAME, SITE["description"], body, active="index.html"))

# ---------------- Projects ----------------
ORDER = ["Robotics", "AI", "IoT", "Aviation", "Agriculture", "Safety", "Software"]

def card(pr):
    tags = "".join(f"<li>{escape(t)}</li>" for t in pr["tech"][:4])
    badge = f'<p class="badge-line">{escape(pr["badge"])}</p>' if pr["badge"] else ""
    st = pr["status"].lower().replace(" ", "-")
    find = plain(" ".join([pr["name"], pr["badge"], pr["oneliner"], pr["status"], *pr["tech"], *pr["cats"]])).lower()
    demo = '<span class="has-demo">Interactive demo</span>' if pr["slug"] in DEMOS else ""
    return f"""<a class="card k-{pr['cats'][0].lower()}" href="projects/{pr['slug']}.html" data-cats="{' '.join(pr['cats'])}" data-find="{escape(find, quote=True)}">
  <div class="card-top"><span class="tile">{icon(pr['icon'], 'ico')}</span><span class="status s-{st}">{escape(pr['status'])}</span></div>
  <h3>{escape(pr['name'])}</h3>
  {badge}
  <p>{rich(pr['oneliner'])}</p>
  <ul class="tags">{tags}</ul>
  {demo}<span class="more">Read the full story →</span>
</a>"""

def projects():
    cats = [c for c in ORDER if any(c in p["cats"] for p in PROJ["projects"])]
    filt = '<button class="chip-btn on" data-f="All" aria-pressed="true">All</button>' + "".join(
        f'<button class="chip-btn" data-f="{c}" aria-pressed="false">{c}</button>' for c in cats)
    cards = "".join(card(p) for p in PROJ["projects"])
    side = "".join(
        f"""<li class="mini">{icon(s['icon'])}<div><h3>{escape(s['name'])}</h3><p>{rich(s['line'])}</p><p class="tech">{escape(s['tech'])}</p></div></li>"""
        for s in PROJ["side"])
    n = len(PROJ["projects"])
    body = f"""<section class="wrap">
  <h1>Projects</h1>
  <p class="lead">{n} main projects and a few smaller builds. Tap any card for the full explanation in plain language. Underlined words explain themselves when you tap them.</p>
  <label class="find">Search projects<input type="search" id="find" placeholder="Try ESP32, camera or plane" autocomplete="off"></label>
  <div class="filters" role="group" aria-label="Filter projects">{filt}</div>
  <p class="tech" id="count" aria-live="polite">Showing all {n} projects</p>
  <div class="grid" id="grid">{cards}</div>
  <p class="empty" hidden>No projects match. Try a different word or choose All.</p>
  <h2 class="sp">Smaller builds</h2>
  <p>Quick experiments that sharpened my skills.</p>
  <ul class="minis">{side}</ul>
</section>"""
    write("projects.html", page("projects.html", "Projects",
        f"{n} engineering projects by {NAME}: robots, AI, IoT, aircraft and student-safety technology.", body, active="projects.html"))

    plist = PROJ["projects"]
    for i, pr in enumerate(plist):
        steps = "".join(f"<li><h3>{escape(s['t'])}</h3><p>{rich(s['d'])}</p></li>" for s in pr["how"])
        tech = "".join(f"<li>{escape(t)}</li>" for t in pr["tech"])
        results = ""
        if pr["results"]:
            results = "<section><h2>Results</h2><ul class='ticks'>" + "".join(f"<li>{escape(r)}</li>" for r in pr["results"]) + "</ul></section>"
        gallery = ""
        imgs = find_files("img", pr["slug"])
        if imgs:
            gallery = "<section><h2>Photos</h2><div class='gallery'>" + "".join(
                f'<img loading="lazy" src="../assets/img/{im}" alt="{escape(pr["name"])} photo {k+1}">' for k, im in enumerate(imgs)) + "</div></section>"
        links = ""
        if pr["links"]:
            links = "<section><h2>Links</h2><div class='actions'>" + "".join(
                btn(escape(l["url"], quote=True), escape(l["label"])) for l in pr["links"]) + "</div></section>"
        badge = f'<span class="status s-badge">{escape(pr["badge"])}</span>' if pr["badge"] else ""
        prev = plist[i - 1] if i > 0 else None
        nxt = plist[i + 1] if i < len(plist) - 1 else None
        pn = ""
        if prev: pn += f'<a href="{prev["slug"]}.html">← {escape(prev["name"])}</a>'
        pn += '<a href="../projects.html">All projects</a>'
        if nxt: pn += f'<a href="{nxt["slug"]}.html">{escape(nxt["name"])} →</a>'
        st = pr["status"].lower().replace(" ", "-")
        demo = ""
        if pr["slug"] in DEMOS:
            dt, dd, dh = DEMOS[pr["slug"]]
            demo = f"<section><h2>{dt}</h2><p>{dd}</p>{dh}</section>"
        cats = "".join(f'<a class="pill" href="../projects.html?type={c}">{c}</a>' for c in pr["cats"])
        body = f"""<div class="pcb phead"><div class="wrap narrow">
  <p class="crumb"><a href="../projects.html">← All projects</a></p>
  <div class="proj-head">{icon(pr['icon'], 'ico huge')}<div>
    <h1>{escape(pr['name'])}</h1>
    <p><span class="status s-{st}">{escape(pr['status'])}</span> {badge}</p></div></div>
  <p class="pills">{cats}</p>
</div></div>
<article class="wrap narrow proj">
  <section><h2>In one sentence</h2><p class="big">{rich(pr['oneliner'])}</p></section>
  <section><h2>The problem</h2><p>{rich(pr['problem'])}</p></section>
  <section><h2>How it works</h2><ol class="steps">{steps}</ol></section>
  {demo}
  <section><h2>What I did</h2><p>{rich(pr['role'])}</p></section>
  <section><h2>Tech used</h2><ul class="tags">{tech}</ul></section>
  {results}
  <section><h2>What I learned</h2><p>{rich(pr['learned'])}</p></section>
  {gallery}{links}
  <nav class="pn" aria-label="More projects">{pn}</nav>
</article>"""
        write(f"projects/{pr['slug']}.html", page(f"projects/{pr['slug']}.html", pr["name"],
            plain(pr["oneliner"]), body, depth=1, active="projects.html"))

# ---------------- Achievements ----------------
def achievements():
    items = ""
    for a in PAGES["achievements"]:
        when = f'<span class="when">{escape(a["when"])}</span>' if a["when"] else ""
        link = f' <a href="projects/{a["project"]}.html">See the project →</a>' if a["project"] else ""
        items += f"<li>{when}<h3>{escape(a['title'])}</h3><p>{escape(a['text'])}{link}</p></li>"
    body = f"""<section class="wrap narrow"><h1>Achievements</h1>
<p class="lead">Competitions, prizes and milestones, in order of importance.</p>
<ol class="timeline">{items}</ol></section>"""
    write("achievements.html", page("achievements.html", "Achievements",
        f"Competition results and milestones of {NAME}.", body, active="achievements.html"))

# ---------------- Certificates ----------------
def certs():
    cards = ""
    missing = []
    groups = sorted({c["group"] for c in PAGES["certs"]})
    for c in PAGES["certs"]:
        img = find_files("certs", c["id"])
        meta = f"<p class='tech'>{escape(c['issuer'])} · {escape(c['year'])}</p>"
        if img:
            cards += f"""<figure class="cert" data-g="{escape(c['group'])}"><button class="cert-open" data-src="assets/certs/{img[0]}" data-alt="{escape(c['title'], quote=True)}">
<img loading="lazy" src="assets/certs/{img[0]}" alt="Certificate: {escape(c['title'], quote=True)}"></button>
<figcaption><h3>{escape(c['title'])}</h3>{meta}</figcaption></figure>"""
        else:
            missing.append(c["id"])
            cards += f"""<figure class="cert text" data-g="{escape(c['group'])}"><figcaption><h3>{escape(c['title'])}</h3>{meta}</figcaption></figure>"""
    if missing:
        WARN.append("certificate images missing (add assets/certs/<id>.jpg): " + ", ".join(missing))
    filt = ""
    if len(groups) > 1:
        filt = '<div class="filters"><button class="chip-btn on" data-g="All">All</button>' + "".join(
            f'<button class="chip-btn" data-g="{escape(g)}">{escape(g)}</button>' for g in groups) + "</div>"
    body = f"""<section class="wrap"><h1>Certificates</h1>
<p class="lead">{"Competition results and awards." if len(missing) == len(PAGES["certs"]) else "Proof of the work. Tap a certificate to see it full size."}</p>{filt}
<div class="certs" id="certs">{cards}</div>
<dialog id="lb"><button class="close" aria-label="Close">✕</button><img alt=""></dialog></section>"""
    write("certificates.html", page("certificates.html", "Certificates",
        f"Certificates and competition awards of {NAME}.", body, active="certificates.html"))

# ---------------- Learning ----------------
def learning():
    names = {p["slug"]: p["name"] for p in PROJ["projects"]}
    cards = ""
    for l in PAGES["learning"]:
        links = " ".join(f'<a class="pill" href="projects/{s}.html">{escape(names[s])}</a>' for s in l["projects"])
        lv = l["level"].lower().replace(" ", "-")
        cards += f"""<article class="lcard"><div class="lhead"><h3>{escape(l['area'])}</h3><span class="status s-{lv}">{escape(l['level'])}</span></div>
<dl><dt>Why I am learning it</dt><dd>{escape(l['why'])}</dd>
<dt>What I have done with it</dt><dd>{escape(l['so_far'])}</dd>
<dt>What is next</dt><dd>{escape(l['next'])}</dd></dl>
<p class="pills">{links}</p></article>"""
    now = "".join(f"<li>{escape(n)}</li>" for n in PAGES["now"])
    body = f"""<section class="wrap"><h1>What I am learning</h1>
<p class="lead">Engineering never stops. This is where my attention is going.</p>
<div class="band-box"><h2>Right now</h2><ul class="ticks">{now}</ul></div>
<div class="lgrid">{cards}</div></section>"""
    write("learning.html", page("learning.html", "Learning",
        f"Fields {NAME} is learning: electronics, embedded systems, IoT, aviation and AI.", body, active="learning.html"))

# ---------------- About me ----------------
def about():
    A = SITE["about"]
    pf = find_files("img", "profile")
    if not pf:
        WARN.append("no assets/img/profile.jpg: About page shows no photo")
    pic = f'<img class="me" src="assets/img/{pf[0]}" width="640" height="640" alt="Portrait of {escape(NAME, quote=True)}">' if pf else ""
    names = {p["slug"]: p["name"] for p in PROJ["projects"]}
    story = "".join(f"<h2>{escape(x['title'])}</h2>" + "".join(f"<p>{escape(t)}</p>" for t in x["text"]) for x in A["story"])
    rules = "".join(f'<li><h3>{escape(x["title"])}</h3><p>{escape(x["text"])} <a href="projects/{x["project"]}.html">From {escape(names[x["project"]])}</a></p></li>' for x in A["lessons"])
    now = "".join(f"<li>{escape(x)}</li>" for x in PAGES["now"])
    body = f"""<section class="wrap"><h1>About me</h1>
<p class="lead">{escape(A['lead'])}</p>
<div class="about"><div class="me-col">{pic}<p><strong>{escape(NAME)}</strong><br>{escape(SITE['tagline'])}</p>
{btn("services.html#book", "Work with me", "primary")}</div>
<div class="story">{story}</div></div></section>
<section class="band"><div class="wrap"><h2>What building has taught me</h2><ul class="lessons">{rules}</ul></div></section>
<section class="wrap block"><h2>What I am working on now</h2><ul class="ticks">{now}</ul>
<div class="actions">{btn("projects.html", "See my projects")}{btn("achievements.html", "See my achievements")}</div></section>"""
    write("about.html", page("about.html", "About me", f"The story of {NAME}, {SITE['tagline'][0].lower() + SITE['tagline'][1:]}.", body, active="about.html"))

# ---------------- Services + booking ----------------
def services():
    names = {p["slug"]: p["name"] for p in PROJ["projects"]}
    cards = ""
    for v in SITE["services"]:
        pts = "".join(f"<li>{escape(x)}</li>" for x in v["points"])
        rel = "".join(f'<a class="pill" href="projects/{s}.html">{escape(names[s])}</a>' for s in v["projects"])
        rel = f'<p class="pills"><span class="tech">Related work</span>{rel}</p>' if rel else ""
        cards += f"""<article class="svc" id="{v['id']}"><span class="tile">{icon(v['icon'])}</span><div><h2>{escape(v['name'])}</h2>
<p>{escape(v['text'])}</p><ul class="ticks">{pts}</ul>{rel}</div><a class="btn" href="#book" data-service="{v['id']}">Book this</a></article>"""
    opts = "".join(f'<option value="{v["id"]}">{escape(v["name"])}</option>' for v in SITE["services"]) + '<option value="other">Something else</option>'
    mail = escape(C["email"], quote=True)
    body = f"""<section class="wrap"><h1>Services</h1>
<p class="lead">I am open to work with companies, schools and individuals. Prices are negotiable, so tell me what you need and your budget.</p>
<div class="svcs">{cards}</div></section>
<section class="band" id="book"><div class="wrap narrow">
<h2>Book an appointment</h2>
<p>Pick a day that suits you. I will reply by email to confirm the time. You can also write to me at <a href="mailto:{mail}">{mail}</a>.</p>
<form class="form book" id="book-form" data-email="{mail}">
<label>Your name<input name="name" required maxlength="80" autocomplete="name"></label>
<label>Email<input type="email" name="email" required maxlength="120" autocomplete="email"></label>
<label>Phone or WhatsApp (optional)<input type="tel" name="phone" maxlength="30" autocomplete="tel"></label>
<label>Service<select name="service" required>{opts}</select></label>
<label>Preferred date<input type="date" name="date" required></label>
<label>Time of day (Nigeria)<select name="time" required><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>
<label class="full">What do you need?<textarea name="details" rows="5" required maxlength="2000"></textarea></label>
<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<div class="full"><button class="btn primary" type="submit">Send booking request</button>
<p id="book-msg" role="status"></p><p class="tech">Your details are only used to reply to you.</p></div></form></div></section>"""
    write("services.html", page("services.html", "Services",
        f"PCB design, electronics consultation, building wiring and hardware project development by {NAME}.", body, active="services.html"))

# ---------------- Admin (needs the secret key, not in the menu) ----------------
def admin():
    names = json.dumps({**{v["id"]: v["name"] for v in SITE["services"]}, "other": "Something else"}).replace("<", "\\u003c")
    body = f"""<div class="wrap admin"><h1>Dashboard</h1>
<div id="setup" hidden><p>The dashboard is not connected yet. Follow the steps in <code>backend/SETUP.md</code>, then put the web app address in <code>data/site.json</code>.</p></div>
<form id="login" class="form"><label>Secret key<input type="password" id="key" required autocomplete="current-password"></label>
<label class="opt"><input type="checkbox" id="keep"> Stay signed in on this device</label>
<button class="btn primary" type="submit">Open dashboard</button><p id="l-msg" role="status"></p></form>
<div id="dash" hidden>
<div class="a-bar"><button class="chip-btn" id="refresh">Refresh</button><a class="chip-btn" id="sheet" target="_blank" rel="noopener">Open the Google Sheet</a><button class="chip-btn" id="out">Sign out</button><span id="a-msg" role="status"></span></div>
<div class="tiles" id="tiles"></div>
<section><h2>Bookings</h2><div class="filters" id="bk-f" role="group" aria-label="Filter bookings"></div><div id="bk"></div></section>
<section><h2>Visitors per day, last 30 days</h2>
<div class="plot"><div class="y"><span id="y-top"></span><span id="y-mid"></span><span>0</span></div><div class="bars" id="bars"></div></div>
<div class="x"><span id="x-a"></span><span id="x-b"></span><span>Today</span></div><p id="bar-tip" class="bar-tip"></p>
<details><summary>Show as a table</summary><table><thead><tr><th>Day</th><th>Visitors</th><th>Page views</th></tr></thead><tbody id="day-rows"></tbody></table></details></section>
<div class="tops"><section><h2>Top pages</h2><ul class="top-l" id="t-pages"></ul></section><section><h2>Where they come from</h2><ul class="top-l" id="t-from"></ul></section><section><h2>Devices</h2><ul class="top-l" id="t-dev"></ul></section></div>
<p class="tech">Top lists count page views in the last 30 days. A visitor is one browser, so the same person on a phone and a laptop counts twice.</p>
</div><script type="application/json" id="svc-names">{names}</script></div>"""
    write("admin.html", page("admin.html", "Dashboard", "Private page.", body,
        extra_head=f'<meta name="robots" content="noindex,nofollow"><script src="assets/js/admin.js?v={VER}" defer></script>'))

# ---------------- Contact ----------------
def contact():
    if not HAS_CONTACT:
        return
    rows = btn("services.html#book", "Book an appointment", "primary")
    if C["email"]: rows += btn(f"mailto:{escape(C['email'], quote=True)}", "Email me")
    for key, label in (("github", "GitHub"), ("linkedin", "LinkedIn"), ("instagram", "Instagram")):
        if C[key]: rows += btn(escape(C[key], quote=True), label)
    if C["whatsapp"]: rows += btn(f"https://wa.me/{re.sub(r'[^0-9]', '', C['whatsapp'])}", "WhatsApp")
    form = ""
    if SITE["formspree"]:
        form = f"""<h2 class="sp">Or send a message here</h2>
<form class="form" action="{escape(SITE['formspree'], quote=True)}" method="POST">
<label>Your name<input name="name" required></label>
<label>Your email<input type="email" name="email" required></label>
<label>Message<textarea name="message" rows="5" required></textarea></label>
<button class="btn primary" type="submit">Send</button></form>"""
    body = f"""<section class="wrap narrow"><h1>Contact</h1>
<p class="lead">Want to collaborate, hire me or ask about a project? Reach me here.</p>
<div class="actions">{rows}</div>{form}</section>"""
    write("contact.html", page("contact.html", "Contact", f"Contact {NAME}.", body, active="contact.html"))

def notfound():
    body = """<section class="wrap narrow"><h1>Page not found</h1>
<p class="lead">That page does not exist. Try one of the buttons in the menu.</p>
<div class="actions"><a class="btn primary" href="/index.html">Go home</a></div></section>"""
    write("404.html", page("404.html", "Page not found", "Page not found.", body))

home(); about(); projects(); achievements(); certs(); learning(); services(); admin(); contact(); notfound()
print(f"Built {len(list(ROOT.rglob('*.html')))} pages.")
for w in sorted(set(WARN)):
    print("WARNING:", w)
