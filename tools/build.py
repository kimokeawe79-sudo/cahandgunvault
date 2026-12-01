#!/usr/bin/env python3
"""Build the SEO/GEO side of cahandgunvault.com from the roster data in index.html.

Run from the site folder:  python3 tools/build.py

It reads RAW (the roster) and SITES (maker sites) from index.html and writes:
  site.css                  shared styles (cut from index.html's <style> on first run)
  img/*.jpg + photos.json   photos as separate files (photos.json maps model -> image path)
  makers/<slug>/index.html  one crawlable page per maker
  calibers/<slug>/index.html one crawlable page per caliber
  roster.csv, llms.txt, llms-full.txt, sitemap.xml, robots.txt, 404.html
and refreshes the static "browse" + FAQ block and JSON-LD inside index.html.
"""
import base64, csv, hashlib, html, io, json, os, re, shutil
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://cahandgunvault.com"
NAME = "CA Handgun Vault"
PULLED = "2026-11-22"
PULLED_TXT = "Nov 22, 2026"
EXPIRES = "01/01/27"
DOJ = "https://oag.ca.gov/firearms/certified-handguns/search"
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Condensed:wght@500;600;700&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet">')

P = lambda *a: os.path.join(ROOT, *a)
esc = lambda x: html.escape(str(x), quote=True)


def slug(x):
    x = x.lower().replace("&", " and ").replace("+", " plus ")
    return re.sub(r"[^a-z0-9]+", "-", x).strip("-")


# ---------- read data ----------
idx = open(P("index.html"), encoding="utf-8").read()
RAW = json.loads(re.search(r'^const RAW = (".*?");$', idx, re.M).group(1))
SITES = json.loads(re.search(r'^const SITES = (\{.*?\});', idx, re.M).group(1))
SHORT = {"Sturm, Ruger & Co.": "Ruger", "CZ (Ceska Zbrojovka)": "CZ", "Rock Island Armory (Armscor)": "Rock Island Armory",
         "Strayer Voigt (Infinity)": "Infinity", "Girsan (EAA)": "Girsan", "Shark Coast Customs / SIG": "Shark Coast Customs",
         "Heckler & Koch": "HK", "Fabrique Nationale": "FN", "Staccato": "Staccato"}


def base_name(mfr, model):  # mirrors baseName() in index.html
    m = re.sub(r"\(.*?\)", " ", model)
    m = re.sub(r"\bSKU\s*\w+", " ", m, flags=re.I)
    m = re.sub(r"[*+]", " ", m)
    m = re.sub(r"\b\d{5,}\w*\b", " ", m)
    m = re.sub(r"\b(CA|COMP|PAC|OSP|BBF|BTF|MBF|REBF|SAS|PPF|MS|TS|NIL|UN-WD|BLK|ORCHID|GOOD|HG|ROSE)\b", " ", m, flags=re.I)
    m = re.sub(r"-?\s*\d{5}\b", " ", m)
    m = re.sub(r"\s+", " ", m).strip() or re.sub(r"[*+]", "", model)
    return f"{SHORT.get(mfr, mfr)} {m}".strip()


GUNS, mfr = [], None
for line in RAW.split("\n"):
    if not line.strip():
        continue
    if line[0] == "#":
        mfr = line[1:]
        continue
    model, t, bl, cal = line.split("|")
    GUNS.append(dict(id=len(GUNS), mfr=mfr, model=model, t=t, bl=float(bl), cal=cal,
                     type="Pistol" if t == "P" else "Revolver", base=base_name(mfr, model)))
for g in GUNS:
    g["no"] = "No. %04d" % (g["id"] + 1)
    g["blt"] = ("%g" % g["bl"]) + '"'

BY_MFR = defaultdict(list)
BY_CAL = defaultdict(list)
for g in GUNS:
    BY_MFR[g["mfr"]].append(g)
    BY_CAL[g["cal"]].append(g)
MFRS = sorted(BY_MFR, key=str.lower)
CALS = sorted(BY_CAL, key=lambda c: -len(BY_CAL[c]))
NP = sum(g["t"] == "P" for g in GUNS)
NR = len(GUNS) - NP
TOP_CAL = CALS[0]

