# lab-app — Vijaya Diagnostic Lab (Expo, SDK 58)

React Native + Expo app for the lab menu: home stats, tests browser/search, and
a client-side chat assistant (bottom sheet + FAB) that answers questions from the
bundled 518-test directory and cites test codes for deep-linking.

## Layout

```
src/
  app/            expo-router routes (home, tests, stats) + _layout
  components/     ChatSheet.tsx — bottom sheet with chat bubble FAB on home
  hooks/          use-chat-history.ts — in-memory chat history (no AsyncStorage)
  utils/          lab-search.ts, labTests.ts, chat.ts — selection, prompts, Groq call
```

## Chat assistant

- Fully client-side: token-scored selection over the bundled directory (top 3),
  compact prompt assembly, direct Groq API call — no backend.
- History is in-memory only (last 5 exchanges, no AsyncStorage) — deliberately
  avoids any native module so the app keeps working in Expo Go via OTA updates.
- Answers are rendered as plain text: `stripMarkdown()` removes AI-looking
  markdown (**bold**, headers, bullets, inline code) before display.
- The assistant requires `EXPO_PUBLIC_GROQ_API_KEY` at build/update time
  (Expo environment `production` or `development`); without it the sheet still
  opens and replies with an honest "not configured" message.
- `accessibilityRole="dialog"` on the sheet View crashes the app on Android —
  do not add it back (diagnosed via bisection, see git log).

## Run

```bash
npm test                          # node --test on the pure utils layer
npx tsc -p tsconfig.json --noEmit # full project typecheck
npx expo start --port 8081        # dev server (Metro)
```

Phone side (Expo Go, when the server runs on a remote box):

```bash
ssh -N -L 8081:localhost:8081 user@vps   # from Termux / laptop
# then in Expo Go: "Enter URL manually" -> http://localhost:8081
```

## Notes

- `create-expo --template empty` resolves to an unrelated npm package; the
  default template + manual reset (`scripts/reset-project.js` or rm) is the
  reliable path.
- expo-router v58 `Link` prop is `href`, not `to`.
- Test files are excluded from the app build (`tsconfig` exclude) because TS6
  resolves `node:test`/`node:assert` types via package.json `types` field, not
  `@types/node` alone.
- Signed Expo tour tunnels require expo.dev login; an SSH port-forward works
  with zero credentials.
