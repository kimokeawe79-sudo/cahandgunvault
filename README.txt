CA HANDGUN VAULT (cahandgunvault.com)
=====================================

Hosted on GitHub Pages from https://github.com/kimokeawe79-sudo/cahandgunvault
DNS is at Porkbun (root ALIAS + www CNAME -> kimokeawe79-sudo.github.io).

What's here
- index.html      The catalog: search, filters, detail panel. Roster data lives in the RAW string inside it.
- site.css        Styles for every page.
- img/, photos.json  Gun photos (photos.json maps model name -> image file).
- makers/, calibers/  One crawlable page per maker and per caliber (generated).
- roster.csv, llms.txt, llms-full.txt, sitemap.xml, robots.txt, 404.html  (generated)
- tools/build.py  Regenerates everything marked "generated" above, plus the browse/FAQ block
                  and structured data in index.html.

Updating
1. Edit the roster (RAW in index.html) or the dates at the top of tools/build.py.
2. Run:  python3 tools/build.py
3. Commit and push. GitHub Pages republishes in about a minute.

Data
- Source: California DOJ Roster of Certified Handguns
  https://oag.ca.gov/firearms/certified-handguns/search (pulled Nov 22, 2026)
- All roster certifications listed expire 01/01/27; refresh the data after that.

Photos
Thumbnails were found through image search and belong to the retailers and manufacturers
that published them. A site owner may ask you to remove an image.
