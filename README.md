# Naka Digital: agency website

"Naka Digital" and all contact details are dummy values until the real ones are decided. The phone number, `.example` email and address are not real and cannot reach anyone. Change them in `src/site.config.json`.

Static, multi-page HTML site for a Mumbai digital marketing agency. HTML, CSS and vanilla JavaScript only: no frameworks, no animation library, no backend.

**Status:** 32 pages built. Not launched. Run `node tools/build.mjs --waiting` to list the details still missing.

## Run it

Double-click `index.html`. For a local server (closer to production): `npx serve .`

## Demo on GitHub Pages

The `main` branch is published at https://anjeshdbz.github.io/Agnecy/. Each push updates it. `.nojekyll` makes GitHub serve the files as they are.

While `demo` is `true` in `src/site.config.json`, every page asks search engines not to list it. For the real launch, set `demo` to `false` and `url` to the real domain, then rebuild.

## Edit it

Every page shares one header, footer and `<head>`. Edit the sources, then rebuild (needs Node 20+, no packages):

    node tools/build.mjs

| To change | Edit |
|---|---|
| Agency name, domain, email, phone, WhatsApp, social links | `src/site.config.json` |
| Header, menus, footer, meta tags | `src/partials/` |
| Text of services, articles, projects, About, cost guide and legal pages | the Markdown files in `src/content/` |
| Homepage, Contact, Work, Blog, Thank you, 404 | `src/pages/` |
| Example panels on service pages | `src/partials/sheets/` |
| Layouts for the Markdown pages | `tools/render.mjs`, `assets/css/pages.css` |
| Homepage section layouts | `assets/css/home.css` |
| Show the sample client logos and quotes | set `showSamples` to `true` in `src/site.config.json`, then rebuild. The blocks are marked `<!--sample-->` in `src/pages/index.html` |
| Colours, type, spacing | the variables at the top of `assets/css/style.css` |
| Hero photos | replace the files in `assets/images/hero/` (`-tall` files are for phones and tablets), then rebuild. File names and focus points are in the slide list in `src/pages/index.html` |
| Hero scenes without a photo | `assets/js/hero-art.js` |

The HTML files in the root, `sitemap.xml` and `robots.txt` are generated: direct edits are overwritten by the next build. The build also lists links to pages that do not exist yet.

## Brand name

Change `name` in `src/site.config.json` and rebuild. Every page, title and description follows. The social sharing picture (`assets/images/og-home.jpg`) and the logo mark are separate files.

## Unfinished details

Text such as `[CONFIRM: reply time]` in `src/content/` is hidden from the built pages. List what is waiting:

    node tools/build.mjs --waiting

## Contact form

The form checks what is typed but sends nothing yet, and says so. To connect it, put the address of a form service in `formEndpoint` in `src/site.config.json` and rebuild. It must accept a normal form POST and answer with a success status. Visitors then go to `thank-you.html`.

## Add a page

- **Article or project:** copy a file in `src/content/blog/` or `src/content/work/`, change the details at the top, rebuild. It joins the lists and the sitemap by itself.
- **Service (for example Google Ads later):** copy a file in `src/content/services/`, then add links in `src/partials/header.html`, `src/partials/footer.html` and the service grid in `src/pages/index.html`. Pictures for Google Ads and Facebook ads are ready in `assets/images/services/`. The social media page says campaigns are not included, so change that too.

## Replace before launch

- Name, domain and all contact details (current values are placeholders)
- Client logos and the five testimonial slots on the homepage
- The six concept projects: the brands are made up and labelled as such
- `LocalBusiness` schema: add it only once the address and phone number are verified
- Promises in the copy (account ownership, reporting rhythm): confirm the agency keeps them

## Interactions

Rebuilt from scratch in vanilla JavaScript, with ReactBits as the visual reference.

| Reference | Where | Code |
|---|---|---|
| Gooey Nav, Card Nav, Flowing Menu | Header, services panel, mobile menu | `navigation.js` |
| Liquid Drag | Hero | `sliders.js`, `hero-art.js` |
| Logo Loop, Flex Carousel, Circular Gallery, Infinite Spiral | Clients, projects, Work page, tools | `sliders.js` |
| Pixel Card | Service cards, why us, card grids on inner pages | `pixel-card.js` (settings at the top) |
| Spotlight Card | Example panels in How we work | `interactions.js` |
| Specular Button, Star Border, Circular Text, Swarm Cursor | Buttons and CTAs | `interactions.js`, `components.css` |
| Animated Content, Fade Content, Scroll Expand, scroll-filled statement, stacked service chapters | Scroll effects | `animations.js` |
| Animated List | Blog and article sidebar | `pages.js` |

All of them respect `prefers-reduced-motion`, and the content stays readable without JavaScript.
