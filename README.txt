HANDGUN ROSTER VAULT — website files
====================================

What's in this folder
- index.html   The whole site: gun-safe design, spinning dial, search, filters, review/shop links.
- photos.json  All 763 gun photos (covers all 1,004 roster listings). The page loads it automatically.

Keep both files together in the same folder. Don't rename photos.json.

To put it online
1. Upload this whole folder (both files) to your web host.
   - GitHub Pages: drop the folder into your site repo (for example as /roster), commit, push.
     It will be at yoursite.com/roster/
   - Netlify: drag this folder onto app.netlify.com/drop
   - Any other host: upload both files to the same directory.
2. Open the address in a browser. That's it.

Note on testing locally
If you double-click index.html on your Mac, the photos won't load (browsers block a
page opened from disk from reading photos.json). The gun silhouettes show instead.
Once it's on a real web host, the photos appear.

Data
- Source: California DOJ Roster of Certified Handguns
  https://oag.ca.gov/firearms/certified-handguns/search (pulled Nov 22, 2026)
- All roster certifications listed expire 01/01/27; refresh the data after that.

Photos
The thumbnails were found through Bing Image search and belong to the retailers and
manufacturers that published them. Posting them on a public site is your call; a site
owner may ask you to remove an image.
