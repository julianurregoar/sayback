# SayBack product core

**Help someone answer the next question they hear in English.**

My daughter moved to Toronto. She often understands what someone asks her, then freezes when it’s her turn to speak. I wanted her to be able to rehearse that moment in private, get help in Spanish and try again before she has to do it in public.

SayBack is for Spanish-speaking adults beginning to use English in daily life. A useful outcome might be as small as asking a landlord one follow-up question without reaching for a translation.

## Why we use AI coach avatars

We use coach avatars to make speaking practice feel more personal and to encourage learners to come back. Each avatar gives an AI practice partner a recognizable face, name, voice and conversation style. The coaches are fictional AI characters. No human tutor is on the other end.

- **Make the first reply easier.** Before signing up or turning on the microphone, a learner can hear each voice and choose someone they feel comfortable speaking with.
- **Give learners a reason to return.** Seeing a familiar face at sign-in and in the practice room is meant to make a second session feel like picking up where they left off. The learner’s saved reviews and next exercise give that return a purpose.
- **Keep practice interesting as needs change.** A learner might start with Mia’s patient prompts and switch to James for a job interview. They keep their progress while trying a different conversational style.

Our engagement goal is for learners to **start speaking, come back and try again**. Playing a voice preview tells us someone explored a coach. It cannot tell us whether the learner felt comfortable enough to answer.

## What coaching looks like

Imagine a learner preparing to view an apartment. This is an illustrative exchange.

| Moment               | Experience                                                                                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Set a goal           | The learner wants to find out whether electricity is included in the rent.                                                                                                                               |
| Try first            | Playing the landlord, Mia asks, “Do you have any questions about the rent?” She waits for a reply.                                                                                                       |
| Get just enough help | The learner taps **I’m stuck** and sees “¿Tienes alguna pregunta sobre el alquiler?” They can ask for “Is electricity…” and then “Is electricity included in the rent?”                                  |
| Keep talking         | The learner says, “Electricity is include?” Mia answers as the landlord and keeps the conversation going.                                                                                                |
| Review               | The coach recognizes that the learner asked about a specific cost. The review pairs their words with “Is electricity included?” and explains “Para preguntar, empieza con ‘is’. Aquí se usa ‘included’.” |
| Try again            | The learner listens, hides the example and writes it from memory. In another conversation they try asking about water in their own words.                                                                |

The last step is the product bet. Remembering one example is useful. Being able to adapt it to a new question is the outcome we want to hear about from learners.

## How practice works today

1. **Start before signup.** Choose a coach, hear a voice preview and try two guided replies. Spanish translations and short explanations are available. The learner can save the warm-up to an account or skip it. Recognizing a natural answer in a warm-up is a different skill from producing one in conversation.
2. **Choose a real situation.** Pick a scenario, describe one in English or Spanish, or start free speech. The learner can use live voice or text. The interface can switch languages while practice stays in English.
3. **Protect the learner’s turn.** The AI plays the other person, asks one short question at a time and follows the learner’s answer. The learner decides when to reveal help. Opening hints pauses the microphone. Text practice allows a retry of the last exchange.
4. **Give specific feedback after the conversation.** The review names a strength, offers up to three improvements and gives one next exercise. Each correction must match a complete learner turn in the transcript. The suggested English should preserve the learner’s meaning, with a short explanation in Spanish.
5. **Make another attempt easy.** The learner can review phrases, repeat the situation, or return through History. The practice room can suggest a topic to revisit based on recent attempts.

### What changes with the coach

| AI coach | Conversation style                                                    |
| -------- | --------------------------------------------------------------------- |
| Mia      | Warm and patient. Offers a simple choice when the learner gets stuck. |
| Oliver   | Calm and clear. Uses short, concrete sentences.                       |
| Zoe      | Playful and energetic. Responds with enthusiasm.                      |
| James    | Focused and direct. Asks practical follow-up questions.               |
| Lily     | Relaxed and friendly. Uses casual everyday expressions.               |

The choice changes the voice and conversation instructions. All five coaches use the same review criteria. Learners can preview another voice between sessions and save their preference without losing their practice history.

## A Toronto passport for practice

The [Practice Passport](../apps/api/src/services/passport.ts) gives learners a souvenir of a conversation they finished. Selecting a stamp shows its goal and, from the practice room, opens a way to try it. A completed review shows which stamps that conversation earned.

| Stamp                  | What earns it                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| First words            | Finish a conversation with at least one learner reply.                                                    |
| Six Toronto situations | Finish the café, apartment, interview, neighbour, streetcar or shopping scenario. Each has its own stamp. |
| Open mic               | Finish a free speech conversation.                                                                        |
| Second take            | Finish the same topic twice.                                                                              |
| Keep it going          | Give at least five replies in a single finished conversation.                                             |

Voice and text count equally. Asking for help never costs a stamp. A single coffee run can earn both First words and the café stamp. Each stamp appears once with the date of the earliest qualifying saved review. The collection uses the entire saved history. Deleting a review can move the date or remove a stamp if no other review qualifies.

The collection rewards showing up and trying something. It does not measure fluency. We want to learn whether seeing an uncollected stamp encourages someone to try a new situation or revisit a difficult one. Missing a day has no penalty.

## What counts as progress

**The question we care about is whether a learner can handle a familiar situation with less help while still saying what they mean.** Asking for help is a normal part of practice. A learner who uses a hint to ask a harder question may be making progress too.

