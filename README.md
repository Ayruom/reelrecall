# ReelRecall

Stop saving. Start doing.

A mobile-first library for Instagram links. Add a caption or notes, organize a collection, then revisit a recipe and mark it cooked.

## Local demo

Use Node 22.22 or compatible and npm. From a clean checkout without an environment file run

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 -p 3123
```

Open [ReelRecall](http://127.0.0.1:3123). The first request seeds 20 recipes and four other saves. The demo is a shared, unauthenticated sandbox on one machine. It stores plain JSON in .data/demo.json and never sends notes to AI. Use sample data only. Keep it bound to loopback. With the server stopped, move that file aside to reseed.

Try View recipe, check an ingredient, then mark it cooked. Save an Instagram link, edit its collection, and search Library by ingredient. Settings controls theme, preference weighting and reminder times. On a secure hosted origin use Safari Share → Add to Home Screen or the browser install command. Network access is required.

## Verification

```sh
npm test
npm run typecheck
npm run build
npm run dbtest
npm run e2e
```

Database tests require PostgreSQL binaries on PATH and start an isolated temporary cluster with a mock auth schema. Browser tests require a disposable seeded demo running on port 3123 and Google Chrome. They change rediscovery history and create and remove test saves. Alternatively install Playwright Chromium and set PW_CHANNEL=chromium. Use npm start after a successful production build.

## Guides

- [Deployment, accounts and costs](docs/deployment.md)
- [iPhone Shortcut and Apple Reminders](docs/shortcut.md)
- [Architecture, API and data formats](docs/architecture.md)
- [Scope, verification and roadmap](docs/status.md)
- [Illustrative Unsplash photos by local file number](docs/photos.md)

The MIT license covers code. Third-party photos and fonts retain their own licenses.
