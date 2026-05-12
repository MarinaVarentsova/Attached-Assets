# Defect Detector

A construction site photo batch uploader that automatically detects defects using OpenAI Vision API, displays them as interactive red circles, and exports annotated results as a ZIP archive.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/defect-detector run dev` — run the frontend (port 23603)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- Required env: `OPENAI_API_KEY` — OpenAI API key for Vision API (optional: falls back to mock data)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, framer-motion, wouter
- API: Express 5
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- ZIP export: jszip + file-saver

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas
- `artifacts/api-server/src/lib/detectDefects.ts` — AI detection logic + mock fallback
- `artifacts/api-server/src/routes/defects.ts` — POST /api/detect-defects route
- `artifacts/defect-detector/src/pages/Home.tsx` — upload + gallery page
- `artifacts/defect-detector/src/pages/PhotoDetail.tsx` — defect circle editor
- `artifacts/defect-detector/src/components/PhotoContext.tsx` — global photo state

## Architecture decisions

- All AI calls go through the backend — OPENAI_API_KEY is never exposed to the frontend
- If OPENAI_API_KEY is missing or AI fails, the server returns mock defects with `isMock: true` and the UI shows a warning banner
- Defect coordinates (x, y, radius) are stored as relative values 0–1 for display-size independence
- Photo state is held in React Context (in-memory only, no localStorage)
- SVG overlay is used for defect circles, positioned absolutely over the image

## Product

- Upload multiple construction site photos (JPG, PNG, WEBP) via drag-and-drop or file picker
- Batch-process all photos through OpenAI GPT-4o Vision for defect detection
- View each photo with red defect circles overlaid at detected positions
- Interactively drag, resize, add, and delete defect circles
- Download a ZIP with annotated images + results.json

## Gotchas

- After any OpenAPI spec change, run `pnpm --filter @workspace/api-spec run codegen` before modifying routes or frontend hooks
- The `detectDefects.ts` module is the only place that calls OpenAI — keep it that way
- `jszip` and `file-saver` must be in the defect-detector package devDependencies

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
