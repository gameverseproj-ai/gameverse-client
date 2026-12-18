# Game art and reward feedback

All seven games share a short reward language: warm trophy, a game-colored halo, one particle burst, an eased amount reveal and an original four-note bell arpeggio. Existing art receives stronger colored rim light, glossy highlights and deeper frames. Gameplay surfaces retain their contrast.

| Game | Accent | Celebration trigger |
| --- | --- | --- |
| Snake | Mint / honey | Positive settled receipt, at the existing result reveal |
| 2048 | Amber / gold | Accepted winning move and the run's earned Temple Points |
| Tetris | Violet / pink | Positive settled Tetris Points |
| Power | Coral / orange | Saved stage or record; actual strength gained on a completed set |
| Sort | Cyan / candy colors | Completed puzzle, without a currency award |
| Tennis | Lime / gold | Confirmed match reward, training power or practice endurance gain |
| Monstrocity | Mint / gold | Completed search inventory delta; existing item reveal plus shared sound |

The global host is `src/app/shared/rewards/reward-celebration.component.*`. `RewardFeedbackService` accepts stable event IDs and suppresses duplicates within a bounded recent-event history. The effect lasts 3.2 seconds, never captures clicks or focus, clears on navigation/hidden tabs, and replaces an older effect when another award arrives. A missing amount denotes an achievement, never invented currency. Existing result screens retain complete receipts when several reward types are awarded together.

Monstrocity keeps its individual loot cards and uses `visual: false` to avoid duplicate overlays. Its existing client-engine/checkpoint synchronization behavior is unchanged; the effect follows the accepted gameplay snapshot, not a new persistence guarantee.

Sound unlocks only from a user gesture and respects each game's sound switch. Turning sound off disconnects the active notes. No new audio downloads or licenses are needed. The effect has a static reduced-motion variant; the screen-reader announcement uses the final amount once rather than announcing every count-up frame. Existing English/Russian/Hebrew/Arabic translations are reused.

Validation: production build; targeted reward, Snake, Temple, Sort, Tennis and loot tests; live Sort completion at mobile width. `output/rewards/sort-reward-mobile.jpg` shows the live reward effect. Production build in this workstation required `CI=true` to avoid its local LMDB cache crash and network access for the project's existing Google Fonts.
