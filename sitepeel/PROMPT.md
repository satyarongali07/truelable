Rebuild "TrueLabel — Free food label scanner for India" (truelabel-flame.vercel.app) as a 1:1 copy: the same layout, text, images, colors, fonts and spacing, pixel for pixel, at desktop and phone widths. Source: https://truelabel-flame.vercel.app/

THE CODE IS THE SOURCE OF TRUTH
- The files that come with this prompt are the page's own HTML and CSS, read from the live page by Sitepeel. Copy them; don't redesign or "improve" anything.
- styles.css: use it exactly as it is, as one global stylesheet. Never retype it, convert it to Tailwind or rename its classes: that is where copies stop being exact.
- layout.html: the page's frame. Each <!-- SECTION NN: sections/NN-name.html --> comment is where that section's file goes, in order.
- Keep every element, class name, attribute, inline style and word of text. Images, videos and fonts load from the full links in the code: keep them, or download them into the project and point to the copies.
- Don't retype big files by hand: copy them with a command, and convert markup with a small script. Retyping is where text, classes and links get lost.
- In a component framework (React, Next.js, Vue, Svelte): one component per section file, converted with a script (class to className, tabindex to tabIndex and other attributes to their framework names, style strings to objects with custom properties like --x as string keys, HTML entities decoded, void tags self-closed) and nothing else changed; styles.css imported once, globally.
- Never add wrapper elements around a section or inside the frame: an extra <div> breaks flex and grid layouts. If your framework needs a wrapper to place raw HTML, give it style="display:contents".

NOT IN THE CODE
- Scripts are not included, so menus, sliders, tabs, carousels, video players and scroll animations are frozen in the state the page showed. Open the source page, see how each one behaves, and add that behaviour with your own small scripts without changing how anything looks at rest.
- Hover and focus styles, breakpoints, keyframe animations and the rules for open states ([data-open], [aria-expanded] and the like) are already in styles.css: a script only needs to set those attributes.
- Some text may have been caught mid-animation (letters at opacity 0.001 or moved out of place). Show it in its finished state.
- Fonts: styles.css loads these 2 font files from the source site's servers, which usually refuse to serve other sites (the text then falls back to another font and wraps differently). Download each file into the project and point its @font-face src to the copy, if the font's license allows it; otherwise use the closest free font:
  Plus Jakarta Sans 200 800: https://truelabel-flame.vercel.app/_next/static/immutable/media/d8aeca813a9ab546-s.p.08ssgmy_tb90r.woff2
  Anton: https://truelabel-flame.vercel.app/_next/static/immutable/media/6e7755c9813efd51-s.p.002ht2t_o636a.woff2
- Canvas and WebGL drawings can't be copied: where the code has a still picture of one, keep it; where a canvas is blank, show a fallback image the code already has next to it, or a screenshot of the source page.

CHECK IT
- Open the source page and your copy side by side at 1440 px and 390 px wide and compare them section by section. Fix every difference until they match.
- In the browser's network panel, every font, image and video should load. A font that fails is the usual reason headings wrap differently.

SECTIONS, TOP TO BOTTOM
- sections/01-header.html (2 KB)
- sections/02-hero.html: "Know what's inside your food!" (14 KB)
- sections/03-we-spot-the-bad-stuff.html: "We spot the bad stuff" (10 KB)
- sections/04-scan-any-packet-get-a-clear-answer-save-.html: "Scan any packet, get a clear answer, save a free report" (4 KB)
- sections/05-part.html (10 KB)
- sections/06-how-it-works.html: "How it works" (4 KB)
- sections/07-simple-as-a-traffic-light.html: "Simple as a traffic light" (7 KB)
- sections/08-see-what-india-is-scanning.html: "See what India is scanning" (8 KB)
- sections/09-got-questions.html: "Got questions?" (12 KB)
- sections/10-pick-up-a-packet-scan-it.html: "Pick up a packet. Scan it." (4 KB)
- sections/11-footer.html (2 KB)

FILES: download them as one ZIP: https://sitepeel.dev/api/tools/clone-zip?page=https%3A%2F%2Ftruelabel-flame.vercel.app (109 KB; the link works for a day, so download it now and keep the files in the project). Unzip it, then read layout.html and each section file in order; copy styles.css as files.

DESIGN NOTES MEASURED FROM THE LIVE PAGE (background only; the code above wins)

OVERALL AESTHETIC
- light UI, soft layered shadows for depth, CSS grid sections, flexbox layout.

FONTS
- Font families: Plus Jakarta Sans, Anton
- Body text: 17px / line-height 25.5px, weight 400
- H1: 85px, weight 400, uppercase, color #173a5e
- H2: 76.5px, weight 400, uppercase, color #3a1d16
- H3: 19.125px, weight 800, color #3a1d16
- Type scale in use: 17px, 14.875px, 25.5px, 19.125px, 12.75px, 76.5px, 31.875px, 21.25px

COLOR THEME (CSS custom properties)
The page defines these custom properties — reuse them verbatim:

:root {
  --cream: #fff5e8;
  --brown: #3a1d16;
  --yellow: #ffe13b;
  --sky: #a8d8f5;
  --orange: #ff5b1f;
  --forest: #1f4a1e;
  --lime: #8cc63f;
  --pink: #f4a6cf;
  --paper: #fff5e8;
  --ink: #3a1d16;
  --brand: #ff5b1f;
  --brand-soft: #ffe4d6;
  --muted: #6b5a52;
  --line: #ecdcc8;
}

