import { readFileSync, writeFileSync, readdirSync } from "node:fs";

// Calling codes from the rules, packed four chars per row: the code
// zero padded to three digits, then a letter. The letter is a pattern
// index times two plus the trunk flag, offset from A. A pattern is the
// allowed national lengths as a bitmask over length minus six, in this
// order: {10} {8,9,10} {9} {8,9} {6..11} {9,10} {8} {7,8,9} {10,11}
// {8,10}. tab[code] holds that mask, with bit 6 set when the country
// has a trunk 0 to drop.
const rows = "001A020D027F030A031F032H033F034E039I040F041F044L045M046P047M048E049J051H052A055R056E060D061F064D065M066H081L082D084L086R090B091B092L094F212F234T254F351E353P380F420E852M886H966F971H972H";
const masks = [16, 28, 8, 12, 63, 24, 4, 14, 48, 20];
const tab = new Uint8Array(1000);
for (let i = 0; i < 184; i += 4) {
  const code =
    (rows.charCodeAt(i) - 48) * 100 +
    (rows.charCodeAt(i + 1) - 48) * 10 +
    rows.charCodeAt(i + 2) -
    48;
  const v = rows.charCodeAt(i + 3) - 65;
  tab[code] = masks[v >> 1] | ((v & 1) << 6);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + "/" + name);

let out = Buffer.allocUnsafe(buf.length + 64);
let op = 0;
const dig = Buffer.allocUnsafe(64);

function invalid() {
  out[op++] = 73;
  out[op++] = 78;
  out[op++] = 86;
  out[op++] = 65;
  out[op++] = 76;
  out[op++] = 73;
  out[op++] = 68;
  out[op++] = 10;
}

// One line, buf[ls..le). The CR of a CRLF ending is excluded by the
// caller, so no byte here is 10 or a line-ending 13.
function line(ls, le) {
  if (op + 80 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2 + 1024);
    out.copy(bigger, 0, 0, op);
    out = bigger;
  }
  let n = 0;
  let plus = 0;
  let bad = 0;
  let i = ls;
  while (i < le) {
    const c = buf[i];
    if (c >= 48 && c <= 57) {
      dig[n++] = c;
      i++;
    } else if (c === 32 || c === 45 || c === 46 || c === 40 || c === 41 || c === 47 || c === 9) {
      i++;
    } else if (c === 43) {
      if (plus || n > 0) bad = 1;
      plus = 1;
      i++;
    } else if (c === 35 || ((c | 32) >= 97 && (c | 32) <= 122)) {
      // First letter or #: the rest of the line must be an extension,
      // a marker, blanks, 1 to 6 digits, blanks, then the end.
      let p;
      if (c === 35 || (c & ~32) === 88) {
        p = i + 1;
      } else if (
        (c & ~32) === 69 &&
        i + 2 < le &&
        (buf[i + 1] & ~32) === 88 &&
        (buf[i + 2] & ~32) === 84
      ) {
        if (i + 3 < le && buf[i + 3] === 46) {
          p = i + 4;
        } else if (
          i + 8 < le &&
          (buf[i + 3] & ~32) === 69 &&
          (buf[i + 4] & ~32) === 78 &&
          (buf[i + 5] & ~32) === 83 &&
          (buf[i + 6] & ~32) === 73 &&
          (buf[i + 7] & ~32) === 79 &&
          (buf[i + 8] & ~32) === 78
        ) {
          p = i + 9;
        } else {
          p = i + 3;
        }
      } else {
        bad = 1;
        break;
      }
      while (p < le && (buf[p] === 32 || buf[p] === 9)) p++;
      let ext = 0;
      while (p < le && buf[p] >= 48 && buf[p] <= 57) {
        p++;
        ext++;
      }
      while (p < le && (buf[p] === 32 || buf[p] === 9)) p++;
      if (ext < 1 || ext > 6 || p !== le) bad = 1;
      break;
    } else {
      bad = 1;
      break;
    }
  }
  if (bad || n === 0) {
    invalid();
    return;
  }

  // International prefix. s is where the calling code starts in dig.
  let s = 0;
  if (!plus) {
    if (dig[0] === 48) {
      if (n >= 2 && dig[1] === 48) s = 2;
      else if (n >= 3 && dig[1] === 49 && dig[2] === 49) s = 3;
      else {
        invalid();
        return;
      }
    } else if (n === 10 && dig[0] >= 50) {
      // Ten digits, first 2 to 9: a North American national number.
      out[op] = 43;
      out[op + 1] = 49;
      for (let k = 0; k < 10; k++) out[op + 2 + k] = dig[k];
      out[op + 12] = 10;
      op += 13;
      return;
    }
  }

  const m = n - s;
  if (m < 2 || dig[s] === 48) {
    invalid();
    return;
  }
  // No calling code in the table begins with another, so a two digit
  // match settles it and a three digit code is tried only after that.
  let codeLen;
  let info;
  let code;
  if (dig[s] === 49) {
    codeLen = 1;
    code = 1;
    info = tab[1];
  } else {
    const two = (dig[s] - 48) * 10 + dig[s + 1] - 48;
    info = tab[two];
    if (info) {
      codeLen = 2;
      code = two;
    } else if (m >= 3) {
      code = two * 10 + dig[s + 2] - 48;
      info = tab[code];
      codeLen = 3;
    } else {
      invalid();
      return;
    }
    if (!info) {
      invalid();
      return;
    }
  }

  let nat = s + codeLen;
  if ((info & 64) && dig[nat] === 48) nat++;
  const natLen = n - nat;
  if (natLen < 6 || natLen > 11 || !((info >> (natLen - 6)) & 1)) {
    invalid();
    return;
  }
  const first = dig[nat];
  if ((first === 48 && code !== 39) || (code === 1 && first === 49)) {
    invalid();
    return;
  }

  out[op] = 43;
  let w = op + 1;
  for (let k = s; k < s + codeLen; k++) out[w++] = dig[k];
  for (let k = nat; k < n; k++) out[w++] = dig[k];
  out[w] = 10;
  op = w + 1;
}

let ls = 0;
for (let i = 0; i < buf.length; i++) {
  if (buf[i] === 10) {
    let le = i;
    if (le > ls && buf[le - 1] === 13) le--;
    line(ls, le);
    ls = i + 1;
  }
}
if (ls < buf.length) line(ls, buf.length);

const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
writeFileSync(outDir + "/" + outName, out.subarray(0, op));
