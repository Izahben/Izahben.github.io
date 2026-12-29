# Portfolio

Static site. No framework, no build tools besides Python 3.

## Edit content
All text lives in `data/`:
- `site.json`   name, bio, highlights, contact links, site URL
- `projects.json`  every project and small build
- `pages.json`  achievements, certificates, learning
- `glossary.json`  the plain-English explanations behind underlined words

Use `[[term]]` inside project text to make a word tap-to-explain (the term must exist in `glossary.json`).

After editing, rebuild the pages:

    python3 build.py

The build prints warnings for anything still missing. Fix every warning before you publish.

## Add images (file names matter)
- `assets/img/profile.jpg`        your photo for the Home page
- `assets/img/<project-slug>-1.jpg`, `-2.jpg`...   photos for a project page (slug = file name in `projects/`, e.g. `devla-robot-1.jpg`)
- `assets/certs/<id>.jpg`         certificate scans (ids are in `data/pages.json`)
- `assets/img/og.jpg`             link-preview picture (1200x630)
Compress images first (WebP or JPG, under 200 KB each).

## Publish on GitHub Pages
1. Create a repository named `<your-github-username>.github.io`.
2. Upload everything in this folder (including the generated `.html` files) to the `main` branch.
3. Repository Settings > Pages > Deploy from a branch > `main` / root.
4. Your site is live at `https://<your-github-username>.github.io/`.
5. Put that URL in `data/site.json` as `base_url`, run `python3 build.py`, and push again.

## Interactive parts
- Demos live in `assets/js/demos.js`. `DEMOS` in `build.py` says which project page shows which demo.
- `featured` in `data/site.json` picks the projects shown on the Home page.
- `demos` picks the Home page demo tabs, and `board` picks the six projects wired to the chip.
- The photo at `assets/img/profile.jpg` appears on the About me page. Its text is `about` in `data/site.json`.

## Services, bookings and dashboard
- `services` in `data/site.json` holds what you offer. The form is on `services.html`.
- `admin.html` is the private dashboard. Setup steps are in `backend/SETUP.md`.
- Until `backend` is set, the booking form opens the visitor's email app instead, and visits are not counted.
