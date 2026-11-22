/* The wild surge result card (WILD-SURGE.md, phases 2 and 3).
 *
 * Same posture as the fumble and crit results (card-mutate.mjs): the result lives in a message flag
 * and is drawn from it on every render, so it reads the same for every client and survives a
 * reload. The card itself is a bare container naming who cast and at whom.
 *
 * A surge may be several results (a chain), so the block lists the draw's nodes in the order they
 * were drawn, indented by depth. A card may carry several surges (phase 3: a spell attack card that
 * fumbled one ray and crit another), one block each, in the order they landed. A Wild Surge table result says who it lands on, and the GM gets a
 * swap button on each one (§3): a wrong polarity call costs one click.
 */

import { MODULE_ID } from "../const.mjs";
import { RECIPIENT_CASTER, RECIPIENT_TARGET } from "./surge-chain.mjs";
import { renderExecution } from "../chat/effect-block.mjs";
import { bindDamageAnchors } from "../flow/effect-apply.mjs";
import { updateButtons } from "../chat/card-buttons.mjs";
import { postSave, removeSave, saveSlotFor, SURGE_SCOPE_PREFIX } from "../flow/save-request.mjs";

const RESULTS_FLAG = "surgeResults";
/** Phase 2's single-result key, read as a one-item list. Never written any more. */
const LEGACY_FLAG = "surgeResult";
export const SURGE_RESULT_CLASS = "ce-surge-result";

/**
 * Every surge recorded on a card, in the order they landed. A standalone card holds one; an attack
 * card may hold two (a multi-ray spell that fumbles one ray and crits another).
 */
export function getSurgeResults(message) {
  const list = message?.getFlag(MODULE_ID, RESULTS_FLAG);
  if (Array.isArray(list)) return list;
  const legacy = message?.getFlag(MODULE_ID, LEGACY_FLAG);
  return legacy ? [{ id: "legacy", ...legacy }] : [];
}

/**
 * One drawn result's scope class: what its apply buttons mount under and its save slot is named for,
 * so two results on one card (or one chain) never share either.
 */
export const nodeScope = (resultId, index) => `${SURGE_SCOPE_PREFIX}${resultId}-${index}`;

/** The party a node's mechanics land on: its Wild Surge recipient, else its entry's, else the caster. */
export const partyFor = (result, node) => ((node.applyTo ?? node.recipient) === RECIPIENT_TARGET ? result.target : result.caster);

/** The luck reroll's mount inside one result's block. */
export const luckMount = (resultId) => `.${SURGE_RESULT_CLASS}[data-result="${resultId}"] .ce-surge-luck`;

/* The whole list, written back. Clears the legacy key on the way, so a phase 2 card that is
 * swapped or rerolled moves to the new shape rather than being drawn twice. */
async function writeResults(message, results) {
  const updates = { [`flags.${MODULE_ID}.${RESULTS_FLAG}`]: results };
  if (message.getFlag(MODULE_ID, LEGACY_FLAG)) updates[`flags.${MODULE_ID}.-=${LEGACY_FLAG}`] = null;
  await message.update(updates);
}

/**
 * A card of its own for a surge with no attack card behind it (the quick action, a hand-picked
 * spell fumble).
 *
 * @param {object} opts
 * @param {object} opts.result   the full result record (see surge-flow.mjs `recordSurge`)
 * @param {object|null} [opts.speaker]
 */
export async function createSurgeResultCard({ result, speaker = null }) {
  const esc = foundry.utils.escapeHTML;
  const caster = esc(result.caster?.name ?? "–");
  const target = result.target?.name ? ` <i class="fa-solid fa-arrow-right"></i> ${esc(result.target.name)}` : "";
  const content = `
    <div class="ce-surge-card chat-card">
      <header class="ce-fumble-card-header">
        <span class="ce-fumble-card-parties">${caster}${target}</span>
      </header>
    </div>`;
  return ChatMessage.create({
    content,
    ...(speaker ? { speaker } : {}),
    flags: { [MODULE_ID]: { [RESULTS_FLAG]: [result] } },
  });
}

/** GM-side: add a surge to a card that already exists (the spell's attack card). */
export async function addSurgeResult(message, result) {
  await writeResults(message, [...getSurgeResults(message), result]);
}

/** GM-side: put a new result where an old one was (a luck reroll). */
export async function replaceSurgeResult(message, resultId, result) {
  const results = getSurgeResults(message);
  if (!results.some((r) => r.id === resultId)) return false;
  await writeResults(message, results.map((r) => (r.id === resultId ? result : r)));
  return true;
}

/**
 * GM-side: send one Wild Surge result to the other party. A result with mechanics takes them along:
 * its apply buttons are re-aimed, and its save (if nobody has rolled it yet) is posted again to the
 * new party.
 */
