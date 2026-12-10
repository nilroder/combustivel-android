# Combustível v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the Combustível Android app as Ionic React + TypeScript with multiple cars and 8 automatic reports. It must install over v1 with no data loss, and the code goes to GitHub with no secrets.

**Architecture:**
- **Pure domain:** TypeScript modules in `src/domain/` with no React or Capacitor imports, ported from `www/logic.js` and proven equal to it by tests. They hold the cycles, stations, CSV and reports.
- **Data repository:** `src/data/` owns the key-value storage, the queue and the v1→v2 migration.
- **Platform:** `src/platform/` wraps Capacitor (GPS, share, status bar, back button).
- **UI:** Ionic pages in `src/ui/` read everything through one React context (`AppProvider`).
- **Android:** the project is regenerated for Capacitor 8 and signed with the existing keystore.

**Tech Stack:** Node 22 (`$(brew --prefix node@22)/bin` on PATH), Vite 7, React 19, TypeScript 5.x (latest 5), @ionic/react 8 + @ionic/react-router 8 + react-router-dom 5, Capacitor 8 (`@capacitor/*` 8.x), Vitest 4 + jsdom, JDK 21, Android SDK platform 36 / build-tools 36.

**Spec:** `docs/superpowers/specs/2026-12-09-combustivel-v2-design.md` (mockups: `docs/superpowers/specs/mockups/2026-12-09-v2-telas.html`)

## Global Constraints

- `appId` stays `app.combustivel.controle`, app name `Combustível`, `versionCode 2`, `versionName "2.0.0"`.
- Signing uses the existing `combustivel.keystore` via `android/keystore.properties` (`storeFile=../../combustivel.keystore`). Never print, commit or copy the password anywhere.
- Never commit `*.keystore`, `*.jks`, `keystore.properties`, `local.properties`, `*.apk`, `*.aab`, build outputs, `node_modules`, `.superpowers/` or `.DS_Store`.
- Capacitor **8.x**, not 9. Ruling: Capacitor 9 requires minSdk 26 (Android 8) and Node 24, while the spec requires Android 7 (minSdk 24). Capacitor 8 has minSdk 24, JDK 21 and Node ≥22.
- Ionic **8.x**. Vite `build.target` is `['chrome89']`, the Ionic 8 floor named in the spec.
- Test data is synthetic only. Never use the owner's real station names or real fill dates in tests, fixtures, docs or the seed (the terms to avoid are listed in the gitignored local file `.secrets-denylist`; never copy its contents into a tracked file).
- Storage keys:
  - v2 data: `cc_data_v2`;
  - v1 keys, read-only and never deleted: `cc_fills_v1`, `cc_settings`, `cc_lastfuel`;
  - corrupt backups: `<key>_corrupt`, or `<key>_corrupt_<Date.now()>` if that key exists.
- All UI copy is in Brazilian Portuguese, in the tone of v1. Money is `R$ 1.234,56` (`Intl.NumberFormat('pt-BR')`). Dates are shown `dd/mm/aaaa` and stored as ISO `YYYY-MM-DD`. "Today" is `new Date().toLocaleDateString('sv-SE')` (local).
- Colours:
  - accent `#0f766e`;
  - fuels (light/dark): Álcool `#2a9d6a` / `#4cc38a`, Gasolina `#d9801a` / `#f0a23a`, Gasolina Aditivada `#7656d1` / `#a891f2`;
  - status bar `#f4f6f4` LIGHT, or `#101412` DARK.
- Every report thresholds lives in `src/domain/thresholds.ts` and nowhere else.
- Every v1 behaviour stays. That includes the **Odômetro** field that auto-fills km. Ruling: the spec's "no odometer field" meant no *new* maintenance feature; v1 already has `odo`, so it stays.

## Review Focus

1. **Real v1 fills carry optional fields** (`odo`, `acc`, `lat`, `lng`, km 0) → migration keeps every field exactly and only adds `carId`. Test in Task 3.
2. **Month and year boundaries** (today = 31st, today = Jan 1st, a month with no fills) → forecast and month summary give finite numbers or a "need more data" state, never `NaN`/`Infinity`. Tests in Task 5.
3. **A brand-new car with zero fills, selected** → every report returns its empty/need state. Tests in Task 5 and Task 6; UI check in Task 9/10.
4. **Deleting or archiving the active or last remaining car** → the active car moves to another non-archived car, and the last non-archived car can't be deleted or archived. Test in Task 3.
5. **Editing a fill and moving it to another car** → both cars' cycles recompute, and the fill is never duplicated. Test in Task 3.

---

## File Structure

```
index.html, vite.config.ts, tsconfig.json, capacitor.config.json, package.json
src/main.tsx, src/App.tsx, src/theme.css
src/domain/
  types.ts          Fuel, Fill, Car, Settings, AppData, Scope, Period, Cycle, AnalyzedFill
  fuels.ts          FUELS, FUEL_COLOR, norm, parseNum, byDate, uid
  cycles.ts         analyze, sumC, cvOf, fuelStats
  stations.ts       DEFAULTS, stationStats, distM, nearestStation
  draft.ts          checkDraft, lastOdo
  csv.ts            toCSV, splitCSV, fillKey, parseCSV, csvFileName
  appdata.ts        emptyData, upsertFill, deleteFill, upsertCar, deleteCar, archiveCar, setActive, scopeFills, scopeCycles, activeCars
  thresholds.ts     all report constants
  period.ts         periodStart, monthKey, addMonths, daysInMonth, daysBetween
  reports/month.ts forecast.ts fuelChoice.ts alert.ts priceHistory.ts ranking.ts compareCars.ts annual.ts
src/data/repo.ts    createRepo(kv) with load/migrate/update queue
src/platform/platform.ts  prefsKV, getPosition, geoMessage, openExternal, shareCSV, shareImage, shareText, applyStatusBar, onBack, exitApp
src/state/AppContext.tsx  AppProvider, useApp
src/ui/components/  CarPicker, StatCard, Empty, charts/BarChart, LineChart, HBarChart
src/ui/pages/       Registrar, Painel, Relatorios, rel/*, Historico, Ajustes
test/*.test.ts      vitest
legacy/v1/          v1 www/*.js + test/*.js (moved, kept only as reference for parity tests)
```

