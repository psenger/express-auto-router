const { mkdirSync, readdirSync, readFileSync, writeFileSync } = require('fs')
const { dirname, join } = require('path')

const {
  generateThirdPartyNotices,
  injectFileFencePosts,
  injectJsdocSection,
  insertToc
} = require('./doc-utils')
const StringReplacer = require('./string-replacer')
const {
  devDependencies,
  dependencies,
  version,
  description,
  homepage
} = require('../package.json')

const PATHS = {
  root: join(__dirname, '..'),
  thirdPartyNotice: join(__dirname, '..', 'THIRD_PARTY_NOTICES.md'),
  readmeDraft: join(__dirname, '..', '.README.md'),
  readme: join(__dirname, '..', 'docs', 'README.md'),
  srcDir: join(__dirname, '..', 'src')
}

const getSourceFiles = () =>
  readdirSync(PATHS.srcDir)
    .filter((f) => f.endsWith('.js'))
    .sort()
    .map((f) => join(PATHS.srcDir, f))

const generateReadme = () => {
  const draft = readFileSync(PATHS.readmeDraft, 'utf8')
  const withFiles = injectFileFencePosts(draft, PATHS.root)
  const withJsdoc = injectJsdocSection(withFiles, PATHS.root, getSourceFiles(), {
    headingDepth: 3
  })

  const stripped = new StringReplacer(withJsdoc)
    .replace(/<!-- pkg.homepage -->/, homepage)
    .replace(/<!-- pkg.description -->/, description)
    .replace(/<!-- pkg.version -->/, version)
    .replace(/\(\.\/docs\/assets\//g, '(./assets/')
    .replace(
      /<!--START_SECTION:file:HOWITWORKS\.md-->[\s\S]*?<!--END_SECTION:file:HOWITWORKS\.md-->/g,
      ''
    )
    .replace(
      /<!--START_SECTION:file:USAGE\.md-->[\s\S]*?<!--END_SECTION:file:USAGE\.md-->/g,
      ''
    )
    .toString()

  const updatedMarkdown = insertToc(stripped)

  mkdirSync(dirname(PATHS.readme), { recursive: true })
  writeFileSync(PATHS.readme, updatedMarkdown, 'utf8')
}

const run = async () => {
  generateThirdPartyNotices(
    PATHS.root,
    { dependencies, devDependencies },
    PATHS.thirdPartyNotice
  )
  generateReadme()
}

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error)
    process.exit(1)
  })