- Accent/brand colors: #3a1d16, #1f4a1e, #8cc63f, #ffe13b
- Surface colors: #ffffff, #3a1d16, #ffe13b, #ff5b1f, #fff5e8, #8cc63f
- Text colors: #3a1d16, #1f4a1e, #fff5e8, #8cc63f, #6b5a52

COMPONENT CSS (measured from the live page — reuse these blocks)

.button-primary {
  background: #FF5B1F;
  color: #FFFFFF;
  border-radius: 12.75px;
  padding: 17px 25.5px;
  font-size: 17px;
  font-weight: 800;
  text-transform: uppercase;
  box-shadow: #3A1D16 0px 4px 0px 0px;
}

.card {
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220' fill='none' stroke='%233a1d16' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' opacity='.22'%3E%3Cpath d='M40 40c-10 0-16 8-16 18s8 22 16 22 16-12 16-22-6-18-16-18zM40 40c0-6 4-10 9-11'/%3E%3Cpath d='M150 30l22 40-8 4-22-40zM150 30c-4-6 2-12 8-8M160 26c2-6 9-6 10 0'/%3E%3Ccircle cx='120' cy='120' r='16'/%3E%3Cpath d='M112 116h16M112 124h16'/%3E%3Cpath d='M30 150q20-20 40 0t40 0'/%3E%3Cpath d='M180 140c0 14-8 24-18 24s-18-10-18-24z M162 140v-10'/%3E%3Cpath d='M60 195l10-20 10 20zM95 190a10 10 0 1020 0'/%3E%3Cpath d='M185 190c-8-10-2-20 8-18 2 10-2 16-8 18z'/%3E%3C/svg%3E");
  color: #3A1D16;
  border-radius: 25.5px;
  padding: 51px;
  font-size: 17px;
}

- Primary call to action (“SCAN A PRODUCT →”): background #FF5B1F, text #FFFFFF, radius 12.75px, padding 17px 25.5px, font 17px/800, shadow: #3A1D16 0px 4px 0px 0px
- Button style 2 (“See India's worst-rated foods →”): background #FFFFFFE6, text #173A5E, radius 9999px, padding 8.5px 17px 8.5px 12.75px, font 14.875px/800
- Button style 3 (“SCAN NOW”): background transparent, text #3A1D16, radius 12.75px, padding 6.375px 12.75px, font 14.875px/800, border: 2px solid #3A1D16
- Links: color #3a1d16, no underline

ASSETS & MEDIA URLS
Key images (largest first):
  https://images.openfoodfacts.org/images/products/890/601/050/2508/front_en.3.200.jpg
  https://images.openfoodfacts.org/images/products/890/105/800/3017/front_en.24.200.jpg
  https://images.openfoodfacts.org/images/products/890/106/309/3522/front_en.28.200.jpg

SECTION-BY-SECTION BREAKDOWN
1. Hero (first screen) <div> — "KNOW WHAT'S INSIDE YOUR FOOD!" — supporting text: "Scan a barcode. See what's harmful. Find a healthier swap. In 10 seconds." — background: image, flex column, buttons: "SCAN A PRODUCT →", contains imagery
2. <section> — "WE SPOT THE BAD STUFF" — background: transparent, contains imagery
3. <section> — "Scan any packet, get a clear answer, save a free report" — background: image, buttons: "START SCANNING →", "HOW IT WORKS →", contains imagery
4. <section> — "HOW IT WORKS" — supporting text: "Point your camera at the packet." — background: transparent, contains imagery
5. <section> — supporting text: "Every result suggests better options from the same shelf, like millet noodles instead of maida noodles." — background: transparent, contains imagery
6. <section> — "SIMPLE AS A TRAFFIC LIGHT" — background: #3A1D16, contains imagery
7. <section> — "SEE WHAT INDIA IS SCANNING" — background: transparent, grid (2 columns), buttons: "OPEN THE BOARD", "SCAN & SHARE", contains imagery
8. <section> — supporting text: "Labels are small, technical and full of codes." — background: transparent, grid (3 columns), contains imagery
9. <section> — "GOT QUESTIONS?" — supporting text: "Yes. Scanning, the health check and the PDF report are all free. There is no sign-up and no app to install." — background: transparent, contains imagery
10. <section> — "PICK UP A PACKET. SCAN IT." — background: image, buttons: "SCAN A PRODUCT →", "WHAT WE CHECK →", contains imagery
11. Footer <footer> — supporting text: "General information only, not medical advice. Product data from Open Food Facts (ODbL). Guidance based on WHO and FSSAI limits." — background: #3A1D16, buttons: "Akshay Maru", contains imagery

SHAPE, DEPTH & SPACING
- Corner radii: 9999px, 17px, 1px, 25.5px, 12.75px
- Shadows: #3A1D16 0px 4px 0px 0px, #0000001A 0px 20px 25px -5px, #0000001A 0px 8px 10px -6px, #0000001A 0px 10px 15px -3px, #0000001A 0px 4px 6px -4px
- Spacing scale (padding/gaps): 12.75px, 21.25px, 25.5px, 17px, 4.25px, 10.625px, 8.5px, 85px
- Content max-width: 1224px, 952px, 1088px
- Structure: top navigation header, flexbox sections, grid sections, footer

ANIMATION PATTERNS
- Named keyframe animations defined on the page: marquee, floaty, scan, ai-steam, ai-wiggle, ai-bob, ai-rise, ai-drip
