# Handover — 2026-10-23 08:00Z (Jakarta 15:00)

**Rules:** no CI bot pushes; NEVER force-push (scratch refs too: a re-record uses a NEW ref name). Every failure found is told in CHAT. Node 26: `PATH=/opt/homebrew/opt/node/bin:$PATH`. Board: `python3 .superpowers/sdd/board/set-status.py <n> "<Status>"`. Merge into develop with a MERGE COMMIT. Commit messages need `Gaps checked:` (Before / After / New passes; message file in its own call, named literally). Records: `gh workflow run record-floors.yml --ref develop -f ref=refs/floors/<new-name> -f mode=unit`, fold BY HAND (`node scripts/fold-record.mjs <run>`). Record before the first push. Filing: `node ~/Developer/Repos/repo-template/scripts/file-story.ts PVT_kwDOEOcG584BiyCS "Shyden Site" <story.json>` (its read-back is refused by gh_route; the filing works; read the number from `gh issue list`).

**Phones:** both left the Mac ~22:35Z (iPhone "unavailable", Android gone from adb). Shared with ShyTalk and yawelo-idle (NOT steadyhand: no phone); message both on take and release. iPhone real taps: global Appium 3.4.2 + xcuitest, WDA preinstalled; caps + probes in `.superpowers/sdd/853/`. nativeWebTap hangs: tap the native text field. LAN preview: `python3 -m http.server 4331 --bind 0.0.0.0 --directory <dist>`.

develop `2bb6ed62`. Main checkout is on stale `380-locale-copy-budget`; read develop via `origin/develop`.

## Running now
- Local, DIES with the session: scratch push of `-853p` HEAD `2c6c43e8` to `refs/floors/936-merge-939-1` (re-run it from `-853p` with `git push origin HEAD:refs/floors/936-merge-939-1`; read `git ls-remote` after).

## Now (in order)
1. **#936 / PR #937** (`../shyden.co.uk-853p`, now on `936-coverage-reader-waits`; local merge of develop `2c6c43e8`, NOT pushed to the branch; floors.json resolved by `floors-three-way.py`, 671 ids; unit 4,246 green). Mutant already proved (only its 2 integration tests RED). Next: scratch ref read -> `record-floors.yml` on `refs/floors/936-merge-939-1` -> fold -> push the branch -> delete the scratch ref -> CI green on the head -> merge with a merge commit -> dev-verified -> close #936 N of N.
2. #938 DONE: PR #939 merged `2bb6ed62`, dev-verified 07:52Z, closed 4 of 4; mutant branches deleted; #940 recurrence posted (run 39916772224).
3. **#853 / PR #935** (`../shyden.co.uk-853b`, `853-bar-above-keyboard` `cfc8ccba`, pushed, CI GREEN, both mutants posted). Rulings: lift above the keyboard; hidden when zoomed (lift only while a typing field has focus). OWED: phone re-check of `cfc8ccba` (iPhone keyboard probe still lifts; Android pinch does not; capture the Android from the page, not adb screencap). Then merge, dev-verified, AC2 evidence; #853 stays open on #840.
4. **#906**'s last item: Playwright 1.64.1 with `GST_PLUGIN_FEATURE_RANK=fakeaudiosink:MAX`.
5. **#913** on `74a2fc25` (`../shyden.co.uk-913`, not pushed). Then #608, #907, #912, #910, #900, #901, #914, #902, #896 rework.

## Filed today
#934 (After release; #807's check is loose on iPhone), #936, #938, #940 (P2: webkit board-travel sampler lost 1 of 12 flights; Todo). Traffic figures sent to repo-template#18 (30 days: 80,516 requests, 0 errors).

## Worktrees
`-853p` (#936 now), `-853b` (#853): keep. Removable: `-853`, `-932`, `-911p`, `-896`, `-916`, `-919`. Parked: `-899` (#912 uncommitted), `-906`, `-907` (`061009aa`), `-913`, `-probe`, `-npmp`, `-916p`, `-919p`.

## Waiting on Shyden
1. **#897 AC3**: add `gaps-checked` to develop's required checks.
2. **#907**: Compatibility date 2026-09-30, no flags, Pages `shyden-site` and `shyden-site-dev`.
3. **#910 D1-D4** (on #910).
4. **#892 rulesets** (2FA confirm in Chrome, then "main: merge commits only").
5. **#872 prod**: migration 0002 typed in the prod D1 console, NOT executed; then `REPORT_COUNTER_SECRET` on Pages shyden-site Production.
6. **#909** live tests: `! cd ~/.claude/scripts/github-app && /opt/homebrew/opt/python3/bin/python3 gh_route.live-test.py; /opt/homebrew/opt/python3/bin/python3 git_credential.live-test.py`
7. Reconnect the phones (for #853's re-check).
8. Branches to delete (his call): list in the 09:35Z 2026-10-22 handover (git history of this file).

## Progress (board-progress.ts from repo-template `8c19e5c`, 07:18Z)
- By tickets: 71% complete (332 of 469). ETA 2026-11-28 (medium), measured 3.86/day over 7 days.
- By effort: 614 points remaining (1994 - 1380). ETA 2026-12-03 (medium), measured 15.00 pts/day; 88 closed unscored at 4.2 (assumed).
- Outside waits: Shyden's items above; phones.

## Told in chat, not yet filed
- `~/.claude/hooks/local-suites-unit-only.py` refuses `npm run test:guards` but let `npx vitest run --config vitest.guards.config.ts` run locally (07:00Z). Asked Shyden where to ticket it.
