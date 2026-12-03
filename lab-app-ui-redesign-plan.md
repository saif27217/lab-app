# lab-app UI Redesign Plan

Status: All phases shipped (tokens + cards + sheet polish + home/tests press feedback) · Created from a sexy-expo skill review
Scope: visual polish only — no behavior changes (no new screens, routes or logic).

## Context — what the app is today
Dark, one-accent (cyan) lab-menu app: home stats + gradient hero + stat cards +
FAB, tests browser/search (bottom-sheet detail), stats tab, NativeTabs footer
(generated PNG icons), chat assistant (bottom sheet + FAB, client-side selection
+ direct Groq call). Expo SDK 58, React Native 0.88, expo-router, fully client-side.

## Hard constraint — Expo Go OTA rule
The app ships via EAS **update** to the `development` branch (Expo Go). An OTA
ships JS only — any NEW native module touched at runtime hard-crashes the app on
open (the AsyncStorage lesson). Therefore:

- NO expo-glass-effect / blur views (installed but unused — same trap as AsyncStorage)
- NO expo-haptics, NO reanimated (native animations)
- NO SF Symbols / IconSymbol swap — keep the generated PNG icons (deliberate, working)
- NO expo-image adoption as a "new dependency" — it is installed but unused; if used,
  that touches a native module on first render. Defer or test carefully.
- All animation via built-in RN `Animated` (pure JS, no native module) or skip
- Glass look = translucent fills + borders (what the app already does) — no blur
- A fully glassmorphic build is possible via EAS dev client (custom native binary),
  NOT via OTA — out of scope for this plan. Flagged as a separate decision.

## Phases (in order — do not skip ahead)
### Phase 1 — Design tokens (foundation, zero risk)
- New `src/constants/theme.ts`: COLORS (background, surface, cardGlass border + fill,
  accent, text/subtext scale), RADIUS (card/sheet/chip/pill), SHADOWS
- Sweep every hex literal + rgba across index.tsx / stats.tsx / tests.tsx / ChatSheet.tsx
- Zero visual change — cleanup only; every literal maps to a token 1:1
### Phase 2 — Card recipe (dual-platform shadow)
- Stat cards, hint card: `elevation` (Android) + shadow props (iOS)
- FAB gets a matching soft glow/shadow; accent-tinted big numbers on home
### Phase 3 — Chat sheet polish
- Header divider line; subtle entrance via built-in `Animated` (translateY/opacity)
- Send button morphs to spinner while sending (ActivityIndicator, already available)
- Backdrop stays translucent rgba — no blur (crash-safe); header/close layout unchanged
### Phase 4 — Home screen pass
- Cards + FAB get the recipe; title/subtitle stay (already gradient hero)
- Press feedback via `({pressed}) =>` scale/opacity — zero new deps
### Phase 5 — Stats + tests tab consistency
- Tokens + card recipe for the remaining screens (not yet audited — read before editing)
- FAB/FAB-adjacent consistency, empty states, list row press feedback

## Deliberately excluded (and why)
- Glassmorphism / blur views — new native module, OTA crash risk (needs custom build)
- Reanimated parallax headers — new native module; built-in Animated is enough
- expo-haptics on tabs/buttons — new native module; use Pressable built-ins
- SF Symbols swap — PNG icons are a deliberate, working choice; keep them
- expo-image adoption as new dependency — deferred (native module); use only if
  it is already proven in this build
- New dependencies of any kind — no additions without approval

## Verification per phase
- `npm test` (node --test, utils layer) must stay green — 29/29 at plan time
- `npx tsc --noEmit` clean
- Visual check on device after each phase (publish to `development` branch)
- Each phase = one commit, pushed; OTA published per phase with --environment development

## Phase 6 — Further UI polish (post-redesign, from updated sexy-expo ch13)
Status: planned · pure RN primitives only (OTA-safe — no new native modules)
Source: updated sexy-expo skill ch13 (Slick UI toolkit, verified recipes)

### 6a — Extract TypeBadge + FilterChips primitives
- New src/components/ui/TypeBadge.tsx — pill badge (type color from record, size prop)
- New src/components/ui/FilterChips.tsx — chips row (active fill vs outlined, scrollable)
- Apply to tests tab: inline badge Text in rows -> TypeBadge; detail card dept/vendor/mode pills -> FilterChips
### 6b — SearchInput with clear button
- New src/components/ui/SearchInput.tsx — icon-left field + trailing clear button (only when value present)
- Apply to tests tab search box (currently has no clear path)
### 6c — StatBar for TAT display in the detail card
- New src/components/ui/StatBar.tsx — label + value row over a % fill track
- Apply to tests detail card (TAT cells currently plain text)
### 6d — AppHeader for stats + tests tabs
- New src/components/ui/AppHeader.tsx — title + optional right slot, SafeAreaView padding
- Apply to stats/tests (home keeps its gradient hero — already distinctive)
### Still excluded (unchanged): blur/glass modals, reanimated parallax hero, haptics, SF Symbols, expo-image
