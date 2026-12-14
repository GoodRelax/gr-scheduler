// File: BeneathPictureSvg: the picture handed to IF-1, read by a bench as the one string the surface holds (IMPS-2054)

import { beneathPictureSvgOf, type BeneathPicture, type PictureShift } from '../src/adapter/svg-renderer/svg-renderer'

// Why: a bench that reads the drawn picture as text keeps its reading; the pieces and their move are joined as shown.
export function shownAsSvg<T>(show: (svg: string) => T): (picture: BeneathPicture, shift: PictureShift) => T {
  return (picture, shift) => show(beneathPictureSvgOf(picture, shift))
}
