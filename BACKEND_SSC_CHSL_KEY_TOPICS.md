# SSC CHSL: make the official topic names match the upload sheets

## The problem

Creating an SSC CHSL key-topic paper fails:

```
POST create assessment → 4xx TOPIC_NOT_IN_UNIT
"'English Language' has no topic 'antonyms'."
```

The official list (`GET /api/v1/syllabus/ssc-chsl-tier-1/ssc-chsl-tier-1-exam`, same for Tier 2) still has the English
topics as first typed from the syllabus. The uploaded question sheets (`SSC_CHSL_T1_*_U0n_*.xlsx`) file every question under
their **Sub-category** column, which uses other names. So:

- The bank's questions sit under names the server does not accept as topics. They show as "Not official" on Topic Names.
- Topics like "Synonyms and antonyms" and "Correct usage of words" have no questions under that exact name.

## 1. Replace the official categories of the English units (Tier 1 `c1-…` and Tier 2 `c2-…`)

Use the sheet names, in the sheets' code order:

| Unit id | Now | Should be (sheet Sub-category, code) |
|---|---|---|
| `english-language-vocabulary` | Synonyms and antonyms; Homonyms; One-word substitution; Idioms and phrases; Correct usage of words | Synonyms (`-s01`); Antonyms (`-s02`); Homonyms (`-s03`); One-word substitution (`-s04`); Idioms and phrases (`-s05`) |
| `english-language-spelling` | Correct and incorrect spellings; Detecting misspelt words | Spellings / detecting misspelt words (`-s01`) |
| `english-language-grammar` | Spot the error; Fill in the blanks; Sentence improvement; Grammar and sentence structure | Spot the error (`-s01`); Fill in the blanks (`-s02`); Improvement of sentences (`-s03`) |
| `english-language-sentence-transformation` | Active and passive voice; Direct and indirect speech; Sentence-part rearrangement | Active and passive voice (`-s01`); Direct and indirect narration (`-s02`); Shuffling of sentence parts (`-s03`) |
| `english-language-comprehension` | Cloze passage; Reading comprehension; Rearrangement of sentences in a passage | Cloze passage (`-s01`); Comprehension passage (`-s02`); Shuffling of sentences in a passage (`-s03`) |

- Retire the old names that are not in the right-hand column, e.g. "Synonyms and antonyms" and "Correct usage of words".
  No uploaded question uses them.
- The sheets' **Topic** column (code `…-s0n-t0m`, e.g. "Single-word synonyms", "Antonyms in context") is the
  sub-category level under these. Please list them as each category's sub-categories.

Sheet column → level: **Category** = unit (Vocabulary), **Sub-category** = topic (Antonyms), **Topic** = sub-topic
(Antonyms in context).

## 2. Accept these as key topics when a paper is created or placed

The create and placement endpoints should accept `tnpsc_topic_id` as the topic's name or slug, e.g. `antonyms` or
`Antonyms`, under the unit `c1-english-language-vocabulary`. Today they return `TOPIC_NOT_IN_UNIT`.

## 3. A live key-topic paper must draw only from its topic

A Mixed key-topic paper is sent with `pool_mode: "live"` and a `difficulty_blend`. You deal it afresh at every attempt.
For SSC CHSL the `pool_filter` names only the unit (`unit_ids`). When the paper has a topic, please hold each draw to
questions whose Sub-category is that topic. Otherwise an "Antonyms" paper deals Synonyms, Idioms and other questions too.

## 4. Papers already created before this change (optional)

Until this is live, the admin creates these papers without the topic:

- as a plain unit paper with `pool_mode: "fixed"`;
- with the topic only in the title: `SSC CHSL Tier-1 — Vocabulary: Antonyms · Mixed`.

Once 1–3 are done, these can be updated to set `tnpsc_topic_id` from the part after `Vocabulary: `. They then work like
any other key-topic paper. Leaving them as they are is also fine; the portal reads the topic from the title.

## Check

- `GET /syllabus/ssc-chsl-tier-1/ssc-chsl-tier-1-exam` → `c1-english-language-vocabulary` lists Synonyms, Antonyms,
  Homonyms, One-word substitution, and Idioms and phrases.
- Creating a key-topic paper with unit `c1-english-language-vocabulary` and topic `antonyms` succeeds.
- Each attempt of that paper contains only Antonyms questions.
- The Topic Names page shows no "Not official" names under the SSC CHSL English units.
