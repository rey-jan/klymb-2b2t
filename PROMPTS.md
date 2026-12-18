# AI Usage & Prompt Log (Team 2B2T)

## Log Format
### [Time / Step] - Feature or Bug
- **What we tried:** 
- **What broke / changed:** 
- **How we steered the fix:**

## Krishna

### 2026-12-18T15:14:18Z - Context-war backend routes and solver
- **What I asked:** Build the types, input validator, Gemini 2.5 Flash solver with post-validation, and the `/api/context-war` and `/api/context-war/analyze` POST routes without touching UI, config, or running `npm install`.
- **What files changed:** `src/lib/types.ts`, `src/lib/validate.ts`, `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`
- **What I tested / next fix:** 