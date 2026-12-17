/** Removes personal details before they are stored or indexed */
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const CARD = /\b(?:\d[ -]?){13,19}\b/g;
const CNIC = /\b\d{5}-\d{7}-\d\b/g;
const PHONE = /(?<![\w])(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{3,4}(?![\w])/g;
const IBAN = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g;

function luhn(digits: string) {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export type RedactionCount = { email: number; phone: number; card: number; id: number };

export function redact(text: string): { text: string; count: RedactionCount } {
  const count: RedactionCount = { email: 0, phone: 0, card: 0, id: 0 };
  let t = text.replace(EMAIL, () => (count.email++, "[email]"));
  t = t.replace(CARD, (m) => {
    const d = m.replace(/\D/g, "");
    if (d.length < 13 || !luhn(d)) return m;
    count.card++;
    return "[card]";
  });
  t = t.replace(CNIC, () => (count.id++, "[id number]"));
  t = t.replace(IBAN, () => (count.id++, "[account]"));
  t = t.replace(PHONE, (m) => {
    const d = m.replace(/\D/g, "");
    // Years, prices and short numbers are not phone numbers
    if (d.length < 9 || d.length > 15 || /^(19|20)\d{2}$/.test(d)) return m;
    count.phone++;
    return "[phone]";
  });
  return { text: t, count };
}

export const redactText = (text: string) => redact(text).text;
