import type { ExtractedPage } from '../types'

const UNSUPPORTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'edge://',
  'about:',
  'devtools://',
  'https://chrome.google.com/webstore',
  'https://chromewebstore.google.com',
]

export function isUnsupportedUrl(url?: string): boolean {
  if (!url) return true
  return UNSUPPORTED_PREFIXES.some((prefix) => url.startsWith(prefix))
}

/**
 * Injected into the active tab via chrome.scripting.executeScript.
 * Must be completely self-contained (no external closures).
 */
function extractFromDom(): ExtractedPage {
  const removeSelectors = [
    'script',
    'style',
    'noscript',
    'svg',
    'nav',
    'footer',
    'header',
    'aside',
    '[role="navigation"]',
    '[role="banner"]',
    '[role="contentinfo"]',
    '[aria-hidden="true"]',
    '.ad',
    '.ads',
    '.advertisement',
    '.cookie-banner',
    '.sidebar',
  ]

  const metaDesc =
    document.querySelector('meta[name="description"]')?.getAttribute('content') ||
    document.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
    ''

  const selectedText = window.getSelection()?.toString().trim() || ''

  const rootCandidate =
    document.querySelector('article') ||
    document.querySelector('main') ||
    document.querySelector('[role="main"]') ||
    document.querySelector('.markdown-body') ||
    document.body

  let content = ''
  if (rootCandidate) {
    const clone = rootCandidate.cloneNode(true) as HTMLElement
    clone.querySelectorAll(removeSelectors.join(',')).forEach((el) => el.remove())
    content = (clone.innerText || clone.textContent || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  return {
    title: document.title.trim() || 'Untitled page',
    url: window.location.href,
    description: metaDesc.trim(),
    content: content.slice(0, 100000),
    selectedText,
    capturedAt: new Date().toISOString(),
  }
}

export async function captureActiveTab(): Promise<ExtractedPage> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) {
    throw new Error('No active tab found. Switch to a webpage and try again.')
  }
  if (!tab.url) {
    throw new Error(
      'Cannot read the active tab URL. Click the WebMind toolbar icon while on a normal webpage (http/https), then click Refresh Page Context.',
    )
  }
  if (isUnsupportedUrl(tab.url)) {
    throw new Error(
      `This page cannot be captured (${tab.url.split('/')[0]}// internal page). Open a regular website and try again.`,
    )
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: extractFromDom,
  })

  const extracted = results?.[0]?.result as ExtractedPage | undefined
  if (!extracted) {
    throw new Error('Could not extract readable content from this page.')
  }

  if (!extracted.content && !extracted.selectedText) {
    throw new Error('This page appears to be empty or has no readable text.')
  }

  return extracted
}
