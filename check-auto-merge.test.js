const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { checkAutoMerge } = require("./check-auto-merge")

// fetch-metadata's updated-dependencies-json, with the same update type for each name.
const deps = (updateType, ...names) =>
  names.map((dependencyName) => ({ dependencyName, updateType }))

describe("checkAutoMerge", () => {
  it("matches a catch-all rule", () => {
    const config = [{ "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-patch", "nokogiri"),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, true)
  })

  it("rejects updates above the allowed level", () => {
    const config = [{ "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-major", "nokogiri"),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
  })

  it("later rules override earlier rules", () => {
    const config = [
      { "update-type": "semver-minor" },
      { "dependency-name": "rails", "update-type": "semver-patch" },
    ]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-minor", "rails"),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
    assert.deepEqual(result.matchedRule, {
      "dependency-name": "rails",
      "update-type": "semver-patch",
    })
  })

  it("specific rules do not affect other dependencies", () => {
    const config = [
      { "update-type": "semver-minor" },
      { "dependency-name": "rails", "update-type": "semver-patch" },
    ]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-minor", "nokogiri"),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, true)
  })

  it("filters by package-ecosystem", () => {
    const config = [{ "package-ecosystem": "npm_and_yarn", "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-patch", "lodash"),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
  })

  it("matches when package-ecosystem matches", () => {
    const config = [{ "package-ecosystem": "npm_and_yarn", "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-patch", "lodash"),
      packageEcosystem: "npm_and_yarn",
    })
    assert.equal(result.shouldMerge, true)
  })

  it("returns shouldMerge false when no rules match", () => {
    const config = [{ "dependency-name": "rails", "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps("version-update:semver-patch", "nokogiri"),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
    assert.equal(result.matchedRule, null)
  })

  it("does not merge a dependency no rule matches, even when another in its pull request has a rule", () => {
    const config = [{ "dependency-name": "rails", "update-type": "semver-patch" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps(
        "version-update:semver-patch",
        "activesupport",
        "rails",
        "railties",
      ),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
  })

  it("merges a Rails patch, whose pull request also updates the other Rails gems", () => {
    const config = [
      { "update-type": "semver-minor" },
      { "dependency-name": "rails", "update-type": "semver-patch" },
    ]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps(
        "version-update:semver-patch",
        "activesupport",
        "rails",
        "railties",
      ),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, true)
  })

  it("does not merge a Rails minor, though the other Rails gems are within the catch-all rule", () => {
    const config = [
      { "update-type": "semver-minor" },
      { "dependency-name": "rails", "update-type": "semver-patch" },
    ]
    const result = checkAutoMerge({
      config,
      updatedDependencies: deps(
        "version-update:semver-minor",
        "activesupport",
        "rails",
        "railties",
      ),
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
    assert.deepEqual(result.matchedRule, {
      "dependency-name": "rails",
      "update-type": "semver-patch",
    })
  })

  it("does not merge another dependency's major because a rule allows majors for rails", () => {
    const config = [
      { "update-type": "semver-patch" },
      { "dependency-name": "rails", "update-type": "semver-major" },
    ]
    const result = checkAutoMerge({
      config,
      updatedDependencies: [
        { dependencyName: "rails", updateType: "version-update:semver-patch" },
        { dependencyName: "nokogiri", updateType: "version-update:semver-major" },
      ],
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, false)
  })

  it("merges a group where each dependency is within its own rule", () => {
    const config = [
      { "update-type": "semver-minor" },
      { "dependency-name": "rails", "update-type": "semver-patch" },
    ]
    const result = checkAutoMerge({
      config,
      updatedDependencies: [
        { dependencyName: "rails", updateType: "version-update:semver-patch" },
        { dependencyName: "nokogiri", updateType: "version-update:semver-minor" },
      ],
      packageEcosystem: "bundler",
    })
    assert.equal(result.shouldMerge, true)
  })

  it("does not merge a group with one update above the allowed level", () => {
    const config = [{ "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: [
        { dependencyName: "cross-spawn", updateType: "version-update:semver-minor" },
        { dependencyName: "i18next", updateType: "version-update:semver-major" },
      ],
      packageEcosystem: "npm_and_yarn",
    })
    assert.equal(result.shouldMerge, false)
  })

  it("merges a group whose updates are all within the allowed level", () => {
    const config = [{ "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: [
        { dependencyName: "cross-spawn", updateType: "version-update:semver-minor" },
        { dependencyName: "minimatch", updateType: "version-update:semver-patch" },
      ],
      packageEcosystem: "npm_and_yarn",
    })
    assert.equal(result.shouldMerge, true)
  })

  it("never merges when no dependency has an update type (abtion/adonisjs-template#536)", () => {
    const config = [{ "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: [
        { dependencyName: "i18next", updateType: "" },
        { dependencyName: "cross-spawn", updateType: "" },
      ],
      packageEcosystem: "npm_and_yarn",
    })
    assert.equal(result.shouldMerge, false)
    assert.equal(result.matchedRule, null)
  })

  it("never merges when one dependency of a group has no update type", () => {
    const config = [{ "update-type": "semver-minor" }]
    const result = checkAutoMerge({
      config,
      updatedDependencies: [
        { dependencyName: "i18next", updateType: null },
        { dependencyName: "cross-spawn", updateType: "version-update:semver-patch" },
      ],
      packageEcosystem: "npm_and_yarn",
    })
    assert.equal(result.shouldMerge, false)
  })

  it("never merges when there are no updated dependencies", () => {
    const config = [{ "update-type": "semver-minor" }]
    for (const updatedDependencies of [[], undefined, null]) {
      const result = checkAutoMerge({
        config,
        updatedDependencies,
        packageEcosystem: "npm_and_yarn",
      })
      assert.equal(result.shouldMerge, false)
    }
  })
})
