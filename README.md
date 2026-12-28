# Naka Digital: agency website

Static, multi-page HTML site for a Mumbai digital marketing agency. HTML, CSS and vanilla JavaScript only: no frameworks, no animation library, no backend.

**Status:** homepage complete and awaiting design approval. The inner pages come next, so links to them do not open yet.

## Run it

Double-click `index.html`. For a local server (closer to production): `npx serve .`

## Edit it

Every page shares one header, footer and `<head>`. Edit the sources, then rebuild (needs Node 20+, no packages):

    node tools/build.mjs

| To change | Edit |
|---|---|
| Agency name, domain, email, phone, WhatsApp, social links | `src/site.config.json` |
| Header, menus, footer, meta tags | `src/partials/` |
| Page content, title and description | `src/pages/` |
| Colours, type, spacing | the variables at the top of `assets/css/style.css` |
| Hero photos | replace the files in `assets/images/hero/` (`-tall` files are for phones and tablets), then rebuild. File names and focus points are in the slide list in `src/pages/index.html` |
| Hero scenes without a photo | `assets/js/hero-art.js` |

The HTML files in the root, `sitemap.xml` and `robots.txt` are generated: direct edits are overwritten by the next build. The build also lists links to pages that do not exist yet.

The agency name also appears as plain text in `src/pages/`, so search for "Naka" when you rename it.

## Replace before launch

- Name, domain and all contact details (current values are placeholders)
- Client logos and the three testimonial slots
- The six concept projects: the brands are made up and labelled as such
- `LocalBusiness` schema: add it only once the address and phone number are verified
- Promises in the copy (account ownership, reporting rhythm): confirm the agency keeps them

## Interactions

Rebuilt from scratch in vanilla JavaScript, with ReactBits as the visual reference.

| Reference | Where | Code |
|---|---|---|
| Gooey Nav, Card Nav, Flowing Menu | Header, services panel, mobile menu | `navigation.js` |
| Liquid Drag | Hero | `sliders.js`, `hero-art.js` |
| Logo Loop, Flex Carousel, Circular Gallery, Infinite Spiral | Clients, work, tools | `sliders.js` |
| Magic Bento, Spotlight Card, Pixel Card | Services, why us | `interactions.js` |
| Specular Button, Star Border, Circular Text, Swarm Cursor | Buttons and CTAs | `interactions.js`, `components.css` |
| Animated Content, Fade Content, Scroll Expand | Scroll effects | `animations.js` |
| Animated List | Blog sidebar | with the blog pages |

All of them respect `prefers-reduced-motion`, and the content stays readable without JavaScript.
