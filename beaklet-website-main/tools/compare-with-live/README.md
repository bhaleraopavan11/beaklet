# Compare with the live shop

Takes a full-length picture of each page on two sites, at laptop and phone size, and says how far apart they are.
It only reads: on a real site every request that is not a plain page load is blocked, and so are the statistics scripts.

You need Google Chrome installed (or set `CHROME_PATH`).

```
cd tools/compare-with-live
npm install
npm run shoot -- https://beaklet.com shots/live
npm run shoot -- http://localhost:5173 shots/ours
npm run compare -- shots/live shots/ours
```

Only some pages or one size: `npm run shoot -- http://localhost:5173 shots/ours home,shop phone`
(page names are in `pages.mjs`).

Reading the result: heights should be close; `MISSING` is text only the first site shows, `EXTRA` only the second.
`shots/ours/diff/` marks the differing pixels in red. Films, sliders and animations make some difference normal.

Once beaklet.com runs on this code there is no old site left to compare with, so take the `shots/live`
pictures **before** the switch and keep a copy.
