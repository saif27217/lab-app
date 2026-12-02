// Design tokens — single source of truth for visual values.
// See lab-app-ui-redesign-plan.md (Phase 1). No hex literals in components —
// import COLORS / FILLS / RADIUS and reference them. Values are exact copies of
// the previous hardcoded literals (Phase 1 is a no-visual-change cleanup).
export const COLORS = {
  background: '#070D1A',           // app bg — gradient base + fills
  backgroundMid: '#10384C',        // gradient mid
  surface: '#0B1626',              // chat sheet bg (flat dark card)
  elevatedSurface: 'rgba(13,30,48,0.97)', // tests detail card bg
  text: '#E8F4FF',                 // primary headings/titles
  textDim: '#B9CFE8',               // row/list dim text
  textMuted: '#C9DCF0',            // pills/notes
  textSubtext: '#8FB8CC',           // labels/subtitles
  textMuted2: '#9FB8D4',            // stat card labels
  textFaint: '#5F7A92',            // footers/hints
  legendLine: '#AFC8E8',            // home legend line text
  accent: '#67E8F9',                // cyan accent (numbers/highlights)
  gold: '#FBBF24',                 // warnings / pins / code chips
  red: '#FF7B8C',                   // danger / close (rose)
  green: '#4ADE80',                // fast TAT
  violet: '#C9B8FF',                 // home hint text (purple)
  cyanBright: '#CFFAFE',            // user bubble text
  roseSoft: '#FDA4AF',              // error text (rose)
  clearText: '#FCA5A5',             // clear button text (soft rose)
  slateDim: '#64748B',               // empty footnote (slate)
  badgeLocal: '#F43F5E',            // Local / in-house badge (rose)
  badgeOutsourced: '#4EE9F9',       // OutSource badge (bright cyan)
} as const;

export const FILLS = {
  glassCard: 'rgba(255,255,255,0.05)',     // stats card fill / input fill / assistant bubble bg
  glassCardBorder: 'rgba(255,255,255,0.16)', // stats card border
  assistantBubbleBorder: 'rgba(255,255,255,0.12)',
  legendFill: 'rgba(255,255,255,0.04)',    // home legend fill
  legendBorder: 'rgba(255,255,255,0.14)',
  backdrop: 'rgba(4,10,20,0.55)',           // chat backdrop
  cyanIndicator: 'rgba(103,232,249,0.14)', // NativeTabs indicator fill
  fabGlow: 'rgba(7,13,26,0.92)',           // FAB bg
  hintFill: 'rgba(139,92,246,0.10)',        // home hint card fill
  searchBoxFill: 'rgba(103,232,249,0.07)',
  tatCellFill: 'rgba(103,232,249,0.08)',
  chipFill: 'rgba(103,232,249,0.10)',       // suggest chip fill / vendor pill bg
  bubbleUserFill: 'rgba(103,232,249,0.16)',
  bubbleUserBorder: 'rgba(103,232,249,0.4)',
  bubbleErrorFill: 'rgba(244,63,94,0.10)',
  bubbleErrorBorder: 'rgba(244,63,94,0.4)',
  cyanSoft: 'rgba(103,232,249,0.25)',       // sheet border / input border / send disabled
  chipBorder: 'rgba(103,232,249,0.35)',     // suggest chip border / stat card border
  sheetCardBorder: 'rgba(103,232,249,0.45)', // tests detail card border
  vendorPillBorder: 'rgba(103,232,249,0.5)', // vendor pill border
  searchBoxBorder: 'rgba(103,232,249,0.55)',
  codeChipFill: 'rgba(251,191,36,0.14)',
  codeChipStaticFill: 'rgba(251,191,36,0.08)',
  codeChipBorder: 'rgba(251,191,36,0.5)',
  codeChipStaticBorder: 'rgba(251,191,36,0.3)',
  clearFill: 'rgba(248,113,113,0.10)',
  clearBorder: 'rgba(248,113,113,0.30)',
  modePillFill: 'rgba(139,92,246,0.12)',
  modePillBorder: 'rgba(139,92,246,0.5)',
  deptPillFill: 'rgba(45,190,207,0.12)',
  deptPillBorder: 'rgba(45,190,207,0.55)',
  closeFill: 'rgba(20,40,60,0.9)',           // close/pin button fill
  pinBorder: 'rgba(251,191,36,0.7)',         // pin border
  closeBorder: 'rgba(255,120,140,0.6)',     // close border
  badgeLocalFill: 'rgba(244,63,94,0.16)',    // Local badge fill
  badgeOutsourcedFill: 'rgba(78,233,249,0.12)', // OutSource badge fill
  badgeLocalBorder: 'rgba(244,63,94,0.6)',   // Local badge border
  badgeOutsourcedBorder: 'rgba(78,233,249,0.6)', // OutSource badge border
} as const;

export const RADIUS = { card: 20, sheet: 24, chip: 999 } as const;

export const SHADOWS = {
  // card recipe: dual-platform (elevation for Android, shadow props for iOS)
  card: { elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 6 } as const,
  // FAB glow: accent-tinted soft shadow (cyan ring on the dark bg)
  fab: { elevation: 8, shadowColor: COLORS.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 10 } as const,
} as const;
