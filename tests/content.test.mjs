import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const contentSource = await readFile(new URL('../src/content.js', import.meta.url), 'utf8');
const configSource = await readFile(new URL('../src/config.js', import.meta.url), 'utf8');

function classListFor(node) {
  return {
    add(...names) {
      node.className = [...new Set(`${node.className} ${names.join(' ')}`.trim().split(/\s+/))].join(' ');
    },
    remove(...names) {
      node.className = node.className.split(/\s+/).filter((name) => name && !names.includes(name)).join(' ');
    },
    contains(name) {
      return node.className.split(/\s+/).includes(name);
    },
  };
}

function element(tagName) {
  const node = {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    className: '',
    style: {},
    children: [],
    textContent: '',
    parentNode: null,
    appendChild(child) {
      child.parentNode = node;
      node.children.push(child);
    },
    removeChild(child) {
      node.children = node.children.filter((candidate) => candidate !== child);
      child.parentNode = null;
    },
    addEventListener(type, listener) {
      node.listeners[type] = listener;
    },
    click() {
      node.listeners.click?.({ preventDefault() {}, stopPropagation() {} });
    },
    contains(candidate) {
      return node.children.some((child) => child === candidate || child.contains?.(candidate));
    },
    setAttribute(name, value) {
      node.attributes[name] = { value };
    },
    getAttribute(name) {
      return node.attributes[name]?.value ?? null;
    },
    removeAttribute(name) {
      delete node.attributes[name];
    },
    attributes: {},
    listeners: {},
  };
  node.classList = classListFor(node);
  return node;
}

function matchesFixture(node, selector) {
  if (selector.includes(' > ')) {
    var parts = selector.split(' > ');
    return matchesFixture(node, parts[1]) && node.parentNode && matchesFixture(node.parentNode, parts[0]);
  }
  var not = selector.match(/:not\(\[([^=\]]+)="([^"]*)"\]\)/);
  if (not && node.getAttribute(not[1]) === not[2]) return false;
  var plain = selector.replace(/:not\([^)]*\)/g, '');
  var tag = plain.match(/^[a-z]+/i);
  if (tag && node.tagName !== tag[0].toUpperCase()) return false;
  var classes = plain.match(/\.[\w-]+/g) || [];
  if (classes.some((name) => !node.classList.contains(name.slice(1)))) return false;
  var attributes = plain.matchAll(/\[([^\]^*=]+)(?:([*^]?=)"([^"]*)")?\]/g);
  for (const [, name, operator, value] of attributes) {
    var actual = node.getAttribute(name);
    if (actual === null) return false;
    if (operator === '=' && actual !== value) return false;
    if (operator === '^=' && !actual.startsWith(value)) return false;
    if (operator === '*=' && !actual.includes(value)) return false;
  }
  return true;
}

function configuredFixtureTiles(nodes) {
  const context = {};
  vm.runInNewContext(configSource, context);
  const candidateSet = new Set();
  context.TN_CONFIG.tileSelectors.forEach((selector) => nodes.forEach((node) => {
    if (matchesFixture(node, selector)) candidateSet.add(node);
  }));
  const candidates = Array.from(candidateSet);
  return candidates.filter((tile) => !candidates.some((parent) => parent !== tile && parent.contains(tile)));
}