# ---------- css ----------
m = re.search(r"<style>(.*?)</style>", idx, re.S)
if m:
    open(P("site.css"), "w", encoding="utf-8").write(m.group(1).strip() + "\n")
    idx = idx.replace(m.group(0), '<link rel="stylesheet" href="/site.css">')
css_extra = """
/* static pages + seo blocks */
.crumbs{font-size:13px;color:var(--muted);padding-top:28px}
.crumbs a{color:var(--text2);text-decoration:none}.crumbs a:hover{color:var(--brass-hi)}
.page h1{margin:14px 0 0;font:700 clamp(40px,5vw,64px)/.95 var(--cond);text-transform:uppercase}
.page h1 span{color:transparent;background:linear-gradient(180deg,var(--brass-hi),var(--brass) 55%,var(--brass-lo));-webkit-background-clip:text;background-clip:text}
.lede{font-size:17px;color:var(--text2);max-width:780px;margin:16px 0 0;line-height:1.6}
.lede a{color:var(--brass-hi)}
.facts{display:inline-flex;flex-wrap:wrap;margin:26px 0 0;border:1px solid var(--line2);border-radius:10px;overflow:hidden;background:#0f1114}
.facts div{padding:14px 20px;border-right:1px solid var(--line);font:600 12px/1.1 var(--cond);text-transform:uppercase;letter-spacing:.12em;color:var(--muted)}
.facts div:last-child{border-right:0}
.facts b{display:block;font:500 26px/1 var(--mono);color:var(--text);margin-bottom:8px;letter-spacing:-.02em}
.page .btn{margin-top:22px}
.page .btn+a{color:var(--text2);margin-left:14px}
table.roster{width:100%;border-collapse:separate;border-spacing:0;margin:30px 0 14px;font-size:14px;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.roster th{text-align:left;font:600 12px/1 var(--cond);text-transform:uppercase;letter-spacing:.12em;color:var(--muted);padding:12px 14px;background:var(--panel2);border-bottom:1px solid var(--line2)}
.roster td{padding:8px 14px;border-bottom:1px solid var(--line);vertical-align:middle;background:var(--panel)}
.roster tr:last-child td{border-bottom:0}
.roster tr:hover td{background:var(--panel2)}
.roster td.im{width:110px;padding:6px 8px}
.roster td.im img{display:block;width:96px;height:54px;object-fit:contain;background:#fff;border-radius:6px}

.roster td.nm{font-weight:600}
.roster td.no{font:500 12px/1 var(--mono);color:var(--muted);white-space:nowrap}
.roster a{color:var(--brass-hi);text-decoration:none}.roster a:hover{text-decoration:underline}
.page{padding-bottom:60px}
.seo{padding:30px 0 50px;border-top:1px solid var(--line);margin-top:20px}
.seo h2{font:700 30px/1 var(--cond);text-transform:uppercase;margin:44px 0 0}
.seo h2:first-child{margin-top:20px}
.idx{columns:4 210px;column-gap:28px;margin:18px 0 0;padding:0;list-style:none;font-size:14.5px}
.idx li{break-inside:avoid;padding:7px 0;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;gap:8px}
.idx a{text-decoration:none;color:var(--text)}.idx a:hover{color:var(--brass-hi)}
.idx span{font:500 12px/1.6 var(--mono);color:var(--muted)}
.faq{max-width:860px;margin-top:8px}
.faq h3{font-size:17px;margin:26px 0 8px;color:var(--text)}
.faq p{margin:0;color:var(--text2);line-height:1.65}
@media (max-width:700px){.roster td.im{display:none}.roster .hide-s{display:none}.facts div{padding:12px 14px}}
"""
css = open(P("site.css"), encoding="utf-8").read()
css = css.split("/* static pages + seo blocks */")[0].rstrip() + "\n" + css_extra
open(P("site.css"), "w", encoding="utf-8").write(css)