---

### Task 1: Scaffold Ionic React + Vite + Vitest, keep v1 as reference

**Files:**
- Move: `www/logic.js`, `www/store.js`, `www/platform.js`, `www/app.js`, `www/index.html` → `legacy/v1/`. Move `test/*.test.js` → `legacy/v1/test/`. Delete the empty `www/`.
- Create: `package.json` (replace), `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/theme.css`, `test/smoke.test.ts`
- Modify: `capacitor.config.json` (`webDir` → `dist`), `.gitignore` (add `dist/`, `*.jks`, `*.aab`, `legacy/v1/node_modules`)

**Interfaces:**
- Produces:
  - npm scripts `dev`, `build` (`tsc --noEmit && vite build`), `typecheck`, `test` (`vitest run`), `test:legacy` (`node --test legacy/v1/test/*.test.js`), `sync` (`npx cap sync android`), `build:apk` (`cd android && ./gradlew assembleRelease`);
  - `src/theme.css` with Ionic CSS variables mapped to the Global Constraints colours (light and dark via `prefers-color-scheme`), plus `--fuel-alcool`, `--fuel-gasolina` and `--fuel-aditivada` custom properties.

- [ ] **Step 1:** `git mv` the v1 files as listed. Fix the `require` paths in the legacy tests so `npm run test:legacy` passes (31 tests).
- [ ] **Step 2:** Install the deps from the Tech Stack. Remove the Capacitor 6 packages from `package.json`. Install Capacitor 8.x core/cli/android and the plugins (`app`, `app-launcher`, `filesystem`, `geolocation`, `preferences`, `share`, `status-bar`) at 8.x. Dev deps: `vitest`, `jsdom`, `@vitejs/plugin-react`, `typescript`, `sharp`.
- [ ] **Step 3:** Write `test/smoke.test.ts`: `expect(1+1).toBe(2)` plus an import of `src/domain/types.ts` (create it as an empty `export {}` for now). Configure vitest `environment: 'node'` by default.
- [ ] **Step 4:** Write the minimal `App.tsx`: an `IonApp` + `IonReactRouter` + `IonTabs` with 5 tabs (`/registrar`, `/painel`, `/relatorios`, `/historico`, `/ajustes`), labels `Registrar · Painel · Relatórios · Histórico · Ajustes`, Ionicons icons, each with a placeholder page, and redirect `/` → `/registrar`. Call `setupIonicReact({mode:'md'})`.
- [ ] **Step 5:** Run `npm test && npm run test:legacy && npm run build`. Expected: all pass, and `dist/index.html` exists.
- [ ] **Step 6:** Commit: `chore: scaffold Ionic React + Vite, move v1 to legacy/`

### Task 2: Port the v1 domain to TypeScript with parity tests

**Files:**
- Create: `src/domain/types.ts`, `fuels.ts`, `cycles.ts`, `stations.ts`, `draft.ts`
- Test: `test/domain-parity.test.ts`, `test/domain.test.ts`

**Interfaces:**
- Produces (types):
```ts
type Fuel = 'Álcool'|'Gasolina'|'Gasolina Aditivada';
interface Fill { id:string; carId:string; date:string; createdAt:number; station:string; fuel:Fuel;
  litres:number; total:number; km:number; full:boolean; odo?:number; lat?:number; lng?:number; acc?:number }
interface Cycle { id:string; date:string; station:string; key:string; fuel:Fuel; km:number; litres:number; cost:number;
  n:number; ok:boolean; pure:boolean; single:boolean; kmL:number|null; rkm:number|null; valid:boolean }
type AnalyzedFill = Fill & { cycle:Cycle|null; pending:boolean; baseline:boolean };
interface Settings { minCycles:number; suspect:number; warn:number }
```
- Produces (functions), all with the same semantics as `legacy/v1/logic.js`:
  - `FUELS`, `FUEL_COLOR: Record<Fuel,string>` (CSS var names);
  - `norm(s)`, `parseNum(s): number|null`, `byDate(a,b)`, `uid(): string`;
  - `analyze(fills): {fills:AnalyzedFill[]; cycles:Cycle[]}`, `sumC(cs)`, `cvOf(cs)`, `fuelStats(cycles): Record<Fuel, ReturnType<sumC> & {cv:number|null}>`, `monthly(fills): {month:string; total:number}[]` (in `cycles.ts`, parity-tested too);
  - `DEFAULTS: Settings`, `stationStats(fills, cycles, settings)`, `distM`, `nearestStation(fills, lat, lng, maxM)`;
  - `checkDraft(existing, draft): {warnings:string[]; fill; all}` (same pt-BR warning strings);
  - `lastOdo(fills, excludeId): number|null` (from v1 `app.js`).
- These functions take fills of **one car**. Callers scope first (Task 3).