function contentHarness({ hydrated, pageType = 'search', state = 'us', madeInCanada = true, madeInUSA = false, sponsored = false }) {
  let titlesReady = hydrated;
  let title = 'Amazon Basics Cast Iron Skillet';
  let brand = '';
  let mutationCallback;
  let messageListener;
  let reports = 0;
  let classifications = 0;
  let nestedReady = false;
  const tile = element('div');
  const nested = element('div');
  const inserted = [];
  const resultsRoot = { parentNode: { insertBefore(node) { inserted.push(node); } } };

  if (pageType === 'nested') tile.appendChild(nested);
  tile.setAttribute('data-asin', 'B000000001');

  tile.querySelector = (selector) => {
    if ((pageType === 'search' || pageType === 'nested' || pageType === 'dynamic-nested') &&
        (selector === 'h2 a span' || selector === 'h2 span' || selector === 'h2')) {
      return titlesReady ? { textContent: title } : null;
    }
    if (pageType === 'search-live') {
      if (selector === '[data-cy="title-recipe"] a h2 span' || selector === '[data-cy="title-recipe"] a h2' || selector === 'h2.a-text-normal span') {
        return titlesReady ? { textContent: title } : null;
      }
      if (selector === 'h2 span' || selector === 'h2' || selector === 'h2.a-size-mini span' || selector === '.s-line-clamp-1') {
        return { textContent: brand || 'Kamik' };
      }
    }
    if ((pageType === 'best-sellers' || pageType === 'sponsored-section' || pageType === 'homepage' || pageType === 'homepage-live' || pageType === 'deals' || pageType === 'category-carousel' || pageType === 'generic-asin') &&
        selector === 'a.a-link-normal[href*="/dp/"]:not([aria-hidden="true"])') {
      return titlesReady ? { textContent: title } : null;
    }
    if (pageType === 'deals-live' && selector === '[data-testid="product-card-link"]') {
      return { textContent: '' };
    }
    if (pageType === 'deals-live' && selector === 'p[id^="title-"]') {
      return titlesReady ? { textContent: title } : null;
    }
    if (pageType === 'category' && selector === '.octopus-pc-asin-title') {
      return titlesReady ? { textContent: title } : null;
    }
    if (selector === '.s-line-clamp-1') return brand ? { textContent: brand } : null;
    if (selector === '.tn-overlay') {
      return tile.children.find((child) => child.classList.contains('tn-overlay')) ?? null;
    }
    if (selector === '.tn-reveal') {
      return tile.children.find((child) => child.classList.contains('tn-overlay'))?.children.find((child) => child.classList.contains('tn-reveal')) ?? null;
    }
    if (selector === '.tn-badge') {
      return tile.children.find((child) => child.classList.contains('tn-badge')) ?? null;
    }
    if (selector === '.puis-sponsored-label-text, [class*="ad-feedback-text"]') return sponsored ? element('span') : null;
    return null;
  };
  nested.querySelector = tile.querySelector;

  const context = {
    console: { log() {} },
    TNDetector: {
      init() {},
      classify(brandText, titleText) {
        classifications++;
        context.lastClassify = { brand: brandText, title: titleText };
        return state === 'canadian'
          ? { state: 'canadian', madeInCanada, name: 'Test Canada', tags: [] }
          : state === 'us' ? { state: 'us', madeInUSA, name: 'Test USA' } : null;
      },
    },
    document: {
      readyState: 'complete',
      body: {},
      querySelectorAll(selector) {
        if (pageType === 'dynamic-nested') {
          if (selector === 'div[data-a-card-type="product"]') return nestedReady ? [nested] : [];
          if (selector === 'div[data-component-type="s-search-result"]') return [tile];
          return [];
        }
        if (pageType === 'search-live') {
          return selector === 'div[data-component-type="s-search-result"]' ? [tile] : [];
        }
        if (pageType === 'nested') {
          if (selector === 'div[data-a-card-type="product"]') return [tile];
          if (selector === '[data-csa-c-item-type="asin"][data-csa-c-type="item"][data-csa-c-owner="Homepage"]') return [tile, nested];
          return [];
        }
        if (!titlesReady) return [];
        var tileSelector = pageType === 'best-sellers'
          ? 'div[id^="gridItemRoot"]'
          : pageType === 'sponsored-section'
            ? 'div[id^="CardInstance"].sb-video-creative'
            : pageType === 'category'
              ? 'li.octopus-pc-item'
              : pageType === 'homepage'
                ? 'div[data-a-card-type="product"]'
                : pageType === 'homepage-live'
                  ? '[data-csa-c-item-type="asin"][data-csa-c-type="item"][data-csa-c-owner="Homepage"]'
                  : pageType === 'deals'
                    ? 'div[data-testid="deal-card"]'
                    : pageType === 'deals-live'
                      ? '[data-testid="product-card"][data-csa-c-owner="DealsX"]'
                      : pageType === 'category-carousel'
                        ? '.acsProductBlockV1[data-asin]:not([data-asin=""])'
                        : pageType === 'generic-asin'
                          ? 'div[data-asin][data-index]:not([data-asin=""])'
                          : 'div[data-component-type="s-search-result"]';
        return selector === tileSelector ? [tile] : [];
      },
      querySelector(selector) {
        if (selector === '[data-tn-toolbar]') return inserted.find((node) => node.getAttribute('data-tn-toolbar')) ?? null;
        if (selector === '.s-main-slot.s-result-list') return resultsRoot;
        return null;
      },
      createElement: element,
      addEventListener() {},
    },
    chrome: {
      runtime: {
        sendMessage(message) { reports += 1; context.lastCounts = message.counts; },
        onMessage: { addListener(listener) { messageListener = listener; } },
      },
    },
    MutationObserver: class {
      constructor(callback) { mutationCallback = callback; }
      observe() {}
    },
    getComputedStyle() { return { position: 'static' }; },
    setTimeout,
  };

  vm.runInNewContext(configSource, context);
  vm.runInNewContext(contentSource, context);

  return {
    hydrate() { titlesReady = true; },
    mutate(addedNodes) { mutationCallback([{ addedNodes }]); },
    overlay() { return tile.querySelector('.tn-overlay'); },
    badge() { return tile.querySelector('.tn-badge'); },
    processed() { return tile.getAttribute('data-tn-done'); },
    reports() { return reports; },
    counts() { return context.lastCounts; },
    classifications() { return classifications; },
    lastClassify() { return context.lastClassify; },
    toolbar() { return inserted[0] ?? null; },
    setMode(mode) { messageListener({ type: 'tn-set-mode', mode }, null, function () {}); },
    setProduct(next) {
      title = next.title ?? title;
      brand = next.brand ?? brand;
      if (next.asin) tile.setAttribute('data-asin', next.asin);
    },
    wrapCard() { nested.appendChild(tile); nestedReady = true; },
    reveal() { tile.querySelector('.tn-reveal')?.click(); },
    removeBadge() { const badge = tile.querySelector('.tn-badge'); if (badge) tile.removeChild(badge); },
    removeOverlay() { const overlay = tile.querySelector('.tn-overlay'); if (overlay) tile.removeChild(overlay); },
    nested,
    tile,
  };
}

