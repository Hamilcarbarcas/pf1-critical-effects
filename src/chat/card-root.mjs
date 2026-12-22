/* The element our blocks and buttons are added to: PF1's card (`.item-card` for attacks, `.chat-card`
 * for the rest), or one of ours. Falls back to the message content, then the message itself. */
export const cardRoot = (root) =>
  root.querySelector(".message-content > .pf1:is(.item-card, .chat-card), .message-content > .chat-card") ??
  root.querySelector(".message-content") ??
  root;