# ---------- photos -> files ----------
PHOTO = {}
pj = json.load(open(P("photos.json"), encoding="utf-8"))
os.makedirs(P("img"), exist_ok=True)
for b, v in pj.items():
    if v.startswith("data:"):
        data = base64.b64decode(v.split(",", 1)[1])
        fn = f"img/{slug(b)}-{hashlib.sha1(data).hexdigest()[:6]}.jpg"
        open(P(fn), "wb").write(data)
        PHOTO[b] = "/" + fn
    else:
        PHOTO[b] = v
json.dump(PHOTO, open(P("photos.json"), "w", encoding="utf-8"), separators=(",", ":"))

# ---------- shared bits ----------
FAQ = [
    ("What is the California Handgun Roster?",
     "The Roster of Certified Handguns is the California Department of Justice list of handgun models that licensed dealers may sell in California. "
     "A model has to pass state testing and stay certified to remain on it. This site is a searchable copy of that list, pulled from the "
     f"official DOJ roster on {PULLED_TXT}."),
    ("How many handguns are on the California roster?",
     f"As of {PULLED_TXT}, the roster lists {len(GUNS):,} handgun models from {len(MFRS)} makers: {NP:,} pistols and {NR:,} revolvers. "
     f"The most common caliber is {TOP_CAL}, with {len(BY_CAL[TOP_CAL]):,} models."),
    ("Can a California dealer sell me a handgun that is not on the roster?",
     "Generally no. The roster controls which new handguns dealers can sell. Private-party transfers, law-enforcement sales and some other cases "
     "follow separate rules, so check with a licensed California dealer or the DOJ for your situation."),
    ("What do I need to buy a handgun in California?",
     "You buy through a licensed California dealer (FFL), hold a Firearm Safety Certificate and wait 10 days before you can pick the gun up. "
     "Online sellers ship the gun to your dealer, not to your home."),
    ("When do these roster listings expire?",
     f"Every certification in this copy of the roster shows an expiration date of {EXPIRES}. Makers renew their models, so check the DOJ roster for the current status of a specific gun."),
    ("Is this the official roster?",
     f"No. {NAME} is an independent, easier-to-search copy. The official list is on the California DOJ website: {DOJ}"),
]


def head(title, desc, path, extra=""):
    url = SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0d0f11">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
{FONTS}
<link rel="stylesheet" href="/site.css">
{extra}</head>
<body>
<header class="topbar"><div class="wrap"><a class="logo" href="/"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="#1d2126" stroke="#c9a45c" stroke-width="2"/><circle cx="16" cy="16" r="8" fill="none" stroke="#c9a45c" stroke-width="1.5"/><circle cx="16" cy="16" r="3" fill="#c9a45c"/><path d="M16 2.5v5M16 24.5v5M2.5 16h5M24.5 16h5" stroke="#c9a45c" stroke-width="1.5"/></svg><span>CA Handgun <b>Vault</b></span></a><nav class="nav"><a href="/#catalog">Catalog</a><a class="hide-s" href="/makers/">Makers</a><a class="hide-s" href="/calibers/">Calibers</a></nav></div></header>
"""


FOOT = f"""<footer><div class="wrap">
 <p>{NAME} is an independent, searchable copy of the California DOJ Roster of Certified Handguns, pulled {PULLED_TXT}. It is not affiliated with the California DOJ. Every certification listed expires {EXPIRES}; check the <a href="{DOJ}" target="_blank" rel="noopener">official roster</a> for current status.</p>
 <p>The roster governs dealer sales. Private-party transfers, law-enforcement sales and other exemptions follow separate rules, so confirm with a licensed California dealer before you buy. Photos belong to their owners.</p>
 <p><a href="/">Catalog</a> &middot; <a href="/makers/">All makers</a> &middot; <a href="/calibers/">All calibers</a> &middot; <a href="/roster.csv">Download the roster (CSV)</a></p>
