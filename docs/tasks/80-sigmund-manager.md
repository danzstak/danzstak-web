# 80 · Sigmund, curious and working like a manager

**Owner, 26 Dec 2026** (to Sigmund's teacher): "builder needs to make sure sigmund is curious and wants to learn and give user the best manager agent it can be." The teacher wrote the course (a curious manager, private bucket). The rest is Claude's design.

## Built (parts 1 and 2), `sigmund-manager.mjs`

- **Curious.** Help first, then at most one question, the one that would change his advice most. None after a small question. He never asks for what DanzStak already has.
- **Asks later, once.** When a member says something is coming (a show, a release), he keeps a note with the day after it. When that day has come he asks how it went, once, and the note goes. It sits with the other notes in What Sigmund remembers, where the member can delete it. Not asked within 30 days: dropped.
- **The week.** "What should I do this week" and questions that depend on it read the signed-in member's own desk: confirmed shows, shows just played, clubs that answered, follow-ups due. The dates and fees are worked out in code. Three things at most, in order. DanzStak doesn't know if a fee was paid, so he asks.
- **A go-getter** (owner, 26 Dec: "sigmund needs to be a risk taker as well. he is a go getter"). Asked how to get further, he leads with one bold move that fits the act: what it could win, the worst that can happen, the cheap way to try it, and the first piece written now. After a no he has the next door ready. He never risks rent, safety, the law, a signed deal, debt, paying to play or a made-up number.
- **Honest.** He works like a manager; he is not a licensed agent or a legal manager. No promises.

Another member's desk is never read, and the connector in other AI apps has none.

## Not built (part 3, learning from gaps)

Counting by topic the questions he couldn't answer, and answers marked wrong, for the teacher's daily lesson. Topics and counts only. It needs new privacy words first, which are the owner's to OK (QUEUE row SIGMUND-LEARNS).

Checks: `test-sigmund-manager.cjs`. Needs the Auth API deploy. The course's seven check questions are run live by the teacher afterwards.
