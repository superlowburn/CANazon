# CANazon

## [Install CANazon from the Chrome Web Store →](https://chromewebstore.google.com/detail/canazon-buy-canadian/kfeobiokdejmibohjjofajkbhfiblohk?authuser=0&hl=en-US)

CANazon is a small Chrome extension that makes Canadian brands easier to spot while shopping on Amazon.

- Made in Canada brands get a solid red maple-leaf badge.
- Canadian-owned brands made abroad get a white maple-leaf badge outlined in red.
- Recognized American brands get heavy frost and a red X.
- Click **Reveal** to uncover a frosted listing.
- Unknown brands stay visible.

## What it looks like

![CANazon highlighting a Canadian product and frosting an American product on Amazon](store-assets/CANazon-store-screenshot-1280x800.png)

## Install version 0.3.1 from the ZIP

Chrome cannot install the ZIP directly. Unzip it first.

1. Download [`CANazon-0.3.1.zip`](CANazon-0.3.1.zip).
2. Double-click the ZIP to extract it.
3. Open `chrome://extensions` in Chrome.
4. Turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the extracted `CANazon-0.3.1` folder—the folder containing `manifest.json`.
7. Open or refresh an Amazon page.

To update CANazon later, replace the extracted folder with the new version and click **Reload** on the CANazon card in `chrome://extensions`.

## Where it works

CANazon handles Amazon search results, category grids, category-specific Best Sellers pages, Amazon.ca homepage ASIN-wrapper cards, DealsX product cards, and `acsProductBlockV1` category carousels. Amazon frequently changes storefront and recommendation modules; unsupported cards are left alone.

Brand matching is based on bundled title and brand lists. It is a shopping aid, not a guarantee of ownership or manufacturing origin.

## Privacy

CANazon runs locally in Chrome. It has no accounts, tracking, analytics, or extension-runtime network requests. The extension collects no data.

On first install only, Chrome opens a welcome page at `https://automadic.ai/extensions/canazon/welcome/`. If you uninstall CANazon, Chrome may open a goodbye page at `https://automadic.ai/extensions/canazon/bye/`. Those pages are ordinary website visits on automadic.ai. CANazon does not send browsing activity, Amazon page content, or other extension data to those pages.

## Development

Load this repository with **Load unpacked**, then run:

```bash
node --test tests/*.test.mjs
```

Canadian brand data is compiled from the r/BuyCanadian community wiki. Code is MIT licensed. CANazon is published by Automadic.
