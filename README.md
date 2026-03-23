# Sync Deck

A minimal collaboration workspace for David ↔ Albert handoffs.

## What it does

- Paste rough notes, chat threads, or assistant updates
- Distill them into:
  - short summary
  - decision / call
  - blocker
  - what David needs to do
  - what Albert should do
  - exact next step
- Keep a lightweight three-lane action board:
  - Needs David
  - Needs Albert
  - Shared
- Persist locally in the browser
- Protect the deployed app with a password via `APP_PASSWORD`

## Scripts

```bash
npm run dev
npm run lint
npm run build
npm run verify:deploy
```

## Deploy verification

Set:

- `DEPLOY_URL`
- `APP_PASSWORD` (optional but recommended)

Then run:

```bash
npm run verify:deploy
```
