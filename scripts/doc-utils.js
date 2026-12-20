const { execFileSync } = require('child_process')
const { existsSync, readFileSync, writeFileSync } = require('fs')
const { join } = require('path')

const normalizeRepoUrl = (repository, homepage) => {
  const raw =
    typeof repository === 'string'
      ? repository
      : repository && typeof repository.url === 'string'
        ? repository.url
        : homepage || ''

  if (!raw) return ''
  if (raw.startsWith('github:')) {
    return `https://github.com/${raw.slice('github:'.length)}`
  }
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(raw)) {
    return `https://github.com/${raw}`
  }
  return raw
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@github\.com\//, 'https://github.com/')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/\.git$/, '')
}

const normalizeLicense = (pkg) => {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license && typeof pkg.license.type === 'string') {
    return pkg.license.type
  }
  if (Array.isArray(pkg.licenses) && pkg.licenses.length > 0) {
    return pkg.licenses.map((l) => l.type || l).join(', ')
  }
  return 'Unknown'
}

const collectPackageInfo = (rootDir, pkgNames) =>
  pkgNames
    .slice()
    .sort()
    .map((name) => {
      const pkgJsonPath = join(rootDir, 'node_modules', name, 'package.json')
      if (!existsSync(pkgJsonPath)) {
        return { name, repository: '', licenses: 'Unknown' }
      }
      const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'))
      return {
        name,
        repository: normalizeRepoUrl(pkg.repository, pkg.homepage),
        licenses: normalizeLicense(pkg)
      }
    })

const createItemTemplate = ({ name, repository, licenses }) =>
  repository
    ? `\n- [${name}](${repository}) - ${licenses} License`
    : `\n- ${name} - ${licenses} License`

const generateThirdPartyNotices = (
  rootDir,
  { dependencies = {}, devDependencies = {} },
  outputFile,
  depth = 2
) => {
  const prodList = collectPackageInfo(rootDir, Object.keys(dependencies))
  const devList = collectPackageInfo(rootDir, Object.keys(devDependencies))

  const content = `
${'#'.repeat(depth)} Acknowledgments

This project directly uses the following open-source packages:

${'#'.repeat(depth)}# Dependencies
${prodList.length ? prodList.map(createItemTemplate).join('') : '\n- None'}

${'#'.repeat(depth)}# Development Dependencies
${devList.length ? devList.map(createItemTemplate).join('') : '\n- None'}
`

  writeFileSync(outputFile, content, 'utf8')
}

const injectFileFencePosts = (markdown, baseDir) =>
  markdown.replace(
    /(<!--START_SECTION:file:([^\s>]+)-->)([\s\S]*?)(<!--END_SECTION:file:\2-->)/g,
    (_, startTag, relPath, _oldBody, endTag) => {
      const fileContent = readFileSync(join(baseDir, relPath), 'utf8')
      return `${startTag}\n${fileContent}\n${endTag}`
    }
  )

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const escapeMarkdownPipe = (str) => String(str).replace(/\|/g, '\\|')

const formatTypeNames = (typeObj) => {
  if (!typeObj || !Array.isArray(typeObj.names) || typeObj.names.length === 0) {
    return ''
  }
  return typeObj.names.map((n) => `<code>${escapeHtml(n)}</code>`).join(' | ')
}

const formatParamSignature = (params = []) =>
  params
    .filter((p) => p.name && !p.name.includes('.'))
    .map((p) => {
      const prefix = p.variable ? '...' : ''
      const base = `${prefix}${p.name}`
      return p.optional ? `[${base}]` : base
    })
    .join(', ')

