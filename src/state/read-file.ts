// Reading a file that a person picked for an import.
import { nameFromFile, readList, readWorkbook, type Imported } from '../logic/read-list.ts';
import { isZip, readXlsx } from '../logic/read-xlsx.ts';

/** Reads a spreadsheet or a text file. Throws an error if a spreadsheet is damaged. */
export async function readFile(file: File): Promise<Imported> {
  const name = nameFromFile(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isZip(bytes)) {
    return readWorkbook(await readXlsx(bytes), name);
  }
  return readList(await file.text(), name);
}
