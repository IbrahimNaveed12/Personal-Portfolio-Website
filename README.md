# Muhammad Ibrahim Naveed — Portfolio Website

A responsive, static personal portfolio for **Muhammad Ibrahim Naveed — Aspiring Software Engineer**.

## Project structure

```text
muhammad-ibrahim-portfolio/
├── index.html
├── api/
│   └── chat.mjs
├── robots.txt
├── sitemap.xml
├── vercel.json
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── main.js
│   ├── ripple-portrait.js
│   ├── smooth-parallax.js
│   ├── creative-buttons.js
│   └── card-interactions.js
└── assets/
    ├── icons/
    │   └── favicon.svg
    └── images/
        ├── profile-photo.webp
        ├── portrait.jpg
        ├── parallax-bg.jpg
        └── project-*
```

## Run locally

This is a static site. You can open `index.html` directly, or serve the folder with any static development server. For example, from this directory:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

The Python server provides a static preview. The portfolio assistant runs entirely in the browser and does not require an API server or API key.

The website uses CDN-hosted GSAP, ScrollTrigger, Three.js r128, Lenis 1.1.18, and Google Fonts. It does not load Tailwind CSS. The layout and core interactions are implemented in the included CSS and vanilla JavaScript. A network connection is required for those enhancements; without it, the portrait falls back to its static image and the page remains usable with native scrolling.

The About portrait uses a single image texture for its sharp monochrome base and localized color reveal. The parallax showcase uses `assets/images/parallax-bg.jpg` as image-only artwork, and the footer reveals as a sticky curtain without a moving footer ticker.

## Portfolio assistant

The local assistant in `js/portfolio-chat.js` answers from the portfolio DOM: projects and their links, skills, tools, education, experience, achievements, FAQs, and contact links. It responds in the browser, refuses questions outside the portfolio's scope, and sends no visitor questions to an external API. No API key or backend service is required for chat.

## Deploy to Vercel

1. Upload this folder to a GitHub repository, or import the repository into Vercel.
2. Choose **Other** as the framework preset if Vercel asks.
3. Leave the build command empty and use `.` as the output directory (or use the project root as the static output).
4. Deploy.
5. Once the final domain is assigned, update the placeholder domain in `sitemap.xml`, the `Sitemap:` entry in `robots.txt`, and the Open Graph / Twitter image URLs in `index.html`.

`vercel.json` contains static hosting headers and no build step is required.

## Owner updates to make later

- The optimized portfolio portrait is stored as `assets/images/profile-photo.webp`, with `profile-photo.png` as the fallback.
- The About-section portrait uses one source image, `assets/images/portrait.jpg`; its monochrome appearance is generated in the shader.
- Some project previews are custom concept artwork; replace them with genuine project screenshots when available.
- Add a resume link and a Download CV button only when a resume is ready.
- Update the canonical domain and sitemap after the final Vercel deployment URL is known.
- Update project descriptions and internship details as the work progresses.

## Contact form behavior

The form does not send data to a backend. It validates the required fields and prepares a prefilled message for the visitor's email application or WhatsApp. The visitor must press Send in their chosen application. The WhatsApp number is stored only in `js/main.js` for the `wa.me` URL and is not displayed as public contact text.

## Accessibility and motion

The site includes a skip link, semantic landmarks, keyboard-operable navigation and FAQ controls, visible form validation, responsive layouts, and reduced-motion handling. The intro is skippable and does not appear for reduced-motion visitors. Desktop pointer effects are disabled on touch devices and for reduced-motion users.