async function swapRecipient(message, resultId, index) {
  const results = getSurgeResults(message);
  const result = results.find((r) => r.id === resultId);
  const node = result?.nodes?.[index];
  if (!node?.recipient) return;
  const recipient = node.recipient === RECIPIENT_CASTER ? RECIPIENT_TARGET : RECIPIENT_CASTER;
  const swapped = { ...node, recipient, applyTo: node.execution ? recipient : node.applyTo, swapped: !node.swapped };
  const nodes = result.nodes.map((n) => (n.index === index ? swapped : n));
  await writeResults(message, results.map((r) => (r === result ? { ...r, nodes } : r)));

  if (!node.execution || node.execution.recipient === "selection") return;
  const party = partyFor(result, swapped) ?? {};
  const scope = nodeScope(resultId, index);
  await updateButtons(message, (list) => list.map((d) => {
    if (!String(d.mount ?? "").includes(scope)) return d;
    return { ...d, data: { ...d.data, targetActorId: party.actorId ?? null, targetTokenId: party.tokenId ?? null } };
  }));

  const slot = saveSlotFor(scope);
  const embed = game.pf1RollRequests?.getEmbed?.(message, slot);
  // A targeted save records who rolled it in `usedActorIds` (pf1-roll-requests' slot check).
  const rolled = (embed?.usedActorIds ?? []).length > 0;
  if (node.execution.save?.dc && !rolled) {
    await removeSave(message, slot);
    const token = party.tokenId ? canvas.scene?.tokens?.get(party.tokenId) : null;
    await postSave(message, { dc: node.execution.save.dc, type: node.execution.save.type ?? "fort", token, slot });
  }
}

/** GM-side: instead of the spell, or in addition to it. */
async function flipResolution(message, resultId) {
  const results = getSurgeResults(message);
  await writeResults(message, results.map((r) =>
    r.id === resultId ? { ...r, resolution: r.resolution === "instead" ? "addition" : "instead" } : r));
}

/**
 * Mark a spell's card when a surge recorded on it came instead of the spell: a banner, and the
 * spell's own rows and buttons dimmed. Only dimmed: they still work, because the GM may rule
 * otherwise, and flipping the surge back clears it.
 */
function markReplaced(message, root, results) {
  const replaced = results.some((r) => r.resolution === "instead" && (r.sourceMessageId ?? null) === message.id);
  if (!replaced) return;
  const card = root.querySelector(".chat-card") ?? root.querySelector(".message-content");
  if (!card || card.querySelector(".ce-spell-replaced-banner")) return;
  card.classList.add("ce-spell-replaced");
  const banner = el("div", "ce-spell-replaced-banner");
  banner.append(el("i", "fa-solid fa-hurricane"), document.createTextNode(` ${game.i18n.localize("CRITICAL_EFFECTS.Surge.Resolution.Banner")}`));
  card.prepend(banner);
}

/**
 * GM-side: take a result's buttons and saves off the card, before a luck reroll replaces it. The
 * new result brings its own.
 */
export async function clearResultMechanics(message, result) {
  const prefix = `${SURGE_SCOPE_PREFIX}${result.id}-`;
  await updateButtons(message, (list) => list.filter((d) => !String(d.mount ?? "").includes(prefix)));
  for (const node of result.nodes ?? []) {
    if (node.execution?.save) await removeSave(message, saveSlotFor(nodeScope(result.id, node.index)));
  }
}

function enrichInto(element, html) {
  const editor = foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
  Promise.resolve(editor.enrichHTML(html, { rollData: {} }))
    .then((enriched) => { element.innerHTML = enriched; })
    .catch((err) => {
      console.error(`${MODULE_ID} | could not enrich surge prose:`, err);
      element.textContent = html;
    });
}

const tableLabel = (key) => game.i18n.localize(`CRITICAL_EFFECTS.Surge.Table.${key}`);

