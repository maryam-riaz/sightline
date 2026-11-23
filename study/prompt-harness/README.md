# Prompt test harness (Member 2)

Put ~20 test photos in `photos/` (normal, dark, blurry, cluttered desk, door/corridor, product labels, signs, a screen, nothing useful).
Photos must not contain people's faces or private documents.

For each `PROMPT_VERSION`, record:

| photo | mode | valid JSON? | objects correct? | directions sensible? | spoken text | ms  |
| ----- | ---- | ----------- | ---------------- | -------------------- | ----------- | --- |

Goal before M2: 20/20 valid, wording consistent, median < 3 s.
TODO (Member 2): a small script that POSTs each photo to `/api/describe` and writes this table to CSV.
