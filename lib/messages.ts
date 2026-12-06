// Message previews: how a reminder would look as a text message (SMS) or a
// WhatsApp message. Nothing is sent in the demo. For SMS, the length decides
// how many messages the phone network bills: 160 plain Latin characters fit
// in one (153 each when split), but any other letter, Arabic included,
// switches the whole message to 70 (67 when split).

// The GSM 7-bit alphabet phones use for plain SMS. Characters in EXTENDED
// take two places.
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€";

export type SmsSize = { characters: number; messages: number; plain: boolean };

export function smsSize(text: string): SmsSize {
  const chars = [...text];
  const plain = chars.every((c) => GSM_BASIC.includes(c) || GSM_EXTENDED.includes(c));
  if (plain) {
    const units = chars.reduce((n, c) => n + (GSM_EXTENDED.includes(c) ? 2 : 1), 0);
    return { characters: chars.length, messages: units <= 160 ? 1 : Math.ceil(units / 153), plain };
  }
  const units = chars.length;
  return { characters: units, messages: units <= 70 ? 1 : Math.ceil(units / 67), plain };
}

/** "142 characters, 1 text message" */
export function smsSizeLine(size: SmsSize): string {
  return `${size.characters} characters, ${size.messages} text ${size.messages === 1 ? "message" : "messages"}`;
}
