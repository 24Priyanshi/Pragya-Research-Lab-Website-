# Contributing

1. Fork the repository (lab members with access can branch directly).
2. `npm install`, then `npm run dev` and open http://localhost:4321.
3. To add people, news or projects, follow `CONTENT.md`: you only add or edit content files.
4. Before opening a pull request, run `npm run build`, `npm run check`, `npm run lint` and `npm run test`.
5. Open a pull request against `main`. Everything merged into `main` is published, so one approval is required.

Never commit a `.env` file or API key, never edit `src/data/publications.json` by hand, and never type BibTeX yourself.