- [ ] **Step 1:** Write `test/domain-parity.test.ts`.
  - Build a seeded pseudo-random generator of 200 synthetic fills: 3 fuels, mixed `full`, some `km:0`, 6 invented station names with accents/case variants, some with lat/lng.
  - For 20 seeds, assert that `analyze`, `fuelStats(analyze().cycles)`, `stationStats(... , DEFAULTS)` and `checkDraft` (on 5 drafts per seed) deep-equal the results of `require('../legacy/v1/logic.js')` on the same input.
- [ ] **Step 2:** Port v1's `parseNum` cases and `lastOdo` cases into `test/domain.test.ts`: `lastOdo` returns the highest-by-date `odo` excluding `excludeId`, or `null`.
- [ ] **Step 3:** Run `npx vitest run test/domain-parity.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 4:** Implement the modules as a faithful typed port. No behaviour changes.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(domain): port v1 calculations to TypeScript with parity tests`

### Task 3: AppData model, multi-car operations, repository and v1 migration

**Files:**
- Create: `src/domain/appdata.ts`, `src/data/repo.ts`
- Modify: `src/domain/types.ts`
- Test: `test/appdata.test.ts`, `test/repo.test.ts`

**Interfaces:**
- Consumes: Task 2 types and `analyze`, `uid`.
- Produces (types):
```ts
interface Car { id:string; name:string; icon:string; color:string; fuels:Fuel[]; tankL:number|null; archived:boolean }
interface AppData { schema:2; cars:Car[]; fills:Fill[]; activeCarId:string; settings:Settings;
  lastFuel:Record<string,Fuel>; dismissedAlert:Record<string,string> }
type Scope = string | 'all';           // a carId or 'all'
interface KV { get(k:string):Promise<string|null>; set(k:string,v:string):Promise<void> }
type LoadNotice = 'migrated'|'corruptV1'|'corruptV2'|null;
```
- Produces (functions):
  - `appdata.ts`:
    - `emptyData(): AppData` creates one car `{name:'Meu carro', icon:'🚗', color:'#0f766e', fuels:[...FUELS], tankL:null, archived:false}`, active;
    - `upsertFill(d, fill)`, `deleteFill(d, id)`, `upsertCar(d, car)`, `deleteCar(d, carId)` (removes its fills), `archiveCar(d, carId, archived)`, `setActive(d, carId)`;
    - `activeCars(d)`, `scopeFills(d, scope): Fill[]` (`'all'` includes archived cars), `scopeCycles(d, scope): Cycle[]` (analyze per car, then concatenate; never across cars);
    - `canRemoveCar(d, carId): boolean`.
    - All are pure and return a new `AppData`. `deleteCar`/`archiveCar` throw `Error('last-car')` when `!canRemoveCar`.
  - `repo.ts`: `createRepo(kv: KV)` returns:
    - `load(): Promise<{data:AppData; notice:LoadNotice}>`, which rejects on read error or failed write;
    - `data(): AppData`;
    - `update(fn:(d:AppData)=>AppData): Promise<boolean>`, which returns false before a successful load or if the write fails (memory unchanged);
    - all operations are serialized on one promise queue, as in v1's `store.js`.

**Load algorithm (`repo.load`)**, decided here:
1. Read `cc_data_v2`.
   - If not null, parse and validate it (`schema===2`, `cars` a non-empty array, `fills` an array, `activeCarId` is one of the cars). If valid, use it, with notice `null`.
   - If invalid, back up the raw value to `cc_data_v2_corrupt` (timestamped key if that exists), then use `emptyData()` and write it, with notice `'corruptV2'`. **Never** read v1 in this case.
2. If `cc_data_v2` is null, read `cc_fills_v1`.
   - Null → `emptyData()`, write, notice `null`.
   - Valid array → `emptyData()`. Every v1 fill gets `carId` = the new car's id and is otherwise byte-identical. `settings` comes from `cc_settings` if it is an object with numeric fields (else `DEFAULTS`). `lastFuel[carId]` comes from `cc_lastfuel` if it is a valid fuel. Write `cc_data_v2`, notice `'migrated'` if there was ≥1 fill, else `null`.
   - Unparseable or not an array → write the raw value to `cc_fills_v1_corrupt` **only if that key is absent**, then `emptyData()`, write, notice `'corruptV1'`.
3. If the write of `cc_data_v2` fails, `load` rejects and the repo stays unloaded. v1 keys are never written except the corrupt backup in step 2.

- [ ] **Step 1:** Write `test/appdata.test.ts`.
  - `emptyData` has exactly 1 active car named `Meu carro`.
  - `upsertFill` that changes a fill's `carId` leaves one copy, and `scopeCycles(d,carA)`/`(d,carB)` reflect the move.
  - `scopeCycles(d,'all')` equals the concatenation of the per-car cycles, with no cycle spanning two cars. Build fills alternating between 2 cars by date and assert the cycle count per car.
  - `deleteCar` removes that car's fills.
  - Deleting the active car makes `activeCarId` the first other non-archived car.
  - `deleteCar`/`archiveCar` on the only non-archived car throws `'last-car'`.
  - `scopeFills(d,'all')` includes the fills of an archived car.
- [ ] **Step 2:** Write `test/repo.test.ts` with an in-memory `KV` (`Map`) that can be told to fail on get or set:
  - fresh install → notice `null`, 1 car, `cc_data_v2` written;
  - v1 with 3 fills including `odo`, `acc`, `lat`/`lng` and a `km:0` → notice `'migrated'`, each fill deep-equals the original plus `carId`, and the v1 keys are still present and unchanged;
  - `cc_settings` and `cc_lastfuel` are carried over;
  - corrupt v1 → `'corruptV1'`, `cc_fills_v1_corrupt` written, and an existing `cc_fills_v1_corrupt` is not overwritten;
  - existing v2 + v1 present → v2 is used as-is, and v1 is ignored, even when v1 has more fills;
  - corrupt v2 → `'corruptV2'`, backup key written, v1 not migrated;
  - set failure during migration → `load` rejects and `update` returns false;
  - two concurrent `update`s that each add a fill → both persisted;
  - `update` before `load` → false.
