// File: grs-json-version: The versions a case builds around the GRS JSON version a build knows (CR-905, IMPS-1012): semver, compared as numbers.

const SEMVER_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/** @purity pure */
function partsOf(version: string): readonly [number, number, number] {
  const found = SEMVER_FORM.exec(version)
  if (found === null) throw new Error(`${JSON.stringify(version)} is not a semver GRS JSON version`)
  return [Number(found[1]), Number(found[2]), Number(found[3])]
}

/** @purity pure */
export function minorAfter(version: string): string {
  const [major, minor] = partsOf(version)
  return `${major}.${minor + 1}.0`
}

/** @purity pure */
export function majorAfter(version: string): string {
  const [major] = partsOf(version)
  return `${major + 1}.0.0`
}

// Why: a smaller major is refused toward the converter (IMPS-2095); the 1.0.0 build has major 0 below it.
/** @purity pure */
export function majorBefore(version: string): string {
  const [major] = partsOf(version)
  if (major === 0) throw new Error(`no major comes before ${version}`)
  return `${major - 1}.99.0`
}

/** @purity pure */
export function comparedVersions(left: string, right: string): number {
  const [a, b] = [partsOf(left), partsOf(right)]
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}
