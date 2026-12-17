const semverLevels = {
  "semver-patch": 1,
  "semver-minor": 2,
  "semver-major": 3,
}
const updateTypeLevels = {
  "version-update:semver-patch": 1,
  "version-update:semver-minor": 2,
  "version-update:semver-major": 3,
}

// The highest update level among the pull request's dependencies, or null when
// there are none or any of them has no known update type (Dependabot does not
// always say, and fetch-metadata cannot always work it out). A pull request
// that cannot be judged is never merged: it waits for a person.
function highestLevel(updatedDependencies) {
  if (!Array.isArray(updatedDependencies) || updatedDependencies.length === 0) return null

  let highest = 0
  for (const dependency of updatedDependencies) {
    const level = updateTypeLevels[dependency?.updateType]
    if (!level) return null
    highest = Math.max(highest, level)
  }
  return highest
}

function checkAutoMerge({ config, updatedDependencies, packageEcosystem }) {
  const actualLevel = highestLevel(updatedDependencies)
  if (actualLevel === null) {
    const unknown = (updatedDependencies ?? [])
      .filter((dependency) => !updateTypeLevels[dependency?.updateType])
      .map((dependency) => dependency?.dependencyName ?? "(unnamed)")
    console.log(
      `Unknown update type for ${unknown.length ? unknown.join(", ") : "every dependency"}, merge: false`,
    )
    return { shouldMerge: false, matchedRule: null }
  }

  const dependencyNames = updatedDependencies.map((dependency) => dependency.dependencyName)
  let shouldMerge = false
  let matchedRule = null

  for (const rule of config) {
    let matches = true
    if (rule["dependency-name"] && !dependencyNames.includes(rule["dependency-name"])) {
      matches = false
    }
    if (rule["package-ecosystem"] && rule["package-ecosystem"] !== packageEcosystem) {
      matches = false
    }

    if (!matches) continue

    const allowedLevel = semverLevels[rule["update-type"]] || 0
    shouldMerge = actualLevel <= allowedLevel
    matchedRule = rule
    console.log(
      `Matches: ${JSON.stringify(rule)}, highest update level ${actualLevel}, allowed ${allowedLevel}, merge: ${shouldMerge}`,
    )
  }

  return { shouldMerge, matchedRule }
}

module.exports = { checkAutoMerge }