function el(tag, className, text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function renderNode(node, result, message) {
  const row = el("div", "ce-surge-node");
  row.dataset.node = String(node.index);
  // The scope the node's buttons and save are addressed by (nodeScope); a class so the shared
  // mount selectors (`.${scope} …`) find it, and a data attribute for the damage anchors.
  const scope = nodeScope(result.id, node.index);
  row.classList.add(scope);
  row.dataset.ceScope = scope;
  row.style.setProperty("--ce-surge-depth", String(node.depth));
  if (node.chained) row.classList.add("ce-surge-chain");

  const head = el("div", "ce-surge-node-head");
  head.append(el("span", "ce-surge-roll", `${tableLabel(node.table)} ${node.total}`));
  head.append(el("span", "ce-fumble-name", node.name ?? game.i18n.format("CRITICAL_EFFECTS.Surge.Unmapped", { total: node.total })));
  row.append(head);

  if (node.text) {
    const prose = el("div", node.chained ? "ce-effect-note" : "ce-effect-text");
    row.append(prose);
    enrichInto(prose, node.text);
  }

  if (node.picks?.length) {
    const picks = el("div", "ce-surge-picks");
    for (const pick of node.picks) {
      const line = el("div", "ce-surge-pick");
      line.append(el("span", "ce-surge-pick-label", `${pick.label}: `));
      line.append(el("strong", null, pick.text ?? String(pick.total)));
      if (pick.text) line.append(el("span", "ce-surge-pick-roll", ` (${pick.formula}: ${pick.total})`));
      picks.append(line);
    }
    row.append(picks);
  }

  if (node.note) row.append(el("div", "ce-effect-note", node.note));
  if (node.mechanicsNote) row.append(el("div", "ce-effect-note ce-surge-mechanics-note", node.mechanicsNote));

  if (node.execution) {
    renderExecution(row, node.execution, { scope, message });
    // Read back from the card at click time, so a swap or reroll since the render is respected.
    bindDamageAnchors(row, message, (m) => getSurgeResults(m).find((r) => r.id === result.id)?.nodes?.[node.index]?.execution ?? null);
  }

  if (node.recipient) {
    const line = el("div", "ce-surge-recipient");
    const who = node.recipient === RECIPIENT_TARGET
      ? result.target?.name ?? game.i18n.localize("CRITICAL_EFFECTS.Surge.NoTarget")
      : result.caster?.name ?? "–";
    line.append(el("i", "fa-solid fa-location-crosshairs"));
    line.append(document.createTextNode(` ${game.i18n.format("CRITICAL_EFFECTS.Surge.LandsOn", { name: who })}`));

    if (game.user.isGM) {
      const polarity = node.polarity ? game.i18n.localize(`CRITICAL_EFFECTS.Surge.Polarity.${node.polarity}`) : "?";
      line.append(el("span", "ce-surge-polarity", polarity + (node.swapped ? `, ${game.i18n.localize("CRITICAL_EFFECTS.Surge.Swapped")}` : "")));
      const swap = el("button", "ce-card-btn ce-surge-swap");
      swap.type = "button";
      swap.append(el("i", "fa-solid fa-right-left"), document.createTextNode(` ${game.i18n.localize("CRITICAL_EFFECTS.Surge.Swap")}`));
      swap.addEventListener("click", () => {
        swapRecipient(message, result.id, node.index).catch((err) => {
          console.error(`${MODULE_ID} | swapping the surge's recipient failed:`, err);
          ui.notifications.error(`${MODULE_ID}: the swap failed, see the console.`);
        });
      });
      line.append(swap);
    }
    row.append(line);
  }

  return row;
}

function renderResult(result, message) {
  const block = el("div", SURGE_RESULT_CLASS);
  block.dataset.result = result.id ?? "";

  const header = el("div", "ce-fumble-result-header");
  header.append(el("span", "ce-fumble-label", game.i18n.localize("CRITICAL_EFFECTS.Surge.ResultLabel")));
  const first = result.nodes[0];
  // A luck reroll shows both dice: the one that was spent away and the one that stands.
  const rolled = result.rerolledFrom != null
    ? game.i18n.format("CRITICAL_EFFECTS.Surge.Rerolled", { from: result.rerolledFrom, to: first.total })
    : result.choseFrom?.length
      ? game.i18n.format("CRITICAL_EFFECTS.Surge.Chose", { total: first.total, from: result.choseFrom.join(", ") })
      : `${first.total}`;
  header.append(el("span", "ce-fumble-total", `${tableLabel(first.table)} d100: ${rolled}`));
  block.append(header);

  // Instead of the spell, or in addition to it (§5.5). The GM flips it here.
  if (result.resolution) {
    const line = el("div", `ce-surge-resolution is-${result.resolution}`);
    line.append(el("i", result.resolution === "instead" ? "fa-solid fa-ban" : "fa-solid fa-plus"),
      document.createTextNode(` ${game.i18n.localize(`CRITICAL_EFFECTS.Surge.Resolution.${result.resolution}`)}`));
    if (game.user.isGM) {
      const flip = el("button", "ce-card-btn ce-surge-resolution-flip");
      flip.type = "button";
      flip.append(el("i", "fa-solid fa-right-left"), document.createTextNode(` ${game.i18n.localize("CRITICAL_EFFECTS.Surge.Resolution.Flip")}`));
      flip.addEventListener("click", () => {
        flipResolution(message, result.id).catch((err) => {
          console.error(`${MODULE_ID} | changing the surge's resolution failed:`, err);
          ui.notifications.error(`${MODULE_ID}: that change failed, see the console.`);
        });
      });
      line.append(flip);
    }
    block.append(line);
  }

  // The luck reroll's mount: emitted always, empty unless the offer stands.
  block.append(el("div", "ce-surge-luck"));

  for (const node of result.nodes) block.append(renderNode(node, result, message));
  return block;
}

/** Register before card-buttons, like the other result renderers (critical-effects.mjs). */
export function registerSurgeCard() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const results = getSurgeResults(message).filter((r) => r?.nodes?.length);
    if (!results.length) return;

    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root || root.querySelector(`.${SURGE_RESULT_CLASS}`)) return;

    try {
      const container = root.querySelector(".chat-card") ?? root.querySelector(".message-content") ?? root;
      for (const result of results) container.appendChild(renderResult(result, message));
      markReplaced(message, root, results);
    } catch (err) {
      console.error(`${MODULE_ID} | drawing the wild surge result failed:`, err);
    }
  });
}
