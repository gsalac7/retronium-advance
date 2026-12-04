# Putting it on the web

Everything in Retronium Advance is a static file: HTML, CSS and JavaScript that the browser loads directly.
There is no server program, no database and no build step that has to run. That makes hosting simple and
usually free. There are three things you might want to put online.

## 1. One finished game

**Project → Export the game as a web page…** gives you a single `.html` file with the console and your game
inside it. Upload that one file anywhere that serves web pages:

- your own site (`https://example.com/games/lantern-road.html`),
- GitHub Pages, Netlify, Cloudflare Pages, Neocities, an S3 bucket,
- game sites that accept HTML5 uploads, such as itch.io (zip the file as `index.html`).

Nothing else is needed. The page shows touch buttons on phones.

## 2. Several games with one copy of the console

Host the console once and point it at project files:

```
your-site/
  play.html
  src/            (the console's code)
  games/
    lantern.rna.json
    skyline.rna.json
```

Then link to `play.html?cart=games/lantern.rna.json`. Save each project with
**Project → Save a project file** and drop it in `games/`. Updating a game is just replacing its file.
The four example games are already there (`npm run games` rewrites them), so `play.html?cart=games/hello.rna.json` works out of the box.

## 3. The whole workshop

To host the editors themselves (so you, or anyone, can make games at your address), upload the site as it is.

```sh
npm run build
```

copies exactly the files the browser needs into a `site/` folder (about 1 MB): `index.html`, `play.html`,
`docs.html`, `css/`, `src/`, `vendor/`, `fonts/`, `docs/` and `games/` if you have one. Upload the *contents*
of `site/` to any static host. The build only copies files; you can equally serve the repository folder itself.

Each visitor's projects are stored in their own browser. Nothing they make is sent to your server.

### GitHub Pages

The repository includes `.github/workflows/pages.yml`. It runs the tests, runs `npm run build`, and publishes
`site/`. It is set to run **only when you start it by hand**, so nothing goes public by accident:

1. Push the repository to GitHub.
2. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.
3. In the **Actions** tab, choose **Website → Run workflow**.

The site appears at `https://<your-name>.github.io/<repository>/`. To publish on every push to `main` instead,
add `push: { branches: [main] }` under `on:` in that workflow file.

### Netlify, Cloudflare Pages, Vercel

Connect the repository and set:

- **Build command:** `npm run build`
- **Output folder:** `site`

No environment variables or server functions are needed.

### Any plain web server

Copy the contents of `site/` into the folder your server serves (nginx, Apache, Caddy…). Two things to check:

- `.js` files must be served as JavaScript (`text/javascript`). Every common server does this already.
- The site works from a sub-folder (all its links are relative), so `https://example.com/advance/` is fine.

## Trying it on your own computer

Browsers will not load the workshop straight from a file on disk (`file://`), because it is made of JavaScript
modules. Run the small server that comes with it:

```sh
node serve.js
```

and open `http://localhost:8378`. Any other static server works too (`npx serve`, `python3 -m http.server`).
Exported single-file games are the exception: those open with a double-click.

## A note on addresses and saved work

A browser keeps saved projects per site address. Projects made at `http://localhost:8378` are not visible at
`https://your-site.example`, and the other way round. Move work between them with project files
(**Save a project file** on one, **Open a project file…** on the other).