</div></footer>
</body>
</html>
"""


def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>\n"


def crumbs_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(items)]}


def table(guns, show_mfr=True, show_cal=True):
    rows = []
    for g in guns:
        ph = PHOTO.get(g["base"])
        im = f'<img src="{ph}" alt="{esc(g["base"])}" loading="lazy" width="80" height="44">' if ph else ""
        rows.append("<tr>" + f'<td class="im">{im}</td>'
                    + f'<td class="no hide-s">{g["no"]}</td>'
                    + (f'<td><a href="/makers/{slug(g["mfr"])}/">{esc(g["mfr"])}</a></td>' if show_mfr else "")
                    + f'<td class="nm">{esc(g["model"])}</td>'
                    + (f'<td><a href="/calibers/{slug(g["cal"])}/">{esc(g["cal"])}</a></td>' if show_cal else "")
                    + f'<td>{g["blt"]}</td><td class="hide-s">{g["type"]}</td></tr>')
    th = ('<tr><th class="im"></th><th class="hide-s">No.</th>' + ("<th>Maker</th>" if show_mfr else "") + "<th>Model</th>"
          + ("<th>Caliber</th>" if show_cal else "") + '<th>Barrel</th><th class="hide-s">Type</th></tr>')
    return f'<table class="roster"><thead>{th}</thead><tbody>{"".join(rows)}</tbody></table>'


def itemlist(name, guns, path):
    return {"@context": "https://schema.org", "@type": "ItemList", "name": name, "url": SITE + path, "numberOfItems": len(guns),
            "itemListElement": [{"@type": "ListItem", "position": i + 1,
                                 "item": {"@type": "Product", "name": f'{g["mfr"]} {g["model"]}', "brand": {"@type": "Brand", "name": g["mfr"]},
                                          "category": f'Handgun > {g["type"]}',
                                          "additionalProperty": [{"@type": "PropertyValue", "name": "Caliber", "value": g["cal"]},
                                                                 {"@type": "PropertyValue", "name": "Barrel length", "value": g["blt"]}]}}
                                for i, g in enumerate(guns)]}


def write(path, text):
    full = P(path.lstrip("/"), "index.html") if path.endswith("/") else P(path.lstrip("/"))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf-8").write(text)


def plural(n, w):
    return f"{n:,} {w}{'' if n == 1 else 's'}"


# ---------- maker pages ----------
for d in ("makers", "calibers"):
    shutil.rmtree(P(d), ignore_errors=True)
URLS = ["/", "/makers/", "/calibers/"]
for mk in MFRS:
    gs = sorted(BY_MFR[mk], key=lambda g: g["model"].lower())
    path = f"/makers/{slug(mk)}/"
    URLS.append(path)
    np_ = sum(g["t"] == "P" for g in gs)
    cc = Counter(g["cal"] for g in gs).most_common()
    cal_txt = ", ".join(f"{c} ({n})" for c, n in cc[:6])
    bls = [g["bl"] for g in gs]
    title = f"{mk} handguns on the California roster ({len(gs)} models) | {NAME}"
    desc = (f"All {plural(len(gs), 'model')} from {mk} on the California DOJ handgun roster as of {PULLED_TXT}: "
            f"{plural(np_, 'pistol')}, {plural(len(gs) - np_, 'revolver')}. Calibers: {cal_txt}.")
    site = SITES.get(mk)
    lede = (f"{mk} has {plural(len(gs), 'handgun')} on the California Roster of Certified Handguns as of {PULLED_TXT}: "
            f"{plural(np_, 'pistol')} and {plural(len(gs) - np_, 'revolver')}. "
            f"They come in {plural(len(cc), 'caliber')}, led by {cc[0][0]} ({cc[0][1]}), with barrels from {min(bls):g}\" to {max(bls):g}\". "
            f"All listings shown expire {EXPIRES}.")
    body = f"""<main class="wrap page">
