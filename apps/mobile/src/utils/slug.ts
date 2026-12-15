const cyrillicToLatin: Readonly<Record<string, string>> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  ґ: "g",
  д: "d",
  е: "e",
  ё: "yo",
  є: "ye",
  ж: "zh",
  з: "z",
  и: "i",
  і: "i",
  ї: "yi",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

const otherLatin: Readonly<Record<string, string>> = {
  ß: "ss",
  ł: "l",
  ø: "o",
  đ: "d",
  æ: "ae",
  œ: "oe",
};

/**
 * Turns a name typed in Czech, Slovak, Russian or Ukrainian into plain
 * Latin letters: "Nováková" → "novakova", "Анна" → "anna".
 */
function transliterate(value: string): string {
  // Cyrillic first: NFD would split "й" and "ї" into a base letter and a mark.
  return value
    .toLowerCase()
    .replace(/[\u0400-\u04ff]/g, (letter) => cyrillicToLatin[letter] ?? letter)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u0080-\uffff]/g, (letter) => otherLatin[letter] ?? letter);
}

export function normalizeBookingSlug(value: string): string {
  return normalizeBookingSlugInput(value).replace(/-$/, "");
}

/**
 * Normalizes a booking link while the master is still typing. A trailing
 * hyphen stays, otherwise "anna-" would lose its hyphen before "nails" is
 * typed; normalizeBookingSlug removes it once the field is left.
 */
export function normalizeBookingSlugInput(value: string): string {
  return transliterate(value.trimStart())
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-/, "");
}

/** The booking link suggested for a master's name, at most 40 characters. */
export function suggestBookingSlug(name: string): string {
  return normalizeBookingSlug(name).slice(0, 40).replace(/-$/, "");
}
