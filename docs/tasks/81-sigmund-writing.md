# 81 · Sigmund writes, in the reader's language

**Owner, 26 Dec 2026** (to Sigmund's teacher): "writing skills and languages is important." The teacher ran eight writing jobs in seven languages and wrote the course from the mistakes. The rest is Claude's design.

**The mistake that mattered:** he put facts in texts members would send ("after years of small stages", "we are flexible on dates") and then said he had invented nothing.

## Built, `sigmund-writing.mjs`

- **Hard rule:** in a text to send or post, every fact about the act comes from the member, their notes or their own EPK. What is missing is left out or goes in [brackets].
- **A second look** at every writing job, before the member sees it: a quick check lists facts nobody gave and tired phrases, and gives the text back without them. Anything listed that is still there is taken out in code. If nothing true is left, he gives no text and the question is given back. It must be back 25 seconds after the question; past that, or if it fails, the text goes out on the rule alone and the log says so.
- **The course,** chosen by meaning with plain words behind it (en, it, fr, es, pt, de): text first, then two short lines at most; the member's own voice; the right politeness and country; two languages line for line when the reader speaks another one.

Answers about attached files have the rule but not the second look: the file's facts aren't in words there.

Checks: `test-sigmund-writing.cjs`. Needs the Auth API deploy. The teacher runs the ten check questions live afterwards.