A completed review shows the number of learner replies, how many used help and how many were independent. A reply with three hints is still one assisted reply. Independent means the learner opened no hints for that reply. It says nothing on its own about accuracy or pronunciation.

### How SayBack chooses what to revisit

The app looks at the latest attempt for each topic among the 30 most recent reviews. It adds the number of hint steps used across replies and one point per reply whose text matches a correction. It divides that total by the number of learner replies. The highest positive result gets the suggestion. The more recent topic wins a tie. If every result is zero, the app makes no suggestion.

| Example apartment practice | Replies | With help | Hint steps | Replies matching a correction | Priority |
| -------------------------- | ------: | --------: | ---------: | ----------------------------: | -------: |
| First attempt              |       4 |         2 |          3 |                             1 |     1.00 |
| Later attempt              |       4 |         1 |          1 |                             0 |     0.25 |

The later attempt replaces the earlier one for recommendations. The learner can still open both reviews. Priority is an internal sorting rule. The interface makes no claim about fluency or a language level. Different prompts, recognition mistakes and the difficulty of a learner’s answers can all change the result.

### What SayBack remembers

Completed sessions save the transcript and review to the learner’s account. Learners can delete individual reviews. Leaving before review discards the session. SayBack does not store raw microphone audio. OpenAI processes speech and text. Encourage fictional details during rehearsal.

The recall exercise runs locally. The app does not track long-term recall, verify what happened outside the app or assess pronunciation. The learner stories on the landing page are fictional examples.

## Daily streak

The flame in the signed-in navbar tracks consecutive days across the product. Tap it to check today’s status. Saving the initial warm-up, finishing a reviewed voice or text conversation, or checking in at any Toronto stop counts once per Toronto calendar day. Multiple activities share the same day. Missing an entire day resets the streak. Opening the app or reading a past review gives no credit. A learner can keep practicing at home without location access.

## Explore Toronto

Can practice help someone try English outside the app? Give the learner a familiar stamp, a nearby place and one phrase they can try. A learner might rehearse ordering a coffee, go to Harbourfront Centre and check in, then tell their coach what happened. They can also talk about what made them hesitate. No purchase, entry ticket or conversation with a stranger is required.

The practice room opens with **Explore Toronto**. Its dedicated map at `/explore` lets learners pick a place to rehearse or tap **Collect nearby** without picking a pin. The browser finds the nearest stop from one reading. Once today’s check-in is complete it prioritizes unvisited stops. If the learner is too far away, the map selects that stop and shows the remaining distance. The server verifies every award.

**My Toronto stamps** shows the collected count and all ten locations. Each stamp links back to its map pin. A repeat visit can keep the daily streak going. Practice at home leaves all stops available for the first check-in of the day.

The ten practice stamps stay available from anywhere. Each has a second, independent city mark earned by checking in near its pin. The passport shows a green map icon for that visit. Removing the mark leaves conversation reviews alone. Deleting a review leaves the city mark alone.

| Existing stamp    | Toronto stop              |
| ----------------- | ------------------------- |
| First words       | Nathan Phillips Square    |
| Coffee run        | Harbourfront Centre       |
| Apartment viewing | Berczy Park               |
| First interview   | Toronto Reference Library |
| Meet a neighbour  | Toronto Music Garden      |
| On the streetcar  | Union Station             |
| At the counter    | St. Lawrence Market       |
| Open mic          | CN Tower                  |
| Second take       | Royal Ontario Museum      |
| Keep it going     | Grange Park               |

The [city service](../apps/api/src/services/city.ts) accepts a recent browser reading within 100 metres with reported accuracy of 50 metres or better. Readings are approximate and can be simulated. The app requests location only on a deliberate check-in. Google Maps displays fixed public pins. The location reading goes to SayBack for validation and is excluded from the database and coach prompts. The stored account and stamp code still imply a visit to a specific place. Learners can delete visits individually. The streak is a separate record containing the last active Toronto date, the number of consecutive days, whether that day included a visit and whether the warm-up has already counted. Removing a stamp leaves that record intact. A check-in measures reported proximity. Any conversation outside the app is self-reported.

## What to test next

These are product hypotheses for future work.

- **Do avatars help learners start and return?** Compare the avatar picker with a version offering the same names, voices and styles without portraits. Track the share of first-time visitors who make a first practice reply and the share of first-time completers who return for another session within seven days. Ask learners what made them comfortable or hesitant. We have no measured engagement lift yet.
- **Did practice transfer to real life?** After a repeat session, ask “Did you get to try this outside SayBack?” Let the learner describe what happened or skip the question.
- **Can the learner adapt the phrase?** Revisit the same goal with a different question or speaker. Compare the learner’s intent and the help they requested across attempts.
- **Does a visible comparison help?** Show two attempts side by side with the learner’s own words and hint use. Ask whether the comparison makes the next practice goal clearer.

A useful first measure would be the share of learners who complete a second attempt at the same topic within seven days of their first review. Pair it with examples of what learners managed to say. Returning to practice alone cannot establish learning.

## Implementation references

- [Coach instructions, hints and review validation](../apps/api/src/services/coach.ts)
- [Reply counts and practice recommendations](../apps/api/src/services/learning.ts)
- [Warm-up](../apps/web/app/warmup.tsx), [live practice](../apps/web/app/practice.tsx) and [review and recall](../apps/web/app/report.tsx)
- [Interaction and visual design](../DESIGN.md) and [setup and limitations](../README.md)