test('rescans when Amazon hydrates a result with text', async () => {
  const page = contentHarness({ hydrated: false });

  page.hydrate();
  page.mutate([{ nodeType: 3 }]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(page.reports(), 2);
  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('processes result tiles found by the configured selectors', () => {
  const page = contentHarness({ hydrated: true });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('reads the current Amazon search title instead of the brand h2', () => {
  const page = contentHarness({
    hydrated: true,
    pageType: 'search-live',
    state: 'canadian',
  });

  assert.equal(page.processed(), '1');
  assert.equal(page.lastClassify().brand, 'Kamik');
  assert.equal(page.lastClassify().title, 'Amazon Basics Cast Iron Skillet');
  assert.equal(page.tile.classList.contains('tn-canadian'), true);
});

test('processes Amazon Best Sellers product cards', () => {
  const page = contentHarness({ hydrated: true, pageType: 'best-sellers' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('processes Amazon category product cards', () => {
  const page = contentHarness({ hydrated: true, pageType: 'category' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('processes Amazon homepage product cards', () => {
  const page = contentHarness({ hydrated: true, pageType: 'homepage' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('processes Amazon Deals product cards', () => {
  const page = contentHarness({ hydrated: true, pageType: 'deals' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('processes observed DealsX product cards through their populated p title', () => {
  const page = contentHarness({ hydrated: true, pageType: 'deals-live' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('processes observed category carousel product cards', () => {
  const page = contentHarness({ hydrated: true, pageType: 'category-carousel' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('does not process generic data-asin/index nodes', () => {
  const page = contentHarness({ hydrated: true, pageType: 'generic-asin' });

  assert.equal(page.processed(), null);
  assert.equal(page.tile.classList.contains('tn-frost'), false);
});

test('processes Amazon homepage ASIN wrapper cards', () => {
  const page = contentHarness({ hydrated: true, pageType: 'homepage-live' });

  assert.equal(page.processed(), '1');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});

test('configured selectors match product cards but not promos, and keep nested cards canonical', () => {
  const home = element('div');
  home.setAttribute('data-a-card-type', 'product');
  const liveHome = element('div');
  liveHome.setAttribute('data-csa-c-item-id', 'amzn1.asin.B09NVBW6T5:home');
  liveHome.setAttribute('data-csa-c-item-type', 'asin');
  liveHome.setAttribute('data-csa-c-owner', 'Homepage');
  liveHome.setAttribute('data-csa-c-type', 'item');
  const otherOwnerAsin = element('div');
  otherOwnerAsin.setAttribute('data-csa-c-item-id', 'amzn1.asin.B000000000:recommendation');
  otherOwnerAsin.setAttribute('data-csa-c-item-type', 'asin');
  otherOwnerAsin.setAttribute('data-csa-c-owner', 'Recommendation');
  otherOwnerAsin.setAttribute('data-csa-c-type', 'item');
  const deal = element('div');
  deal.setAttribute('data-testid', 'deal-card');
  const dealsX = element('div');
  dealsX.setAttribute('data-testid', 'product-card');
  dealsX.setAttribute('data-csa-c-owner', 'DealsX');
  dealsX.setAttribute('data-csa-c-item-type', 'deal');
  dealsX.setAttribute('data-csa-c-type', 'item');
  const otherDealOwner = element('div');
  otherDealOwner.setAttribute('data-testid', 'product-card');
  otherDealOwner.setAttribute('data-csa-c-owner', 'Recommendation');
  const carousel = element('div');
  carousel.className = 'acsProductBlockV1';
  carousel.setAttribute('data-asin', 'B012345678');
  carousel.setAttribute('data-default-order', '4');
  const blankCarousel = element('div');
  blankCarousel.className = 'acsProductBlockV1';
  blankCarousel.setAttribute('data-asin', '');
  const genericAsin = element('div');
  genericAsin.setAttribute('data-asin', 'B012345678');
  genericAsin.setAttribute('data-index', '4');
  const bestsellersHub = element('div');
  bestsellersHub.setAttribute('data-asin', 'B0FJN3BTPV');
  const bestsellersHubItem = element('li');
  bestsellersHubItem.className = 'a-carousel-card';
  bestsellersHubItem.appendChild(bestsellersHub);
  const promo = element('div');
  promo.setAttribute('data-a-card-type', 'promo');
  const outer = element('div');
  outer.setAttribute('data-a-card-type', 'product');
  outer.setAttribute('data-csa-c-item-type', 'asin');
  outer.setAttribute('data-csa-c-owner', 'Homepage');
  outer.setAttribute('data-csa-c-type', 'item');
  const nested = element('div');
  nested.setAttribute('data-testid', 'deal-card');
  outer.appendChild(nested);

  const matched = configuredFixtureTiles([home, liveHome, otherOwnerAsin, deal, dealsX, otherDealOwner, carousel, blankCarousel, genericAsin, promo, outer, nested, bestsellersHub, bestsellersHubItem]);

  assert.equal(matched.length, 7);
  assert.ok(matched.includes(bestsellersHub));
  assert.ok(matched.includes(home));
  assert.ok(matched.includes(liveHome));
  assert.ok(matched.includes(deal));
  assert.ok(matched.includes(dealsX));
  assert.ok(matched.includes(carousel));
  assert.ok(matched.includes(outer));
  assert.equal(matched.includes(promo), false);
  assert.equal(matched.includes(otherOwnerAsin), false);
  assert.equal(matched.includes(otherDealOwner), false);
  assert.equal(matched.includes(blankCarousel), false);
  assert.equal(matched.includes(genericAsin), false);
  assert.equal(matched.includes(nested), false);
});

test('processes only the outer card when product selectors overlap or nest', () => {
  const page = contentHarness({ hydrated: true, pageType: 'nested' });

  assert.equal(page.processed(), '1');
  assert.equal(page.nested.getAttribute('data-tn-done'), null);
});

test('clears state from a card that becomes nested inside a matching wrapper', async () => {
  const page = contentHarness({ hydrated: true, pageType: 'dynamic-nested' });
  assert.equal(page.tile.classList.contains('tn-frost'), true);

  page.wrapCard();
  page.mutate([page.nested]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(page.tile.classList.contains('tn-frost'), false);
});

test('adds a red X marker to American frost', () => {
  const page = contentHarness({ hydrated: true });
  const overlay = page.overlay();

  assert.ok(overlay.children.some((child) => child.classList.contains('tn-us-x')));
});

test('uses one American-owned reveal control without an overlapping US badge', () => {
  const page = contentHarness({ hydrated: true, state: 'us' });

  assert.equal(page.badge(), null);
  assert.equal(page.overlay().children.filter((child) => child.classList.contains('tn-reveal')).length, 1);
  assert.equal(page.overlay().children.find((child) => child.classList.contains('tn-reveal')).textContent, 'American-owned · Reveal');
});

test('uses the made-in-USA wording in its single reveal control', () => {
  const page = contentHarness({ hydrated: true, state: 'us', madeInUSA: true });

  assert.equal(page.badge(), null);
  assert.equal(page.overlay().children.find((child) => child.classList.contains('tn-reveal')).textContent, 'Made in USA · Reveal');
});

test('adds a filled-state maple leaf marker to made-in-Canada cards', () => {
  const page = contentHarness({ hydrated: true, state: 'canadian', madeInCanada: true });
  const badge = page.badge();
  const leaf = badge.children.find((child) => child.classList.contains('tn-maple'));

  assert.equal(badge.classList.contains('tn-made'), true);
  assert.equal(leaf.textContent, '🍁');
  assert.equal(badge.children[1].textContent, 'Made in Canada');
});

test('adds an outlined-state maple leaf marker to Canadian-owned cards', () => {
  const page = contentHarness({ hydrated: true, state: 'canadian', madeInCanada: false });
  const badge = page.badge();
  const leaf = badge.children.find((child) => child.classList.contains('tn-maple'));

  assert.equal(badge.classList.contains('tn-owned'), true);
  assert.equal(leaf.textContent, '🍁');
  assert.equal(badge.children[1].textContent, 'Canadian-owned · Made elsewhere');
});

test('labels sponsored Canadian cards without frosting them', () => {
  const page = contentHarness({ hydrated: true, state: 'canadian', sponsored: true });

  assert.equal(page.overlay(), null);
  assert.equal(page.badge().children[1].textContent, 'Made in Canada');
  assert.equal(page.tile.classList.contains('tn-frost'), false);
});

test('classifies sponsored brand sections by origin', () => {
  const page = contentHarness({ hydrated: true, pageType: 'sponsored-section', state: 'canadian', sponsored: true });

  assert.equal(page.processed(), '1');
  assert.equal(page.badge().children[1].textContent, 'Made in Canada');
  assert.equal(page.tile.classList.contains('tn-frost'), false);
});

test('labels unknown products neutrally', () => {
  const page = contentHarness({ hydrated: true, state: 'unknown' });

  assert.equal(page.badge().classList.contains('tn-unknown'), true);
  assert.equal(page.badge().children[1].textContent, 'Origin unknown');
  assert.equal(page.tile.classList.contains('tn-frost'), false);
});

test('orders Canadian, unknown, then American products', () => {
  assert.equal(contentHarness({ hydrated: true, state: 'canadian' }).tile.style.order, '0');
  assert.equal(contentHarness({ hydrated: true, state: 'unknown' }).tile.style.order, '1');
  assert.equal(contentHarness({ hydrated: true, state: 'us' }).tile.style.order, '2');
});

test('sorts Canadian products without injecting extra controls', () => {
  const page = contentHarness({ hydrated: true, state: 'canadian' });

  assert.equal(page.toolbar(), null);
  assert.equal(page.tile.style.order, '0');
});

test('labels-only mode keeps Amazon order while frosting American-owned products', () => {
  const page = contentHarness({ hydrated: true, state: 'us' });

  page.setMode('labels-only');

  assert.equal(page.tile.style.order, '');
  assert.equal(page.tile.classList.contains('tn-frost'), true);
  assert.equal(page.badge(), null);
  assert.equal(page.overlay().children.find((child) => child.classList.contains('tn-reveal')).textContent, 'American-owned · Reveal');
});

test('paused mode leaves Amazon unchanged', () => {
  const page = contentHarness({ hydrated: true, state: 'canadian' });

  page.setMode('paused');

  assert.equal(page.tile.style.order, '');
  assert.equal(page.tile.classList.contains('tn-frost'), false);
  assert.equal(page.badge(), null);
});

test('ignores its own overlay mutation', async () => {
  const page = contentHarness({ hydrated: true });
  const overlay = page.overlay();
  assert.ok(overlay);
  assert.equal(page.reports(), 1);

  page.mutate([overlay]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(page.reports(), 1);
});

test('does not rebuild an unchanged card after an unrelated Amazon mutation', async () => {
  const page = contentHarness({ hydrated: true });
  const overlay = page.overlay();

  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(page.classifications(), 1);
  assert.equal(page.overlay(), overlay);
});

test('reclassifies a recycled card when its product title changes', async () => {
  const page = contentHarness({ hydrated: true });
  const oldOverlay = page.overlay();

  page.setProduct({ title: 'Charmin Ultra Soft Toilet Paper' });
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(page.classifications(), 2);
  assert.notEqual(page.overlay(), oldOverlay);
});

test('re-frosts a recycled American card after revealing its previous product', async () => {
  const page = contentHarness({ hydrated: true });

  page.reveal();
  assert.equal(page.overlay(), null);
  page.setProduct({ title: 'Charmin Ultra Soft Toilet Paper', brand: 'Charmin' });
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.ok(page.overlay());
  assert.equal(page.counts().us, 1);
});

test('re-frosts a recycled card when its ASIN changes but its text does not', async () => {
  const page = contentHarness({ hydrated: true });

  page.reveal();
  page.setProduct({ asin: 'B000000002' });
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.ok(page.overlay());
  assert.equal(page.counts().us, 1);
});

test('updates the reported American count immediately after reveal', () => {
  const page = contentHarness({ hydrated: true });

  page.reveal();

  assert.equal(page.counts().us, 0);
});

test('keeps a legitimately revealed American card unfrosted on unrelated mutations', async () => {
  const page = contentHarness({ hydrated: true });

  page.reveal();
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(page.overlay(), null);
  assert.equal(page.tile.classList.contains('tn-frost'), false);
});

test('restores a Canadian badge removed by Amazon without changing the product', async () => {
  const page = contentHarness({ hydrated: true, state: 'canadian' });

  page.removeBadge();
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.ok(page.badge());
  assert.equal(page.tile.classList.contains('tn-canadian'), true);
});

test('restores an unknown-origin badge removed by Amazon without changing the product', async () => {
  const page = contentHarness({ hydrated: true, state: 'unknown' });

  page.removeBadge();
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.ok(page.badge());
});

test('restores an unrevealed American overlay removed by Amazon without changing the product', async () => {
  const page = contentHarness({ hydrated: true });

  page.removeOverlay();
  page.mutate([element('span')]);
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.ok(page.overlay());
  assert.equal(page.tile.classList.contains('tn-frost'), true);
});
