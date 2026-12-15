/**
 * dependency-cruiser configuration mirroring house-standard.md layer rules.
 * Kept in sync with scripts/arch-check.mjs (invoked by `pnpm run arch:check`).
 */
module.exports = {
  forbidden: [
    {
      name: "entities-must-not-import-project",
      severity: "error",
      from: { path: "^src/models/entities/" },
      to: { path: "^src/" },
    },
    {
      name: "schemas-must-not-import-crud-services-routers",
      severity: "error",
      from: { path: "^src/schemas/" },
      to: { path: "^src/(crud|services|routers|middleware)/" },
    },
    {
      name: "crud-must-not-cross-import-or-import-outer",
      severity: "error",
      from: { path: "^src/crud/([^/]+)\\.ts$" },
      to: { path: "^src/crud/(?!$1\\.ts)" },
    },
    {
      name: "crud-must-not-import-services-routers-schemas",
      severity: "error",
      from: { path: "^src/crud/" },
      to: { path: "^src/(services|routers|schemas|middleware)/" },
    },
    {
      name: "services-must-not-import-other-services",
      severity: "error",
      from: { path: "^src/services/([^/]+)\\.ts$" },
      to: { path: "^src/services/(?!$1\\.ts)" },
    },
    {
      name: "services-must-not-import-routers-or-db-drivers",
      severity: "error",
      from: { path: "^src/services/" },
      to: { path: "^(src/routers/|@neondatabase/)" },
    },
    {
      name: "routers-must-not-import-crud-or-other-routers",
      severity: "error",
      from: { path: "^src/routers/" },
      to: { path: "^src/crud/" },
    },
  ],
};
