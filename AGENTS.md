# Architecture rules

- Keep all monetary calculations in `src/lib/finance.ts` using integer minor units so every screen reports the same cash, revenue, costs and profit.
- Persist source prices and costs on sale/service items; historical transactions must not change when catalog prices change.
- Browser preview uses the existing offline Zustand store; Electron keeps its SQLite IPC implementation. Do not split business rules between those storage paths.
- All user-facing copy, print templates and exports are French-only; do not reintroduce language selection.
