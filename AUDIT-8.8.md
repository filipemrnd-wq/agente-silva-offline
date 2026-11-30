# 8.8 Reliability audit

Review of 8.7 source. Fixes: structural draft/checkpoint/preferences/catalog validation; per-equipment duplicate and reference identity; safe integer reps; atomic pre-restore snapshot; exclusive write-action guard; stale draft input guards; import size limit; core install check; local personal preferences on merge only when absent.

## Test results
- PASS: syntax app
- PASS: syntax sw
- PASS: schema compatibility
- PASS: synthetic history preserved
- PASS: invalid draft rejected
- PASS: draft incomplete allowed
- PASS: draft partial quick preserved
- PASS: bad checkpoint rejected
- PASS: bad aliases rejected
- PASS: bad preferences rejected
- PASS: exact duplicates blocked
- PASS: different equipment not deduplicated
- PASS: duplicate import
- PASS: conflicting id rejected
- PASS: personal import into blank
- PASS: local preferences win
- PASS: excluded date
- PASS: unsafe reps
- PASS: quick reference isolates device
- PASS: quick reference exact match
- PASS: quick fields persist across exercises
- PASS: invalid quick series
- PASS: restore atomic write code
- PASS: revision guard
- PASS: exclusive click guard
- PASS: update core guard
- PASS: manual update retained
- PASS: same DB
- PASS: release coherence
- PASS: no remote dependencies

Executed JS functions with synthetic fixtures and static assertions; no actual Safari, IndexedDB or Service Worker browser integration tested yet. No performance timing or device UX approval. No personal data in fixtures. Retain branch until integration acceptance.