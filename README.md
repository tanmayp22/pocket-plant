# Pocket Garden (pocket-plant)

Grow plants on a rooftop terrace whose sky follows your real clock. Water on the right days, keep your streak,
and watch each plant go from seed to bloom.

Built with Vite, React 18 and TypeScript. No backend yet: progress is saved in the browser.

```bash
npm install
npm run dev     # open http://localhost:5173
npm test
npm run build   # static site in dist/
```

## Deploys

Hosted on Vercel (project `pocket-plant`, linked to this GitHub repo). Build settings live in `vercel.json`:
Vite preset, `npm run build`, output `dist`.

- Every push to `main` deploys to production.
- Every pull request gets its own preview URL, posted on the PR by the Vercel bot.

Working with Claude Code? Open this folder and say **"Read CLAUDE.md and start roadmap step 1."**

`reference/original.html` is the original single-file version, kept as the visual reference.