- [ ] **Step 3:** Run `npx vitest run test/appdata.test.ts test/repo.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement `appdata.ts` and `repo.ts`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(data): multi-car AppData, repository and safe v1 migration`

### Task 4: CSV v2

**Files:**
- Create: `src/domain/csv.ts`
- Test: `test/csv.test.ts`

**Interfaces:**
- Consumes: `AppData`, `Car`, `Fill`, `norm`, `parseNum`, `uid`, `FUELS`.
- Produces:
  - `CSV_HEADER = 'data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng,carro'`;
  - `toCSV(d: AppData): string`, covering all fills of all cars sorted by `byDate`. Each row is v1's row plus the quoted car name. No BOM, as in v1;
  - `fillKey(f: Fill): string`, which is v1's key plus `'|'+f.carId`;
  - `parseCSV(text, d, activeCarId, makeId, now): {records:Fill[]; newCars:Car[]; bad:number; dup:number}`;
  - `csvFileName(iso)` → `combustivel-AAAA-MM-DD.csv`;
  - `splitCSV` (as in v1).
- `parseCSV` rules:
  - strips a leading BOM and skips header lines (`/^data\s*,/i`);
  - fields 0–8 follow v1 exactly;
  - field 9 (`carro`): empty or missing → `activeCarId`. Otherwise match an existing car (archived included) by `norm(name)`. No match → create **one** new car per distinct normalized name in this import, with `{icon:'🚗', color:'#0f766e', fuels:[...FUELS], tankL:null, archived:false}`, and reuse it for later rows;
  - a duplicate is decided by `fillKey` against existing fills and the rows already accepted;
  - `odo`/`acc` are not in the CSV (same as v1).

- [ ] **Step 1:** Write the tests:
  - round-trip of 2 cars: `toCSV` → `parseCSV` into an empty one-car `AppData` gives the same fills (ignoring ids and createdAt) and creates exactly the missing car;
  - a v1 CSV (9 columns, with BOM) goes to `activeCarId`;
  - `"meu CARRO"` matches `Meu carro`;
  - an archived car's name is reused, not recreated;
  - two rows with the same new car name create one car;
  - the same fill under 2 different cars is not a duplicate; the same fill twice under one car → `dup:1`;
  - the v1 bad-line cases still count as `bad`;
  - a quoted station with a comma and accents survives.
- [ ] **Step 2:** Run `npx vitest run test/csv.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `csv.ts`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(domain): CSV with car column, v1-compatible import`

### Task 5: Painel reports: month summary (A), forecast (B), consumption alert (D)

**Files:**
- Create: `src/domain/thresholds.ts`, `src/domain/period.ts`, `src/domain/reports/month.ts`, `forecast.ts`, `alert.ts`
- Test: `test/reports-painel.test.ts`

**Interfaces:**
- Produces `thresholds.ts` (exact values):
```ts
export const MONTH_AVG_WINDOW = 6;          // months with data before the current one
export const FORECAST_MIN_FILLS = 4;
export const FORECAST_MIN_SPAN_DAYS = 30;
export const FORECAST_WINDOW_DAYS = 90;
export const NEXT_FILL_LAST_N = 6;          // median of the intervals between the last 6 fills
export const ALERT_DROP = 0.12;
export const ALERT_RECENT = 2;
export const ALERT_MIN_PREV = 4;
export const ALERT_WINDOW = 10;
export const GENERIC_RATIO = 0.7;
export const FUEL_TIE = 0.02;               // |rkmAlc-rkmGas|/min(rkm) below this = empate
export const RANKING_PRICE_MONTHS = 12;
```
- Produces `period.ts`:
  - `monthKey(iso)` → `'YYYY-MM'`;
  - `addMonths(monthKey, n)`;
  - `daysInMonth(monthKey)`;
  - `daysBetween(isoA, isoB)` (integer, local dates);
  - `type Period = '6m'|'12m'|'all'`;
  - `periodStart(period, today): string|null` (same day-of-month, N months back, clamped; `null` for `'all'`).
- Produces the reports. Every result has the form `{ok:false; need:string} | {ok:true; ...}`, where `need` is pt-BR copy such as `'Registre mais 2 abastecimentos para ver a previsão.'`.
  - `monthSummary(fills, cycles, month)` → `ok:true` with:
    - `spend`, `litres`, `km` (sum of `fill.km` in the month);
    - `kmL` and `rkm`: `sumC` of valid cycles whose `date` is in the month, else null;
    - `prevSpend|null`, `avgSpend|null` (mean spend of up to 6 earlier months that have fills), `vsPrev|null`, `vsAvg|null` (ratios − 1).
    - It is `ok:false` when the month has no fills.
  - `forecast(fills, today)`:
    - `ok:false` unless there are ≥4 fills and `daysBetween(first fill, today) ≥ 30`.
    - Otherwise `{monthTotal, yearTotal, nextFill: string|null}`. The window is `min(90, daysBetween(first, today))` days ending today, `daily = spend in (today − window, today] / window`.
    - `monthTotal = spentThisMonth + daily × days left in month after today`; `yearTotal` likewise for the year.
    - `nextFill` = the last fill date + the median of the day gaps between the last 6 fills (null if the median is 0).
  - `consumptionAlert(cycles, dismissedCycleId?)`:
    - Per fuel, take the valid cycles by date. `recent` = the last 2, `prev` = up to 10 before them. It needs `prev.length ≥ 4`.
    - `drop = 1 − mean(recent.kmL)/mean(prev.kmL)`. If `drop ≥ 0.12` and the last cycle's id ≠ `dismissedCycleId`, return `{fuel, recentKmL, avgKmL, drop, lastCycleId}`.
    - Returns the alert of the fuel with the most recent last cycle, else `null`.

