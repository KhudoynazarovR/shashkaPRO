# LiDraughts wide_crown pieces

Source: https://github.com/RoepStoep/lidraughts/tree/c7feaf1810c34f44f9b5f2b719a4aa795f9c7618/public/piece/wide_crown

The four original SVG files are retained unmodified (apart from a final newline).
The upstream repository distributes them under GNU AGPL version 3; the complete
license is included in LICENSE. Attribution: LiDraughts contributors.

ShashkaPRO serves transparent 420 × 420 PNG derivatives from images.json through
the existing shop image endpoint. The complete square canvas is preserved; no
circular crop, recoloring or crown overlay is applied. Mapping: wM → w, bM → b,
wK → wk, bK → bk. The original editable SVG sources remain available here.

To regenerate with the project's sharp dependency:

```js
const fs = require('node:fs');
const sharp = require('sharp');
async function build() {
  const dir = 'public/pieces/lidraughts', images = {};
  for (const [key, source] of Object.entries({w:'wM', b:'bM', wk:'wK', bk:'bK'})) {
    const png = await sharp(`${dir}/${source}.svg`, {density:144})
      .resize(420, 420).png().toBuffer();
    images[key] = 'data:image/png;base64,' + png.toString('base64');
  }
  fs.writeFileSync(`${dir}/images.json`, JSON.stringify(images, null, 2) + '\n');
}
build();
```