<nav class="crumbs"><a href="/">Catalog</a> / <a href="/makers/">Makers</a> / {esc(mk)}</nav>
<h1>{esc(mk)} <span>handguns</span></h1>
<p class="lede">{esc(lede)}</p>
<div class="facts"><div><b>{len(gs)}</b>models</div><div><b>{np_}</b>pistols</div><div><b>{len(gs) - np_}</b>revolvers</div><div><b>{len(cc)}</b>calibers</div></div>
<a class="btn btn-brass" href="/?mfr={esc(mk)}">Browse {esc(mk)} with photos and reviews</a>{f' &nbsp; <a href="{esc(site)}" target="_blank" rel="noopener">{esc(mk)} official site</a>' if site else ''}
{table(gs, show_mfr=False)}
<p style="font-size:13px;color:var(--muted)">Source: <a href="{DOJ}" target="_blank" rel="noopener">California DOJ Roster of Certified Handguns</a>, pulled {PULLED_TXT}.</p>
</main>
"""
    extra = ld(crumbs_ld([("Catalog", "/"), ("Makers", "/makers/"), (mk, path)])) + ld(itemlist(f"{mk} handguns on the California roster", gs, path))
    write(path, head(title, desc, path, extra) + body + FOOT)

# ---------- caliber pages ----------
for c in CALS:
    gs = sorted(BY_CAL[c], key=lambda g: (g["mfr"].lower(), g["model"].lower()))
    path = f"/calibers/{slug(c)}/"
    URLS.append(path)
    np_ = sum(g["t"] == "P" for g in gs)
    mc = Counter(g["mfr"] for g in gs).most_common()
    title = f"{c} handguns on the California roster ({len(gs)} models) | {NAME}"
    desc = (f"Every {c} handgun on the California DOJ roster as of {PULLED_TXT}: {plural(len(gs), 'model')} from {plural(len(mc), 'maker')}, "
            f"including {', '.join(m for m, _ in mc[:5])}.")
    lede = (f"There are {plural(len(gs), 'handgun')} chambered in {c} on the California Roster of Certified Handguns as of {PULLED_TXT}: "
            f"{plural(np_, 'pistol')} and {plural(len(gs) - np_, 'revolver')} from {plural(len(mc), 'maker')}. "
            f"The most listings come from {', '.join(f'{m} ({n})' for m, n in mc[:4])}.")
    body = f"""<main class="wrap page">
