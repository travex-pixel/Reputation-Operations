#!/usr/bin/env bash
# Rebuilds the illustrative sample report used on the website.
# Needs poppler (pdftoppm). Run from the repo root: bash scripts/build-sample.sh
set -euo pipefail
AS_OF="2026-12-08T10:00:00+11:00"
npx tsx scripts/make-sample-case.ts
mkdir -p public/sample
npx tsx scripts/benchmark.tsx pdf data/benchmark/sample-illustrative.json public/sample/reputrail-sample-benchmark.pdf --as-of "$AS_OF"
rm -f public/sample/page-*.png
pdftoppm -r 144 -png public/sample/reputrail-sample-benchmark.pdf public/sample/page
# The top of page one, cropped to its text (no page margins), for the homepage on a phone. 216 dpi = 3 px per point.
pdftoppm -r 216 -f 1 -l 1 -x 132 -y 240 -W 1521 -H 1368 -singlefile -png public/sample/reputrail-sample-benchmark.pdf public/sample/page-1-top
ls -la public/sample
