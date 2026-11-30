# Virtual Business Card India: website

Open `index.html` in a browser. No build step; fonts and icons are bundled, so it works offline.

## Pages
- `index.html`: landing page (hero NFC tap, features, card layouts slider, NFC card, FAQ, CTA)
- `login.html`: password or one-time-code login
- `register.html`: signup; the NFC card on the left fills in live as you type
- `blogs.html`: direct blog card listing
- `blog-detail.html?post=<slug>`: article content with right-hand related blogs and progress ring
- `privacy-policy.html`, `terms-and-conditions.html`, `refund-policy.html`: legal pages, linked in every footer and from the register form

## Colours
Only five colours are used: #96745B (mocha), #D6B58C (sand), #30241E (espresso),
#F5EEE6 (cream) and #FFFFFF. They are set as CSS variables at the top of
assets/css/style.css for both the dark and light themes.

## Editing content
- Card layouts: edit the HTML cards in `index.html`, `login.html` and the layout names in `register.html`.
- Blog posts: edit listing cards in `blogs.html` and article markup/templates in `blog-detail.html`; preserve the matching post slug.
- FAQ: in `index.html`, section id="faq" (also update the JSON-LD block below it)
- Header and footer are repeated in each HTML file; change all pages together.

## Structure
assets/css/style.css (all styles, including bundled fonts and icons)
assets/js/main.js (all page behaviour)
assets/images/logo-light.png (light theme), logo-dark.png (dark theme: dark parts turned cream), favicon.png (VB mark), qr-vbcard.svg
assets/fonts/, assets/webfonts/

## Before going live
- Legal pages are a starting template. Have them reviewed, especially the
  refund timelines (7 days, 5 to 10 working days), before publishing.
- qr-vbcard.svg points to https://vbcardindia.com. Replace it if needed.
- Forms validate in the browser only. Search "TODO: backend" in assets/js/main.js.
