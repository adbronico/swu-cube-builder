// Writes and reads the text of a share link, bit by bit. Each character of a link holds six bits.

/** Characters that every app leaves alone in an address. A character's place is its value, so never change the order. */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BITS_PER_CHARACTER = 6;
/** Whole numbers are cut in pieces of this many bits, each with a bit before it that tells if more follow. */
const PIECE_BITS = 4;
const PIECE = 2 ** PIECE_BITS;
/** How many bits hold the width that suits a list best. */
const WIDTH_BITS = 3;
const WIDTHS = Array.from({ length: 2 ** WIDTH_BITS }, (_item, width) => width);

/** How many bits a number takes in a list of this width, see `list` below. */
const costOf = (value: number, width: number) => Math.floor(value / 2 ** width) + 1 + width;

export class LinkWriter {
  #bits: number[] = [];

  flag(isOn: boolean): void {
    this.#bits.push(isOn ? 1 : 0);
  }

  /** A number that always takes the same space, and has to fit in it. */
  fixed(value: number, width: number): void {
    for (let bit = width - 1; bit >= 0; bit--) {
      this.#bits.push((value >> bit) & 1);
    }
  }

  /** A whole number of any size. Small ones are shorter. */
  whole(value: number): void {
    let left = value;
    while (left >= PIECE) {
      this.flag(true);
      this.fixed(left % PIECE, PIECE_BITS);
      left = Math.floor(left / PIECE);
    }
    this.flag(false);
    this.fixed(left, PIECE_BITS);
  }

  text(value: string): void {
    const bytes = new TextEncoder().encode(value);
    this.whole(bytes.length);
    for (const byte of bytes) {
      this.fixed(byte, 8);
    }
  }

  /**
   * Whole numbers that are about equally large, such as the gaps between card numbers. This is Rice coding: the last
   * few bits of each number are written as they are, and the rest as that many ones and a zero. How many bits are "a
   * few" is tried out for each list. The reader has to know how long the list is.
   */
  list(values: number[]): void {
    const total = (width: number) => values.reduce((sum, value) => sum + costOf(value, width), 0);
    const best = WIDTHS.reduce((a, b) => (total(b) < total(a) ? b : a));
    this.fixed(best, WIDTH_BITS);
    for (const value of values) {
      for (let ones = Math.floor(value / 2 ** best); ones > 0; ones--) {
        this.flag(true);
      }
      this.flag(false);
      this.fixed(value % 2 ** best, best);
    }
  }

  toString(): string {
    let text = '';
    for (let start = 0; start < this.#bits.length; start += BITS_PER_CHARACTER) {
      let value = 0;
      for (let bit = start; bit < start + BITS_PER_CHARACTER; bit++) {
        value = value * 2 + (this.#bits[bit] ?? 0);
      }
      text += ALPHABET[value];
    }
    // Some chat apps take a mark at the end for punctuation, and leave it out of the link.
    return /[-_]$/.test(text) ? text + ALPHABET[0] : text;
  }
}

/** Reads what a `LinkWriter` wrote, in the same order. Throws an error if the text is damaged or ends too soon. */
export class LinkReader {
  #text: string;
  #position = 0;

  constructor(text: string) {
    this.#text = text;
  }

  flag(): boolean {
    const character = this.#text[Math.floor(this.#position / BITS_PER_CHARACTER)];
    const value = character ? ALPHABET.indexOf(character) : -1;
    if (value < 0) {
      throw new Error('This link is damaged.');
    }
    const bit = BITS_PER_CHARACTER - 1 - (this.#position % BITS_PER_CHARACTER);
    this.#position++;
    return ((value >> bit) & 1) === 1;
  }

  fixed(width: number): number {
    let value = 0;
    for (let bit = 0; bit < width; bit++) {
      value = value * 2 + Number(this.flag());
    }
    return value;
  }

  whole(): number {
    let value = 0;
    let scale = 1;
    let hasMore = true;
    while (hasMore) {
      hasMore = this.flag();
      value += this.fixed(PIECE_BITS) * scale;
      scale *= PIECE;
    }
    return value;
  }

  text(): string {
    const bytes: number[] = [];
    for (let left = this.whole(); left > 0; left--) {
      bytes.push(this.fixed(8));
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  }

  list(length: number): number[] {
    const width = this.fixed(WIDTH_BITS);
    const values: number[] = [];
    while (values.length < length) {
      let ones = 0;
      while (this.flag()) {
        ones++;
      }
      values.push(ones * 2 ** width + this.fixed(width));
    }
    return values;
  }
}
