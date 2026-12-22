/* The mark on a fumble's redirected attack (DESIGN.md §4, "Specials"). In a file of its own so the
 * PF1 pipeline can read it without importing the fumble flow, which imports the pipeline. */

import { MODULE_ID } from "../const.mjs";

/** Whether an action use is a fumble's redirected attack. */
export const isFumbleAttack = (actionUse) => !!actionUse?.shared?.useOptions?.[MODULE_ID]?.fumbleAttack;
