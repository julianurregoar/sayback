# SayBack design

A learner can understand a question and still freeze when it’s time to answer. Design for that pause. Give them a way to start, let them choose how much help they need, and make it easy to try again.

## The learning experience

1. **Before signup**, offer a small warmup that demonstrates the learning experience. Make clear when an account becomes necessary. Keep sign-in easy to find for returning learners.
2. **Choose a situation.** Pair each setting with a concrete goal, such as asking a landlord what rent includes. Allow a custom situation in Spanish or English, or free speech when the learner already knows what to discuss.
3. **Start practice.** Explain microphone and transcript handling before starting voice. Keep text available when audio is inconvenient or permission is denied. Give the learner time to answer. Label the active state in words alongside the animated orb.
4. **Offer help in stages.** “I’m stuck” reveals a Spanish translation. Show an English sentence starter and then a possible reply only when requested. Keep the question available while the learner reads. Pause voice input during help.
5. **Review and repeat.** Show the original reply alongside a natural English alternative. Explain the change briefly in Spanish. Let the learner listen, recall the phrase, and repeat the situation. Count learner replies once each, even when several hints were revealed. Keep assisted and independent replies distinct. A transcript cannot establish pronunciation quality.

## Visual language

Use the shared rules in [style.css](apps/web/app/style.css) and the review-specific [CSS module](apps/web/app/report.module.css). The interface should feel like a personal notebook for an adult learner.

| Element      | Treatment                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Page         | Warm paper `#faf9f5`, ink `#222320`, muted text `#676862`, dividers `#deded6`                                              |
| Typography   | Instrument Serif for large headings, with selective italics. Geist Sans for controls, labels, transcripts and explanations |
| Action       | Dark rounded primary button, outlined secondary button, quiet text controls for supporting actions                         |
| Conversation | White dialogue surface, lavender learner replies, pale yellow hints. Always label speakers and assistance                  |
| Illustration | Simple line drawings on pastel scenario cards. Reserve the moving violet and blue orb for the voice identity               |
| Coaching     | Soft green for strengths, lavender for next steps, violet emphasis for improved English                                    |

## Check the interaction

- Resize from a desktop to a phone. At the 760px practice breakpoint the transcript and controls should stay easy to reach. Test long Spanish hints and custom topics without horizontal scrolling.
- Use keyboard navigation. Keep visible focus, meaningful labels for icon buttons, and a clear way back. Ensure reduced motion leaves the voice state understandable.
- Check loading, empty history, denied microphone access and failed requests. Preserve the learner’s work where possible and name the next available action.
