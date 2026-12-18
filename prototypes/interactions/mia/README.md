# Mia’s animated portrait

**Discontinued.** This experiment replaced the practice orb with a portrait that blinked, nodded and changed mouth shapes in response to the coach’s audio. The motion and approximate lip sync didn’t feel natural enough to keep. SayBack retains the orb.

[Watch the recorded interaction](preview.mp4) to review the prototype without running any code.

## Archived files

- `preview.mp4` captures the demo with Mia’s introduction.
- `mia-motion.mp4` contains the six synchronized expression tracks rendered from Mia’s portrait using LivePortrait.
- `source.patch` preserves the original components, audio integration and browser test based on commit `7fb45e9`.

To inspect the original code in isolation, run these commands from the repository root. They create a separate, detached checkout.

```sh
git worktree add --detach ../sayback-mia-demo 7fb45e9
git -C ../sayback-mia-demo apply "$PWD/prototypes/interactions/mia/source.patch"
cp prototypes/interactions/mia/mia-motion.mp4 ../sayback-mia-demo/apps/web/public/coaches/
```

The archived checkout uses the original setup instructions in its README. Its preview route was `/mia-preview`.
