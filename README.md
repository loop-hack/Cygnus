# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.





# Cygnus (v0.1.0)

Local-first, mobile-first Progressive Web App for turning curiosity into focused sessions, concrete evidence, visible progress, and earned rewards.

## Commands
- `npm run dev` — start local dev server
- `npm run lint` — run Oxlint
- `npx tsc --noEmit` — run TypeScript type check
- `npx vitest run` — run unit tests
- `npm run build` — build production bundle in `dist/`
- `npm run preview` — preview production PWA locally

## Backup & Restore
Open **More → Coach & Backup** and click **Download JSON Backup** at least weekly. Use **Import JSON Backup** to preview record counts before merging or replacing.