- [ ] **Step 1:** Write the tests:
  - month A: spend and litres sum correctly; vsPrev for 200 vs 160 → 0.25; avgSpend uses at most 6 earlier months; a month without fills → `ok:false`.
  - forecast:
    - 3 fills → `ok:false`;
    - 4 fills over 20 days → `ok:false`;
    - a constant R$100 every 10 days for 120 days, today = the 15th of a 30-day month → `monthTotal` ≈ spentThisMonth + 10/day × 15 (±0.01);
    - today = the last day of the month → `monthTotal === spentThisMonth`;
    - today = Jan 1st → finite `yearTotal`;
    - gaps [7,7,8,7,30] → nextFill = last + 7.
    - No result field is `NaN` or `Infinity` across all cases.
  - alert:
    - 6 cycles at 12 km/L, then 2 at 10.4 (drop 0.133) → alert;
    - 2 at 10.8 (drop 0.10) → null;
    - only 3 previous → null;
    - dismissed with the same lastCycleId → null;
    - fuels are not mixed.
  - Empty inputs (`[]`) → `ok:false` or `null` everywhere.
- [ ] **Step 2:** Run `npx vitest run test/reports-painel.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(reports): month summary, forecast and consumption alert`

### Task 6: Reports C, E, F, G, H

**Files:**
- Create: `src/domain/reports/fuelChoice.ts`, `priceHistory.ts`, `ranking.ts`, `compareCars.ts`, `annual.ts`
- Test: `test/reports-more.test.ts`

**Interfaces:**
- Consumes: Task 2, Task 3 (`scopeFills`, `scopeCycles`, `activeCars`), and Task 5 (`thresholds`, `period`).
- Produces:
  - `lastPrices(fills): Partial<Record<Fuel,number>>`: R$/L of the latest fill of each fuel.
  - `fuelChoice(cycles, priceAlc, priceGas, tankL|null)`:
    - gasoline km/L = the valid `Gasolina` cycles, else the `Gasolina Aditivada` ones.
    - `mode:'real'` when both fuels have ≥1 valid cycle: `ratio = kmLAlc/kmLGas`, `rkmAlc = priceAlc/kmLAlc`, `rkmGas = priceGas/kmLGas`.
    - `best` is `'Álcool'|'Gasolina'|'empate'`, using `FUEL_TIE`.
    - `breakEvenAlc = priceGas × ratio`.
    - `tankDiff = tankL ? |rkmAlc−rkmGas| × (tankL × the km/L of the better fuel) : null`.
    - Otherwise `mode:'generic'`, `ratio = 0.7`, `best` by `priceAlc/priceGas` vs 0.7, and the `rkm`s are null.
    - Invalid prices (≤0 or null) → `{ok:false, need:'Informe os dois preços.'}`.
  - `priceHistory(fills, period, today): {fuel:Fuel; points:{date:string; ppl:number}[]}[]`, only for fuels with points, `ok:false` when fewer than 2 points in total.
  - `stationRanking(fills, cycles, settings, today, sort:'price'|'yield')`: v1's `stationStats` rows plus `price12m: number|null` and `visits12m: number`, from fills in the last 12 months.
    - `'price'` sorts ascending by `price12m`, nulls last.
    - `'yield'` keeps v1's verdict order.
  - `compareCars(d, period, today)`: rows `{car, spend, litres, km, kmL, rkm}` for non-archived cars with ≥1 fill in the period. `kmL`/`rkm` come from the valid cycles in the period. `ok:false` when fewer than 2 rows.
  - `availableYears(fills): number[]` (descending).
  - `annualSummary(fills, cycles, year)`:
    - returns `{year, spend, litres, km, kmL|null, avgPpl, topMonth:{month,spend}, topStation:{name,visits}|null}`;
    - `ok:false` when there are no fills that year;
    - `topStation` uses `norm` grouping and shows the latest spelling.
  - `annualText(summary, label): string`: a multi-line pt-BR text used for the text-share fallback.

- [ ] **Step 1:** Write the tests:
  - fuelChoice real:
    - kmL 8.4/11.9 with prices 4.19/5.99 → ratio ≈ 0.7059, `best` `'empate'` (within 2%);
    - prices 3.90/5.99 → `'Álcool'`;
    - breakEvenAlc ≈ 4.228;
    - tankDiff null without a tank;
    - only gasoline cycles → `mode:'generic'`;
    - Aditivada is used when there is no Gasolina;
    - price 0 → `ok:false`.
  - priceHistory filters by period and per fuel.
  - ranking:
    - price sort with nulls last;
    - a fill 13 months old is excluded from `price12m`;
    - verdict fields equal v1's `stationStats`.
  - compareCars:
    - 1 car → `ok:false`;
    - archived cars are excluded;
    - 2 cars give the correct `rkm`.
  - annual:
    - topMonth and topStation are correct;
    - a year without fills → `ok:false`;
    - `annualText` contains `R$` and the year.
  - Empty inputs give no `NaN`.
