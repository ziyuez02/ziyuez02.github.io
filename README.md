# Ziyue Zhou · academic homepage

Static source for <https://ziyuez02.github.io/>. The site is intentionally
dependency-free: there is no build step, package manager, database, analytics,
or third-party font request.

## Preview

From this directory:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. Stop the server with `Ctrl-C`.

## Structure

- `index.html` — homepage and current work;
- `research.html` — research directions, public notes, talks, schools, and conferences;
- `talks.html` and `notes.html` — compatibility redirects into `research.html`;
- `projects.html` — mathematical software, games, and creative work;
- `quant-lab/` — a dependency-free Chinese paper-portfolio and quant-learning prototype;
- `projects/windtree.html` — Windtree project page;
- `games/windtree/index.html` — original Chinese standalone game;
- `games/windtree/en/index.html` — complete English standalone game;
- `games/windtree/en/src/` — maintainable English source and build script;
- `projects/seventh-bridge.html` — bilingual page for the novel 《第七桥》;
- `novels/seventh-bridge/` — public, fixed Chinese reading edition only;
- `blog.html` — essays and dated records, kept separate from research notes;
- `blog/` — bilingual editorial drafts; draft pages remain `noindex` until approved;
- `assets/` — shared design, portrait, CV, and project images.

All links are relative so the site also works in a local preview. Shared header
and footer markup is repeated deliberately: the published website needs no
JavaScript just to navigate.

## Adding content

### A note, talk, school, or conference

Add checked public material to the corresponding section of `research.html`.
Notes should state their language and scope; talks should link only to files
that are genuinely public. Event listings should link to the organizer's page
when one is available.

### A project

Copy the Windtree row in `projects.html` and create a detailed page under
`projects/`. Project pages should state what is implemented, what is an
experiment, and what has not been proved.

### A blog post

Create a standalone HTML file under `blog/` and add it to `blog.html`. Blog
posts may be informal, but should still carry a publication date. New drafts
should use `<meta name="robots" content="noindex">`; remove it and add the URL
to `sitemap.xml` only after author review.

## Before publishing

- Confirm the public wording of the affiliation and the `2025—present` dates.
- `assets/profile.jpg` is the selected second portrait supplied on 2026-09-14;
  replace it only if Ziyue later chooses a different public image.
- Confirm that `zhouziyue53@gmail.com` should be displayed publicly.
- Proofread the English text in your own voice.
- Review each note or slide before adding a link. Internal supervision files,
  weekly reports, audits, applications, logistics, and copyrighted paper
  archives do not belong on the public site.
- The bundled CV was refreshed from `PhD/02_CV/current/main.pdf` in December 2026;
  check it once more before deployment.
- Publish only this directory to `ziyuez02/ziyuez02.github.io`. Do not make the
  private Research workspace public.

## Design references

The information architecture combines ideas from the academic pages of
[Jianshu Jiang](https://jianshu-math.github.io/),
[Kai Fu](https://kaifu2210.github.io/),
[Ivan Yakovlev](https://iyakovlev23.github.io/), and
[Carlos Matheus](https://carlos.matheus.perso.math.cnrs.fr/index2.html).
The visual system is original and shares Windtree's paper, forest, and warm
accent palette.
