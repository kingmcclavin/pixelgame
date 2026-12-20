#!/bin/sh
# Rebuild the Kenney sprite atlases in public/assets/kenney.
#   tools/assets/build.sh <dir with unzipped Kenney kits> <work dir>
# Every kit model is first rendered once at scale 1 into <work>/survey, to
# know its footprint (skipped when that survey already exists).
set -e
KITS=$1; WORK=$2
cd "$(dirname "$0")/../.."
if [ ! -f "$WORK/survey/meta.json" ]; then
  node tools/assets/survey.cjs "$KITS" "$WORK/survey.json"
  node tools/assets/render.cjs "$KITS" "$WORK/survey.json" "$WORK/survey" 64
fi
npx esbuild tools/assets/collect.ts --bundle --platform=node --format=cjs --outfile="$WORK/collect.cjs" --log-level=warning
node "$WORK/collect.cjs" "$WORK/survey/meta.json" "$WORK/jobs.json"
rm -rf "$WORK/render"
# sprites are drawn at 3× (192 px per tile) so they stay sharp on phone screens and zoomed in
node tools/assets/render.cjs "$KITS" "$WORK/jobs.json" "$WORK/render" 192
python3 -I tools/assets/pack.py "$WORK/jobs.json" "$WORK/render" public/assets/kenney 192