<nav class="crumbs"><a href="/">Catalog</a> / <a href="/calibers/">Calibers</a> / {esc(c)}</nav>
<h1>{esc(c)} <span>handguns</span></h1>
<p class="lede">{esc(lede)}</p>
<div class="facts"><div><b>{len(gs)}</b>models</div><div><b>{len(mc)}</b>makers</div><div><b>{np_}</b>pistols</div><div><b>{len(gs) - np_}</b>revolvers</div></div>
<a class="btn btn-brass" href="/?cal={esc(c)}">Browse {esc(c)} with photos and reviews</a>
{table(gs, show_cal=False)}
<p style="font-size:13px;color:var(--muted)">Source: <a href="{DOJ}" target="_blank" rel="noopener">California DOJ Roster of Certified Handguns</a>, pulled {PULLED_TXT}.</p>
</main>
"""
    extra = ld(crumbs_ld([("Catalog", "/"), ("Calibers", "/calibers/"), (c, path)])) + ld(itemlist(f"{c} handguns on the California roster", gs, path))
    write(path, head(title, desc, path, extra) + body + FOOT)


# ---------- index pages ----------
def idx_list(keys, groups, base):
    return '<ul class="idx">' + "".join(f'<li><a href="{base}{slug(k)}/">{esc(k)}</a><span>{len(groups[k])}</span></li>' for k in keys) + "</ul>"


MAKER_LIST = idx_list(MFRS, BY_MFR, "/makers/")
CAL_LIST = idx_list(CALS, BY_CAL, "/calibers/")
for path, h, lede, lst, crumb in [
    ("/makers/", "Handgun <span>makers</span>", f"All {len(MFRS)} makers with handguns on the California Roster of Certified Handguns as of {PULLED_TXT}, with how many models each has listed.", MAKER_LIST, "Makers"),
    ("/calibers/", "Handgun <span>calibers</span>", f"All {len(CALS)} calibers on the California Roster of Certified Handguns as of {PULLED_TXT}, most common first.", CAL_LIST, "Calibers")]:
    t = re.sub("<.*?>", "", h).title()
    write(path, head(f"{t} on the California handgun roster | {NAME}", lede, path, ld(crumbs_ld([("Catalog", "/"), (crumb, path)])))
          + f'<main class="wrap page seo"><nav class="crumbs"><a href="/">Catalog</a> / {crumb}</nav><h1>{h}</h1><p class="lede">{esc(lede)}</p>{lst}</main>\n' + FOOT)

# ---------- home page: static seo block + json-ld ----------
faq_html = "".join(f"<h3>{esc(q)}</h3><p>{esc(a)}</p>" for q, a in FAQ)
seo_block = f"""<!--SEO-->
<section class="wrap seo" aria-label="Browse and FAQ">
<h2>About this roster</h2>
<p class="lede">{NAME} lists all {len(GUNS):,} handguns on the California DOJ Roster of Certified Handguns ({NP:,} pistols and {NR:,} revolvers from {len(MFRS)} makers), pulled from the <a href="{DOJ}" target="_blank" rel="noopener">official roster</a> on {PULLED_TXT}. Search it above, or browse by maker or caliber below. You can also <a href="/roster.csv">download the full roster as a CSV</a>.</p>
<h2>Browse by maker</h2>
{MAKER_LIST}
<h2>Browse by caliber</h2>
{CAL_LIST}
<h2>Questions</h2>
<div class="faq">{faq_html}</div>
</section>
<!--/SEO-->"""
idx = re.sub(r"<!--SEO-->.*?<!--/SEO-->\n?", "", idx, flags=re.S)
idx = idx.replace("<footer>", seo_block + "\n<footer>", 1)

home_ld = [
    {"@context": "https://schema.org", "@type": "WebSite", "name": NAME, "url": SITE + "/",
     "description": "Searchable copy of the California DOJ Roster of Certified Handguns.",
     "potentialAction": {"@type": "SearchAction", "target": SITE + "/?q={search_term_string}", "query-input": "required name=search_term_string"}},
    {"@context": "https://schema.org", "@type": "Dataset", "name": "California Roster of Certified Handguns (searchable copy)",
     "description": f"All {len(GUNS):,} handgun models on the California DOJ Roster of Certified Handguns, with maker, model, caliber, barrel length and type. Pulled {PULLED_TXT}.",
     "url": SITE + "/", "isBasedOn": DOJ, "dateModified": PULLED, "temporalCoverage": f"{PULLED}/2027-01-01",
     "spatialCoverage": {"@type": "Place", "name": "California, United States"},
     "creator": {"@type": "Organization", "name": NAME, "url": SITE + "/"},
     "distribution": [{"@type": "DataDownload", "encodingFormat": "text/csv", "contentUrl": SITE + "/roster.csv"}],
     "variableMeasured": ["Maker", "Model", "Caliber", "Barrel length (inches)", "Type"]},
    {"@context": "https://schema.org", "@type": "FAQPage",
     "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]},
]
home_desc = (f"Search all {len(GUNS):,} handguns on the California DOJ Roster of Certified Handguns by maker, caliber and barrel length, "
             f"with reviews, known problems and where to buy. Updated {PULLED_TXT}.")
home_title = "California Handgun Roster: search all 1,004 certified handguns | CA Handgun Vault".replace("1,004", f"{len(GUNS):,}")
headbits = f"""<!--HEAD-->
<title>{esc(home_title)}</title>
<meta name="description" content="{esc(home_desc)}">
<link rel="canonical" href="{SITE}/">
<meta property="og:type" content="website"><meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{esc(home_title)}"><meta property="og:description" content="{esc(home_desc)}"><meta property="og:url" content="{SITE}/">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0d0f11">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="text/csv" href="/roster.csv" title="Full roster (CSV)">
{"".join(ld(o) for o in home_ld)}<!--/HEAD-->"""
idx = re.sub(r"<!--HEAD-->.*?<!--/HEAD-->", "", idx, flags=re.S)
idx = re.sub(r"<title>.*?</title>\n?", "", idx, flags=re.S)
idx = re.sub(r'<meta name="description"[^>]*>\n?', "", idx)
idx = idx.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
                  '<meta name="viewport" content="width=device-width, initial-scale=1">\n' + headbits, 1)
idx = idx.replace("fetch('photos.json')", "fetch('/photos.json')")
open(P("index.html"), "w", encoding="utf-8").write(idx)

# ---------- data files for people + AI ----------
buf = io.StringIO()
w = csv.writer(buf)
w.writerow(["number", "maker", "model", "type", "caliber", "barrel_in", "certification_expires", "maker_page"])
for g in GUNS:
    w.writerow([g["id"] + 1, g["mfr"], g["model"], g["type"], g["cal"], "%g" % g["bl"], "2027-01-01", f'{SITE}/makers/{slug(g["mfr"])}/'])
open(P("roster.csv"), "w", encoding="utf-8", newline="").write(buf.getvalue())

summary = (f"# {NAME}\n\n> Searchable copy of the California DOJ Roster of Certified Handguns: {len(GUNS):,} handgun models "
           f"({NP:,} pistols, {NR:,} revolvers) from {len(MFRS)} makers, pulled from the official roster on {PULLED_TXT}. "
           f"All listed certifications expire {EXPIRES}. Not affiliated with the California DOJ.\n\n"
           f"Source of truth: {DOJ}\n\n## Key pages\n\n- [Catalog]({SITE}/): search and filter every handgun\n"
           f"- [All makers]({SITE}/makers/)\n- [All calibers]({SITE}/calibers/)\n- [Full roster as CSV]({SITE}/roster.csv)\n"
           f"- [Full roster as text]({SITE}/llms-full.txt)\n\n## Facts\n\n"
           + "".join(f"- **{q}** {a}\n" for q, a in FAQ)
           + "\n## Makers\n\n" + "".join(f"- [{m}]({SITE}/makers/{slug(m)}/): {plural(len(BY_MFR[m]), 'model')}\n" for m in MFRS)
           + "\n## Calibers\n\n" + "".join(f"- [{c}]({SITE}/calibers/{slug(c)}/): {plural(len(BY_CAL[c]), 'model')}\n" for c in CALS))
open(P("llms.txt"), "w", encoding="utf-8").write(summary)
full = summary + "\n## Full roster\n\nFormat: maker | model | type | caliber | barrel\n\n"
for mk in MFRS:
    full += f"\n### {mk}\n\n" + "".join(f'- {g["model"]} | {g["type"]} | {g["cal"]} | {g["blt"]}\n'
                                        for g in sorted(BY_MFR[mk], key=lambda g: g["model"].lower()))
open(P("llms-full.txt"), "w", encoding="utf-8").write(full)

open(P("sitemap.xml"), "w", encoding="utf-8").write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "".join(f"<url><loc>{SITE}{u}</loc><lastmod>{PULLED}</lastmod></url>\n" for u in URLS) + "</urlset>\n")
open(P("robots.txt"), "w", encoding="utf-8").write(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
open(P("favicon.svg"), "w", encoding="utf-8").write(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#16171a"/>'
    '<text x="32" y="44" font-family="Arial Narrow,Arial,sans-serif" font-weight="700" font-size="30" fill="#fff" text-anchor="middle">CA</text>'
    '<rect x="10" y="50" width="44" height="4" fill="#a4161a"/></svg>\n')
write("/404.html", head(f"Page not found | {NAME}", "That page doesn't exist.", "/404.html")
      + f'<main class="wrap page seo"><h1>Not <span>found</span></h1><p class="lede">That page doesn\'t exist. Try the <a href="/">catalog</a>, <a href="/makers/">makers</a> or <a href="/calibers/">calibers</a>.</p></main>\n' + FOOT)

print(f"{len(GUNS)} guns, {len(MFRS)} makers, {len(CALS)} calibers, {len(PHOTO)} photos, {len(URLS)} sitemap URLs")

# ---------- cache-busting: versioned asset URLs in every page ----------
import glob as _g
def _h(p):
    return hashlib.sha1(open(P(p), "rb").read()).hexdigest()[:8]
VER = {"site.css": _h("site.css"), "app.js": _h("app.js")}
for f in [P("index.html"), P("404.html")] + _g.glob(P("makers", "**", "index.html"), recursive=True) + _g.glob(P("calibers", "**", "index.html"), recursive=True):
    t = open(f, encoding="utf-8").read()
    for name, v in VER.items():
        t = re.sub(r'(["\'])/' + re.escape(name) + r'(\?v=[0-9a-f]+)?\1', lambda m: f'{m.group(1)}/{name}?v={v}{m.group(1)}', t)
    open(f, "w", encoding="utf-8").write(t)
print("asset versions:", VER)
