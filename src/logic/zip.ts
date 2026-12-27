// Puts files together in a zip, without making them smaller. An Excel file is one of these.

/** What a byte adds to a checksum, for each of its 256 values. */
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value;
});

/** The CRC-32 checksum that a zip stores for each file. Programs refuse the file if it is wrong. */
function checksum(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return ~crc >>> 0;
}

const two = (value: number) => [value & 0xff, (value >>> 8) & 0xff];
const four = (value: number) => [...two(value), ...two(value >>> 16)];

const LOCAL_HEADER = 0x04034b50;
const DIRECTORY_HEADER = 0x02014b50;
/** Marks the end of every zip. */
export const DIRECTORY_END = 0x06054b50;
const ZIP_VERSION = 20;
const UTF8_NAMES = 0x0800;
const NOT_COMPRESSED = 0;
/** 1 January 1980, the first day a zip can hold. The same cube then always gives the same file. */
const MIDNIGHT = 0;
const FIRST_DAY = 0x21;

/** A zip of the given texts, by their path in it. */
export function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const contents: (Uint8Array | number[])[] = [];
  const directory: number[] = [];
  let offset = 0;

  for (const [path, text] of Object.entries(files)) {
    const name = encoder.encode(path);
    const data = encoder.encode(text);
    // The same facts are written twice: before the file itself, and in the directory at the end.
    const facts = [
      ...two(ZIP_VERSION),
      ...two(UTF8_NAMES),
      ...two(NOT_COMPRESSED),
      ...two(MIDNIGHT),
      ...two(FIRST_DAY),
      ...four(checksum(data)),
      ...four(data.length), // compressed
      ...four(data.length), // and not
      ...two(name.length),
      ...two(0), // no extra fields
    ];
    const header = [...four(LOCAL_HEADER), ...facts, ...name];
    contents.push(header, data);

    const noCommentOrAttributes = [...two(0), ...two(0), ...two(0), ...four(0)];
    directory.push(...four(DIRECTORY_HEADER), ...two(ZIP_VERSION), ...facts);
    directory.push(...noCommentOrAttributes, ...four(offset), ...name);
    offset += header.length + data.length;
  }

  const count = Object.keys(files).length;
  const end = [
    ...four(DIRECTORY_END),
    ...two(0), // this is the only disk
    ...two(0),
    ...two(count),
    ...two(count),
    ...four(directory.length),
    ...four(offset),
    ...two(0), // no comment
  ];

  const whole = new Uint8Array(offset + directory.length + end.length);
  let position = 0;
  for (const part of [...contents, directory, end]) {
    whole.set(part, position);
    position += part.length;
  }
  return whole;
}
