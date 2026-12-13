# The First Pass

[The SVG master](the-first-pass.svg) holds both palettes. Run the exporter
from the repository root with Python 3 and `rsvg-convert` (librsvg).
JPEG export also uses ImageMagick's `magick`.

```sh
python3 tools/export-artwork.py --theme light --width 1600 --height 850 the-first-pass.png
python3 tools/export-artwork.py --theme dark --width 2400 --height 1280 the-first-pass.jpg
```

The filename extension selects the format. Square dimensions use a closer crop
by default. Pass `--layout wide` to use the full scene at any size, or
`--layout square` to use the close crop at other aspect ratios. Use
`--transparent` to drop the paper background from PNG exports.

The README shows [the dark copy](the-first-pass-dark.svg) when GitHub
is in dark mode. It is the master with `data-theme="dark"` on the root
element and nothing else changed, and `test/docs/artwork.test.ts`
fails if the two drift. After editing the master, regenerate it from
the repository root:

```sh
sed 's/data-theme="light"/data-theme="dark"/' docs/artwork/the-first-pass.svg > docs/artwork/the-first-pass-dark.svg
```
