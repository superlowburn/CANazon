// Amazon DOM selectors + tunables. Kept in one place so a layout change is a
// one-file fix (mirrors Knockoff's data/config.js idea; original code).
globalThis.TN_CONFIG = {
  // Each organic search result tile.
  tileSelectors: [
    'div[data-component-type="s-search-result"]',
    'div.s-result-item[data-asin]:not([data-asin=""])',
    'div[id^="gridItemRoot"]',
    'li.octopus-pc-item',
    'div[id^="CardInstance"].sb-video-creative',
    // Product-only cards used by observed Amazon.ca home, Deals, and carousel layouts.
    'div[data-a-card-type="product"]',
    '[data-csa-c-item-type="asin"][data-csa-c-type="item"][data-csa-c-owner="Homepage"]',
    'div[data-testid="deal-card"]',
    '[data-testid="product-card"][data-csa-c-owner="DealsX"]',
    '.acsProductBlockV1[data-asin]:not([data-asin=""])',
    // Best Sellers hub carousels observed on amazon.ca (category Best Sellers still use gridItemRoot).
    'li.a-carousel-card > div[data-asin]:not([data-asin=""])',
  ],
  // Product title text inside a tile (first match wins).
  // Current Amazon search cards put the brand in the first h2 and the title in a
  // later h2 inside [data-cy="title-recipe"], so brand-like h2 matches must not win.
  titleSelectors: [
    '[data-cy="title-recipe"] a h2 span',
    '[data-cy="title-recipe"] a h2',
    'h2 a span',
    'h2.a-text-normal span',
    'p[id^="title-"]',
    'span[class*="alt-title"]',
    '[class*="p13n-sc-css-line-clamp"]',
    '.p13n-sc-truncated',
    'a.a-link-normal[href*="/dp/"]:not([aria-hidden="true"])',
    '.octopus-pc-asin-title',
    'h2 span',
    'h2',
  ],
  // Optional explicit brand byline inside a tile (best-effort; may be absent).
  brandSelectors: [
    'h2.a-size-mini span',
    '.s-line-clamp-1',
    '.a-row .a-size-base-plus',
  ],
  // Skip sponsored tiles? false = treat them like any other listing.
  skipSponsored: false,
  // Class flags used on tiles.
  frostClass: 'tn-frost',
  canadianClass: 'tn-canadian',
  processedAttr: 'data-tn-done',
};
