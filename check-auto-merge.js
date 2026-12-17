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

// Each dependency is judged on its own: the last rule that matches it says how
// big its update may be, and the pull request merges only when every
// dependency is within its own rule. A rule for one dependency never decides
// for another in the same group.
//
// A dependency without a known update type (Dependabot does not always say,
// and fetch-metadata cannot always work it out), or without a matching rule,
// stops the merge: a pull request that cannot be judged waits for a person.
//
// Returns { shouldMerge, matchedRule }: matchedRule is the rule that stopped the
// merge, or on a merge the last dependency's rule (null when no rule was reached).
function checkAutoMerge({ config, updatedDependencies, packageEcosystem }) {
  if (!Array.isArray(updatedDependencies) || updatedDependencies.length === 0) {
    console.log("No updated dependencies, merge: false")
    return { shouldMerge: false, matchedRule: null }
  }

  let matchedRule = null
  for (const dependency of updatedDependencies) {
    const name = dependency?.dependencyName
    const actualLevel = updateTypeLevels[dependency?.updateType]
    if (!actualLevel) {
      console.log(`${name ?? "(unnamed)"}: unknown update type, merge: false`)
      return { shouldMerge: false, matchedRule: null }
    }

    const rule = lastMatchingRule(config, name, packageEcosystem)
    matchedRule = rule
    if (!rule) {
      console.log(`${name}: no rule matches, merge: false`)
      return { shouldMerge: false, matchedRule: null }
    }

    const allowedLevel = semverLevels[rule["update-type"]] || 0
    const allowed = actualLevel <= allowedLevel
    console.log(
      `${name}: ${dependency.updateType}, rule ${JSON.stringify(rule)}, merge: ${allowed}`,
    )
    if (!allowed) return { shouldMerge: false, matchedRule: rule }
  }

  return { shouldMerge: true, matchedRule }
}

function lastMatchingRule(config, dependencyName, packageEcosystem) {
  let matched = null
  for (const rule of config) {
    if (rule["dependency-name"] && rule["dependency-name"] !== dependencyName) continue
    if (rule["package-ecosystem"] && rule["package-ecosystem"] !== packageEcosystem) continue
    matched = rule
  }
  return matched
}

module.exports = { checkAutoMerge }
