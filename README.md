# portfolio — sebastiannikol.de

Portfolio of Sebastian Nikol. Built with [Astro](https://astro.build) and React islands
(react-three-fiber) for the 3D parts. Deployed to GitHub Pages by
`.github/workflows/deploy.yml` on every push to `main`.

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # → dist/
npm run check      # type-check .astro/.ts/.tsx
```

Living styleguide (all tokens and components): **`/styleguide.html`** (not linked, noindexed).

## Structure

```
src/
  styles/
    tokens.css         design tokens (primitives → semantic)
    global.css         reset, base element styles, .container
  components/
    ui/                primitives: Button, Tag, Card, Icon, CopyField, SectionHeading, Divider
    content/           patterns: ProjectCard, CvEntry, Testimonial, SkillList, ContactCard, Figure, Video, Prose
    sections/          home-page sections: Hero, About, References, Contact
    layout/            Header (incl. mobile nav), Footer, ToTop
    three/             React/R3F islands (BustScene)
  layouts/BaseLayout.astro
  pages/               routes → /, /work.html, /cv.html, /pages/<slug>.html, …
  content/projects/    one .mdx per project (frontmatter = card, body = case study)
  data/                site info, CV, references, skills (typed TS)
  scripts/reveal.ts    scroll-reveal motion primitive (data-reveal)
  assets/              images (optimised to responsive WebP at build time)
public/
  models/bust.glb      optimised 3D bust (all 400k triangles, Draco, ~560 KB)
  draco/               self-hosted Draco decoder
  docs/, media/        PDFs and video
assets-src/            high-poly source files (not deployed)
scripts/optimize-model.mjs   rebuilds public/models/bust.glb from assets-src/
```

## Design system rules

1. **Tokens have two layers.** Primitives (`--sand-400`, `--space-4`) are raw values.
   Semantic tokens (`--color-text-muted`, `--radius-card`) say what a value is *for*.
   Components use semantic tokens only, so a redesign is mostly re-pointing semantic
   tokens.
2. **Component-level tokens** (e.g. `--button-bg`) are declared inside the component and
   default to semantic tokens. Variants change those, not the properties directly.
3. **Type is fluid.** `--text-*` tokens use `clamp()` between 360 px and 1440 px
   viewports. There's no need for per-breakpoint font-size overrides.
4. **Motion** uses `--duration-*` / `--ease-*`; all durations drop to 0 under
   `prefers-reduced-motion`. Scroll reveals: add `data-reveal` (`up` | `down` | `drop`)
   and import `@/scripts/reveal` on the page.
5. **Icons**: Lucide, inlined at build time via `<Icon name="…" />`. Register new icons
   in `src/components/ui/icons.ts`.

## Content

- **New project:** add `src/content/projects/<slug>.mdx`. Frontmatter is validated by
  `src/content.config.ts`. With an `external` link the card points to the live site;
  otherwise the MDX body becomes a case study at `/pages/<slug>.html`. MDX can import
  components, e.g. `<Figure>` or a future R3F/shader demo.
- **CV / references / skills:** edit the files in `src/data/`.

## 3D

`BustScene.tsx` is a client-only island (`client:only="react"`), so three.js loads only
on the home page and never blocks first paint. To change the model, replace
`assets-src/bust-source.glb` and run `npm run optimize:model`. The model is stored
without normals and rendered with `flatShading`, so don't simplify it or add smooth
normals: that's what blurs the sculpted detail.
