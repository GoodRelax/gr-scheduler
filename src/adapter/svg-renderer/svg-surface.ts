// File: SvgRenderer: declares the interface SvgSurface (table T-065 IF-1).
// @unit      UF-33   (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    n/a
// @seam      SvgSurface, implemented in another layer (LR-5)

import type { BeneathPicture, PictureShift } from './beneath-picture-pieces'

export interface SvgSurface {
  showBeneathPicture(picture: BeneathPicture, shift: PictureShift): void
  showMarqueeOverlaySvg(svg: string): void
}
