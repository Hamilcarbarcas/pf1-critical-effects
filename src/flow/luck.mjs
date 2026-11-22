/* Spending astora-mod luck on a reroll, shared by the weapon fumble (fumble-flow.mjs) and the
 * spell fumble surge (wild/surge-flow.mjs). The two differ only in what they reroll; finding the
 * actor, the API and which luck to spend is the same.
 */

/** astora-mod's luck API, or null when there is none to spend. */
export function luckApi() {
  if (!game.modules.get("astora-mod")?.active) return null;
  return game.astoraMod?.luck ?? null;
}

/** The actor behind a recorded party: its token when it still exists, else the world actor. */
export function partyActor({ tokenUuid = null, actorId = null } = {}) {
  return (tokenUuid ? fromUuidSync(tokenUuid)?.actor : null) ?? (actorId ? game.actors.get(actorId) : null);
}

/**
 * Whether a luck reroll should be offered for this actor at all: a player's character with luck
 * to its name. A monster has none, and a button it can never use is noise.
 */
export function canOfferLuck(actor) {
  const api = luckApi();
  if (!api || !actor?.hasPlayerOwner) return false;
  return (api.sources(actor) ?? []).length > 0;
}

/**
 * Spend one point of the actor's luck, asking which when there are several. Returns the spent
 * source, or null when nothing was spent (having said why).
 */
export async function spendOneLuck(actor) {
  const api = luckApi();
  if (!api || !actor) {
    ui.notifications.warn("pf1-critical-effects: luck can't be spent here.");
    return null;
  }

  const sources = (api.sources(actor) ?? []).filter((s) => s.available > 0);
  if (!sources.length) {
    ui.notifications.warn(`pf1-critical-effects: ${actor.name} has no luck left to spend.`);
    return null;
  }
  const source = sources.length === 1 ? sources[0] : await pickLuckSource(sources);
  if (!source) return null;
  if (!(await api.spend(actor, source.key))) return null; // the API says why
  return source;
}

async function pickLuckSource(sources) {
  const esc = foundry.utils.escapeHTML;
  const options = sources
    .map((s, i) => `<label class="checkbox"><input type="radio" name="source" value="${s.key}"${i ? "" : " checked"}> ${esc(s.label ?? s.key)} (${s.available})</label>`)
    .join("");
  const key = await foundry.applications.api.DialogV2.prompt({
    window: { title: "Spend Luck" },
    content: `<div class="ce-dialog"><p>Spend which luck?</p>${options}</div>`,
    ok: { label: "Reroll", callback: (_event, button) => button.form.querySelector('input[name="source"]:checked')?.value },
    rejectClose: false,
  }).catch(() => null);
  return sources.find((s) => s.key === key) ?? null;
}
