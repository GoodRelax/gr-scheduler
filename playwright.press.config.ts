import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// The presses: defect-ledger rows whose automated tests are green but whose shipped build had not been
// pressed yet. Each file under tests/system/press/ opens the committed dist/index.html over file:// once
// per screen and presses the rows of one batch; the test titles carry the ledger ids, so the ledger's
// verification cell can name the file that pressed a row.
//
// Why a config of its own: the coordinator ruled (2026-12-04) that the presses stay out of GT-2 -- they
// add minutes to every gate run -- and run on purpose instead, once on the build named for the presses
// and once before the develop -> main pull request. playwright.config.ts therefore matches only
// `system/*.test.ts`, and this file matches only the presses.
//
//   npm run press
//
// No dev server: the presses open the built page over file://, so the base config's webServer and its
// warm-up would only load the machine.
// Why: webServer and globalSetup are left out by name; with exactOptionalPropertyTypes an explicit
// `undefined` is not allowed in their place.
const { webServer: _noDevServer, globalSetup: _noWarmUp, ...rest } = base

export default defineConfig({
  ...rest,
  testMatch: ['system/press/**/*.test.ts'],
  testIgnore: [],
  // Why: one run at a time on the owner's machine, two workers (the 2026-11-28 slowdown).
  workers: 2,
})