const renderJsdocMarkdown = (rootDir, sourceFiles, headingDepth = 3) => {
  const jsdocBin = join(rootDir, 'node_modules', '.bin', 'jsdoc')
  const raw = execFileSync(jsdocBin, ['-X', ...sourceFiles], {
    cwd: rootDir,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024
  })
  const doclets = JSON.parse(raw).filter(
    (d) => d.kind === 'function' && !d.undocumented
  )

  const hTop = '#'.repeat(Math.max(1, headingDepth - 1))
  const hSub = '#'.repeat(headingDepth)

  const tableRows = doclets
    .map((fn) => {
      const sig = `${fn.name}(${formatParamSignature(fn.params)})`
      const ret =
        fn.returns && fn.returns[0] && fn.returns[0].type
          ? ` ⇒ ${formatTypeNames(fn.returns[0].type)}`
          : ''
      const desc = (fn.description || '')
        .split(/\n\n+/)
        .map((p) => `<p>${escapeHtml(p.trim())}</p>`)
        .join('\n')
      return `<tr>\n    <td><a href="#${fn.name}">${escapeHtml(sig)}</a>${ret}</td>\n    <td>${desc}\n</td>\n    </tr>`
    })
    .join('\n')

  const sections = doclets
    .map((fn) => {
      const sig = `${fn.name}(${formatParamSignature(fn.params)})`
      const retType =
        fn.returns && fn.returns[0] && fn.returns[0].type
          ? ` ⇒ ${escapeMarkdownPipe(formatTypeNames(fn.returns[0].type))}`
          : ''
      const lines = [
        `<a name="${fn.name}"></a>`,
        '',
        `${hSub} ${sig}${retType}`
      ]

      if (fn.description) {
        lines.push(fn.description.trim())
      }

      lines.push('', `**Kind**: ${fn.scope || 'global'} function  `)

      if (fn.returns && fn.returns.length > 0) {
        const ret = fn.returns[0]
        const typeStr = formatTypeNames(ret.type)
        const retDesc = ret.description ? ` ${ret.description.trim()}` : ''
        lines.push(`**Returns**: ${typeStr}${retDesc}  `)
      }

      if (fn.exceptions && fn.exceptions.length > 0) {
        lines.push('**Throws**:', '')
        for (const ex of fn.exceptions) {
          const exType = formatTypeNames(ex.type)
          const exDesc = ex.description ? ` ${ex.description.trim()}` : ''
          lines.push(`- ${exType}${exDesc}`)
        }
        lines.push('')
      }

      if (fn.tags && fn.tags.length > 0) {
        for (const tag of fn.tags) {
          const label = tag.title.charAt(0).toUpperCase() + tag.title.slice(1)
          lines.push(`**${label}**: ${tag.text}  `)
        }
      }

      if (fn.params && fn.params.length > 0) {
        const hasDefaults = fn.params.some((p) => p.defaultvalue !== undefined)
        lines.push('')
        if (hasDefaults) {
          lines.push('| Param | Type | Default | Description |')
          lines.push('| --- | --- | --- | --- |')
        } else {
          lines.push('| Param | Type | Description |')
          lines.push('| --- | --- | --- |')
        }
        for (const p of fn.params) {
          const prefix = p.variable ? '...' : ''
          const name = p.optional ? `[${prefix}${p.name}]` : `${prefix}${p.name}`
          const typeStr = escapeMarkdownPipe(formatTypeNames(p.type))
          const desc = (p.description || '').replace(/\n/g, ' ').trim()
          if (hasDefaults) {
            const def =
              p.defaultvalue !== undefined
                ? `<code>${escapeHtml(p.defaultvalue)}</code>`
                : ''
            lines.push(`| ${name} | ${typeStr} | ${def} | ${desc} |`)
          } else {
            lines.push(`| ${name} | ${typeStr} | ${desc} |`)
          }
        }
      }

      if (fn.examples && fn.examples.length > 0) {
        lines.push('')
        for (const example of fn.examples) {
          lines.push('**Example**  ', '```js', example.trim(), '```')
        }
      }

      return lines.join('\n')
    })
    .join('\n')

  return `${hTop} API

${hSub} Functions

<table>
  <thead>
    <tr>
      <th>Global</th><th>Description</th>
    </tr>
  </thead>
  <tbody>
${tableRows}
</tbody>
</table>

${sections}`
}

const injectJsdocSection = (
  markdown,
  rootDir,
  sourceFiles,
  { headingDepth = 3 } = {}
) =>
  markdown.replace(
    /(<!--START_SECTION:jsdoc-->)([\s\S]*?)(<!--END_SECTION:jsdoc-->)/g,
    (_, startTag, _oldBody, endTag) => {
      const rendered = renderJsdocMarkdown(rootDir, sourceFiles, headingDepth)
      return `${startTag}\n${rendered}\n${endTag}`
    }
  )

const slugify = (text) =>
  text
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '')
    .replace(/&gt;/g, '')
    .replace(/&amp;/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')

const insertToc = (markdown) => {
  const tocStart = markdown.indexOf('<!-- toc -->')
  const tocEnd = markdown.indexOf('<!-- tocstop -->')
  if (tocStart === -1 || tocEnd === -1 || tocEnd < tocStart) {
    return markdown
  }

  const afterToc = markdown.slice(tocEnd + '<!-- tocstop -->'.length)
  const lines = afterToc.split('\n')
  const headings = []
  let inFence = false

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const match = line.match(/^(#{2,6})\s+(.+?)\s*$/)
    if (match) {
      const level = match[1].length
      const rawTitle = match[2].replace(/\s+#+\s*$/, '').trim()
      const displayTitle = rawTitle.replace(/<[^>]+>/g, '')
      headings.push({ level, displayTitle })
    }
  }

  if (headings.length === 0) return markdown

  const minLevel = Math.min(...headings.map((h) => h.level))
  const seen = new Map()
  const bullets = ['-', '*', '+']

  const tocLines = headings.map(({ level, displayTitle }) => {
    const depth = level - minLevel
    const baseSlug = slugify(displayTitle)
    const count = seen.get(baseSlug) || 0
    seen.set(baseSlug, count + 1)
    const slug = count === 0 ? baseSlug : `${baseSlug}-${count}`
    const bullet = bullets[Math.min(depth, bullets.length - 1)]
    return `${'  '.repeat(depth)}${bullet} [${displayTitle}](#${slug})`
  })

  return (
    markdown.slice(0, tocStart + '<!-- toc -->'.length) +
    '\n\n' +
    tocLines.join('\n') +
    '\n\n' +
    markdown.slice(tocEnd)
  )
}

module.exports = {
  generateThirdPartyNotices,
  injectFileFencePosts,
  injectJsdocSection,
  insertToc
}