- [ ] **Step 2:** Run `npx vitest run test/reports-more.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(reports): fuel choice, price history, ranking, compare cars, annual`

### Task 7: Platform layer

**Files:**
- Create: `src/platform/platform.ts`
- Test: `test/platform.test.ts` (port `legacy/v1/test/platform.test.js`)

**Interfaces:**
- Produces:
  - `prefsKV: KV` (Preferences);
  - `geoMessage(reason)` (same texts as v1);
  - `getPosition(deps?)` → `{ok:true,lat,lng,acc} | {ok:false, reason:'denied'|'off'|'timeout'|'unavailable'|'approx'}`. Same logic and 12 s timeout as v1; `deps` is injectable for tests;
  - `openExternal(url)`;
  - `shareCSV(fileName, text)`, `shareImage(fileName, pngBase64)` and `shareText(title, text)`, each returning `{ok:true}|{ok:false, reason:'cancel'|'error'}`. Files are written to `Directory.Cache` and shared via `Share.share({files:[uri]})`; on the web they fall back to a download;
  - `applyStatusBar(dark:boolean)`, `onBack(handler)`, `exitApp()`;
  - `isNative()`.
- On the web (Vite dev), Preferences uses localStorage, so the app runs in the browser.

- [ ] **Step 1:** Port the v1 platform tests (geoMessage, all getPosition permission cases) to Vitest against `getPosition(deps)`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement by porting `legacy/v1/platform.js` to TypeScript, adding `shareImage`/`shareText`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(platform): typed Capacitor wrapper with image and text share`

### Task 8: App state, shell, car picker, Ajustes and back button

**Files:**
- Create: `src/state/AppContext.tsx`, `src/state/back.ts`, `src/ui/components/CarPicker.tsx`, `StatCard.tsx`, `Empty.tsx`, `src/ui/pages/Ajustes.tsx`, `src/dev/seed.ts`
- Modify: `src/App.tsx`, `src/main.tsx`
- Test: `test/backaction.test.ts`

**Interfaces:**
- Consumes: `createRepo`, `prefsKV`, the appdata ops, `toCSV`, `parseCSV`, `csvFileName`, `shareCSV`, `applyStatusBar`, `onBack`.
- Produces:
  - `useApp()` returns:
    - state: `{status:'loading'|'ready'|'error'; data:AppData; notice:LoadNotice; scope:Scope}`;
    - `setScope(s)`, which also persists `activeCarId` when `s` is a carId;
    - `update(fn): Promise<boolean>`, which shows the toast `'Não consegui salvar no celular. Tente de novo.'` on false;
    - `retryLoad()`;
    - `editingId`, `setEditingId`.
  - `backAction({modalOpen, editing, tab}): 'closeModal'|'cancelEdit'|'toReg'|'exit'`, a pure function in `src/state/back.ts`.
  - `<CarPicker allowAll />` is a horizontal chip row of active cars (icon + name) plus `Todos` when `allowAll`.
  - `dev/seed.ts` is loaded only when `import.meta.env.DEV` and the URL has `?seed=demo`. It writes 2 cars and about 60 synthetic fills over 14 months into storage before load. It must be tree-shaken from the production build (`grep -r "seed=demo" dist` finds nothing).
- Ajustes:
  - **Carros:** list, add/edit (name, emoji from `🚗 🚙 🛻 🏎️ 🚐 🏍️`, colour from 6 swatches, accepted fuels, tank L optional), archive/unarchive, delete (an `IonAlert` with `'Excluir <nome> e seus N abastecimentos? Isso não pode ser desfeito.'` that offers Arquivar as the alternative), and the last active car's archive/delete disabled.
  - **Backup:** "Exportar (CSV)", which shares the file via `shareCSV` and also shows the copyable text. "Importar", which accepts pasted text or a `.csv` file and has a re-entry guard. The result message says `N importados, N repetidos pulados, N linha(s) ignorada(s)` and `N carro(s) criado(s)`.
  - **Critérios de posto suspeito:** the same 3 fields and validation as v1 (`minCycles ≥ 1`, `warn > 0`, `suspect ≥ warn`).
- Load notices:
  - `migrated` → a card on Registrar: `'Seus abastecimentos foram para o carro “Meu carro”. Dê um nome a ele em Ajustes.'`, with a button to Ajustes;
  - `corruptV1`/`corruptV2` → v1's damaged-data warning text;
  - `status:'error'` → v1's `'Não consegui ler os dados salvos no celular. Nada será sobrescrito.'` plus "Tentar de novo".
- The status bar follows `prefers-color-scheme` live.

- [ ] **Step 1:** Write `test/backaction.test.ts`: modal → `closeModal`; editing → `cancelEdit`; tab≠registrar → `toReg`; registrar → `exit`.
- [ ] **Step 2:** Run. Expected: FAIL. Implement `back.ts`. Run. Expected: PASS.
- [ ] **Step 3:** Implement the context, shell, CarPicker, Ajustes and seed.
- [ ] **Step 4:** Run `npm test && npm run build && ! grep -rq "seed=demo" dist`. Expected: all succeed.
- [ ] **Step 5:** Commit: `feat(ui): app state, car management, backup and settings`

### Task 9: Registrar and Histórico

**Files:**
- Create: `src/ui/pages/Registrar.tsx`, `src/ui/pages/Historico.tsx`
- Test: `test/registrar-logic.test.ts` (for the pure helpers extracted to `src/ui/pages/registrarLogic.ts`)

**Interfaces:**
- Consumes: `useApp`, `checkDraft`, `lastOdo`, `nearestStation`, `getPosition`, `geoMessage`, `analyze`, `fuelStats`, `sumC`, `parseNum`, `scopeFills`.
- Produces in `registrarLogic.ts`:
  - `validateDraft(draft, carFills): string[]` (v1's 4 error strings);
  - `kmFromOdo(odo, lastOdo): number|null`;
  - `stationChips(allFills): string[]` (distinct by `norm`, most recent first, max 6);
  - `resultSummary(carFills, id, wasEdit)`, which returns structured data (not HTML) for v1's saved-result card: baseline, pending, cycle ok/not ok, kmL, rkm, and the comparison vs the previous average.
- Registrar keeps v1's flow:
  - a **Carro** selector (default: the active car, or the first active car when the scope is `Todos`);
  - fuel buttons limited to `car.fuels`, defaulting to `lastFuel[carId]`;
  - "Usar minha localização" with `nearestStation` over **all cars' fills**, within 150 m;
  - station chips and autocomplete from all cars;
  - litres, total (live `R$/L`), km and Odômetro (auto km from that car's `lastOdo`);
  - date, tanque cheio, the warn-then-confirm flow of `checkDraft` (scoped to the car), and the saved-result card;
  - edit mode with Salvar alterações / Cancelar / Excluir → Confirmar exclusão. When editing, the car may be changed.
- Histórico:
  - `CarPicker allowAll`;
  - v1's list rows (station, fuel dot, date, litres, km, 📍, total, km/L / ponto de partida / parcial / ⚠), with the car icon shown in `Todos`;
  - tap → edit in Registrar;
  - the empty state copy from v1.

- [ ] **Step 1:** Write the tests:
  - `validateDraft` messages, including that km is not required for a car's first fill even when other cars have fills;
  - `kmFromOdo(84350, 84000) === 350`, and `null` when odo ≤ last;
  - `stationChips` dedupes `"Posto  X"`/`"posto x"`;
  - `resultSummary` for baseline, pending and a closed cycle.
- [ ] **Step 2:** Run. Expected: FAIL. Implement `registrarLogic.ts`. Run. Expected: PASS.
- [ ] **Step 3:** Implement both pages.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: pass.
- [ ] **Step 5:** Commit: `feat(ui): Registrar and Histórico with multi-car`

### Task 10: Painel, Relatórios and charts

**Files:**
- Create: `src/ui/components/charts/BarChart.tsx`, `LineChart.tsx`, `HBarChart.tsx`, `src/ui/pages/Painel.tsx`, `src/ui/pages/Relatorios.tsx`, `src/ui/pages/rel/FuelChoice.tsx`, `PriceHistory.tsx`, `Ranking.tsx`, `CompareCars.tsx`, `Annual.tsx`, `src/ui/annualImage.ts`
- Test: `test/annualImage.test.ts`

**Interfaces:**
- Consumes: Task 5/6 reports, `scopeFills`, `scopeCycles`, `useApp`, `shareImage`, `shareText`, `openExternal`.
- Charts are SVG components. Each takes `{data, ariaLabel}`; tapping a bar or point shows its value in a label above the chart. They are drawn with the same style as v1 (`legacy/v1/app.js` `chartKmL`, `hbars`, `chartMonths`).
- Produces `annualSvg(summary, label, dark:boolean): string` (1080×1350 SVG) and `svgToPngBase64(svg): Promise<string>` (canvas, browser only).
- **Painel** (`CarPicker allowAll`), in this order:
  1. alert D (amber card, with a "Dispensar" button that sets `dismissedAlert[carId]`). In `Todos`, one card per car with an alert, naming the car;
  2. month summary A (big number, vsPrev and vsAvg with ▲/▼ coloured red/green);
  3. forecast B;
  4. v1's KPI cards;
  5. v1's charts (km/L per tank and per-fuel bars only for a single car; spend per month always).
  In `Todos`, hide km/L and the km/L-per-tank chart, and compute R$/km = Σcost/Σkm of valid cycles.
- **Relatórios** (`CarPicker allowAll`): a list of cards opening C, E, F, G (shown only with ≥2 active cars) and H as routes `/relatorios/<slug>`.
  - **C:**
    - price inputs prefilled from `lastPrices`, parsed with `parseNum` so `"4,19"` works;
    - a single car is required: in `Todos` the page asks the user to pick a car;
    - shows the generic-rule notice in `generic` mode.
  - **E:** a 6m/12m/tudo segment.
  - **F:** price/yield sort and v1's station cards (verdict badges, margin text, "Ver no mapa"). The criteria editing link goes to Ajustes.
  - **G:** a period segment and HBarChart rows.
  - **H:** a year select, the summary card and "Compartilhar imagem". On failure, it shares `annualText` via `shareText` and shows `'Não consegui gerar a imagem; compartilhei o resumo em texto.'`.
- Every report renders its `need` text in `<Empty>` when `ok:false`.

- [ ] **Step 1:** Write `test/annualImage.test.ts`: `annualSvg` returns a string starting with `<svg`, containing the year, the formatted spend (`R$`) and the label, with `width="1080"`, and no `NaN`.
- [ ] **Step 2:** Run. Expected: FAIL. Implement `annualSvg`. Run. Expected: PASS.
- [ ] **Step 3:** Implement the charts and pages.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: pass.
- [ ] **Step 5:** Commit: `feat(ui): Painel, Relatórios and SVG charts`

### Task 11: Android project on Capacitor 8, icon, signing, APK

**Files:**
- Replace: `android/` (regenerated)
- Modify: `scripts/make-icon.js`, `scripts/make-splash.js` (paths only, if needed), `package.json` version `2.0.0`

**Interfaces:**
- Consumes: `npm run build` output in `dist/`, and the existing `combustivel.keystore`.
- Produces: `combustivel-2.0.0.apk` in the repo root (gitignored).

- [ ] **Step 1:** Install the toolchain:
  - `brew install openjdk@21`;
  - `sdkmanager "platforms;android-36" "build-tools;36.0.0"` with `ANDROID_HOME=/opt/homebrew/share/android-commandlinetools`;
  - use `JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home`.
- [ ] **Step 2:** Back up the v1 config:
  - copy `android/keystore.properties` to the scratchpad;
  - note the v1 `AndroidManifest.xml` permissions and `build.gradle` signing block;
  - `git rm -r android`, then delete the folder;
  - run `npx cap add android`.
- [ ] **Step 3:** Restore the configuration:
  - `keystore.properties` (untracked);
  - the `signingConfigs.release` block reading it;
  - `versionCode 2` and `versionName "2.0.0"`;
  - `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` and `<uses-feature android:name="android.hardware.location.gps" android:required="false"/>`;
  - regenerate the icon and splash with `node scripts/make-icon.js && node scripts/make-splash.js`, which must produce the same pump icon as v1.
  Confirm `minSdkVersion 24` in `android/variables.gradle`.
- [ ] **Step 4:** Run `npm run build && npm run sync && npm run build:apk`, copy the release APK to `combustivel-2.0.0.apk`, then run `apksigner verify --print-certs combustivel-2.0.0.apk`. Expected: signer `CN=Combustivel` with SHA-256 starting `fd0f1e6b` (the same as v1).
- [ ] **Step 5:** Run `git status --porcelain | grep -Ei "keystore|\.apk|local.properties"`. Expected: no output.
- [ ] **Step 6:** Commit: `build(android): Capacitor 8 project, v2.0.0 signed with existing key`

### Task 12: Docs and pre-publish security check

**Files:**
- Modify: `LEIA-ME.md`, `.gitignore` (add `.secrets-denylist`)
- Create: `scripts/check-secrets.sh`, `README.md`

**Interfaces:**
- Produces: `scripts/check-secrets.sh`, which exits non-zero with a message if any of these is true:
  - `git ls-files` matches `\.(keystore|jks|apk|aab)$|keystore\.properties|local\.properties`;
  - `git log --all -p` contains `storePassword=` or `keyPassword=` followed by a non-placeholder value, or `claude.ai/artifact`;
  - `git log --all -p` contains any line of the gitignored `.secrets-denylist` (if the file exists; case-insensitive fixed-string match, never echoing the term — report only the line number of the denylist entry);
  - the actual keystore password, read at runtime from `android/keystore.properties` and **never echoed**, appears in `git log --all -p`.
  It prints only `OK` or the name of the failed check.

- [ ] **Step 1:** Write `check-secrets.sh`. Run it. Expected: `OK`.
- [ ] **Step 2:** Update `LEIA-ME.md` (pt-BR):
  - what's new in 2.0.0 (carros, relatórios, visual);
  - **how to update from 1.0.0:** export the CSV first, install the 2.0.0 APK over the old one (same signature), and the fills appear under "Meu carro", which you can rename in Ajustes;
  - if the app opens blank, update "Android System WebView" in the Play Store;
  - how to rebuild (JDK 21, Capacitor 8 commands);
  - the existing keystore warnings, kept.
- [ ] **Step 3:** Write `README.md` for GitHub (pt-BR, owner request). Cover:
  - one paragraph on what the app is (personal fuel log for Android, offline, data stays on the phone);
  - features (multi-car, the 8 reports, GPS station recognition, suspect-station verdict, CSV backup);
  - a screenshot placeholder section left out (no images);
  - stack (Ionic React, TypeScript, Capacitor 8, Vitest);
  - how to run in the browser (`npm install`, `npm run dev`, `?seed=demo` for demo data in dev);
  - tests (`npm test`);
  - how to build the APK (JDK 21, Android SDK 36, `npm run build && npm run sync && npm run build:apk`), with a note that signing needs your own `keystore.properties` + keystore, which are never committed;
  - project structure (`src/domain`, `src/data`, `src/platform`, `src/ui`, `legacy/v1`);
  - privacy: no network calls, no analytics, data only on the device;
  - a link to `LEIA-ME.md` for install/update instructions.
  No personal data, no artifact link, no real station names.
- [ ] **Step 4:** Run `scripts/check-secrets.sh`. Expected: `OK`.
- [ ] **Step 5:** Commit: `docs: README, LEIA-ME v2 and pre-publish secret check`

### Final verification (controller, after the whole-branch review)

- **Browser check** (`npm run dev`, built-in browser, mobile viewport, light and dark), with `?seed=demo`: all 5 tabs and all reports render with no console errors.
- **v1 → v2 migration in the browser:**
  - fresh localStorage, then write the synthetic v1 data from `test/repo.test.ts` into `CapacitorStorage.cc_fills_v1`;
  - reload → the "Meu carro" notice appears with the fills.
- **Real backup import, local only:**
  - download the Drive file "Backup Combustível V1" (id `1-zmK-PwqN20ygFrZDemr6s_54RysLGde`) to the scratchpad, never the repo;
  - import it in the browser via Ajustes → Importar;
  - expected: all rows imported, 0 bad. Then clear the browser storage.
- `scripts/check-secrets.sh` → `OK`, then merge to `main` and `git push origin main`. The owner asked for this publish.
