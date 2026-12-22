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
const L = buf.length;

let out = Buffer.allocUnsafe(L + 64);
let op = 0;
// Current line state. Its digits are written straight into the output
// at out[op + 1 + n] as they are scanned, so a valid international
// number needs no copy at all: just the '+' before them and the
// newline after. A line with more than 18 digits is always invalid
// (011 + 3 digit code + trunk 0 + 11 national digits is the longest
// valid shape), and finalize reads at most the first 18 digits.
// Digits past that scribble into output space beyond op; every later
// line writes its whole output span before op passes it, and writes
// past the end of the buffer are dropped, so the scribble is never
// read. Capacity for the current line (op + 80) is ensured after
// each line, before the next one starts.
let n = 0;
let plus = 0;
let bad = 0;
let base = 1; // op + 1, where the current line's digits start

let i = 0;
while (i < L) {
  let c = buf[i];
  if (c >= 48 && c <= 57) {
    do {
      out[base + n] = c;
      n++;
      i++;
      if (i >= L) break;
      c = buf[i];
    } while (c >= 48 && c <= 57);
  } else if (c === 32 || c === 45 || c === 40 || c === 41 || c === 46 || c === 47 || c === 9) {
    i++;
  } else if (c === 10) {
    fin: {
          if (bad || n === 0 || n > 18) { bad = 1; break fin; }
          const D = op + 1;
          let s = 0;
          if (!plus) {
            if (out[D] === 48) {
              if (n >= 2 && out[D + 1] === 48) s = 2;
              else if (n >= 3 && out[D + 1] === 49 && out[D + 2] === 49) s = 3;
              else { bad = 1; break fin; }
            } else if (n === 10 && out[D] >= 50) {
              out[D + 10] = out[D + 9]; out[D + 9] = out[D + 8];
              out[D + 8] = out[D + 7]; out[D + 7] = out[D + 6];
              out[D + 6] = out[D + 5]; out[D + 5] = out[D + 4];
              out[D + 4] = out[D + 3]; out[D + 3] = out[D + 2];
              out[D + 2] = out[D + 1]; out[D + 1] = out[D];
              out[op] = 43;
              out[op + 1] = 49;
              out[op + 12] = 10;
              op += 13;
              break fin;
            }
          }
          const m = n - s;
          if (m < 2 || out[D + s] === 48) { bad = 1; break fin; }
          let codeLen;
          let info;
          let code;
          if (out[D + s] === 49) {
            codeLen = 1;
            code = 1;
            info = tab[1];
          } else {
            const two = (out[D + s] - 48) * 10 + out[D + s + 1] - 48;
            info = tab[two];
            if (info) {
              codeLen = 2;
              code = two;
            } else if (m >= 3) {
              code = two * 10 + out[D + s + 2] - 48;
              info = tab[code];
              codeLen = 3;
            } else { bad = 1; break fin; }
            if (!info) { bad = 1; break fin; }
          }
          let nat = s + codeLen;
          if ((info & 64) && out[D + nat] === 48) nat++;
          const natLen = n - nat;
          if (natLen < 6 || natLen > 11 || !((info >> (natLen - 6)) & 1)) { bad = 1; break fin; }
          const first = out[D + nat];
          if ((first === 48 && code !== 39) || (code === 1 && first === 49)) { bad = 1; break fin; }
          out[op] = 43;
          if (s === 0 && nat === codeLen) {
            const w = D + codeLen + natLen;
            out[w] = 10;
            op = w + 1;
          } else {
            let w = D;
            for (let k = s; k < s + codeLen; k++) out[w++] = out[D + k];
            for (let k = nat; k < n; k++) out[w++] = out[D + k];
            out[w] = 10;
            op = w + 1;
          }
        }
        if (bad) {
          out[op] = 73; out[op + 1] = 78; out[op + 2] = 86; out[op + 3] = 65;
          out[op + 4] = 76; out[op + 5] = 73; out[op + 6] = 68; out[op + 7] = 10;
          op += 8;
        }
    n = 0;
    plus = 0;
    bad = 0;
    base = op + 1;
    i++;
    if (op + 80 > out.length) {
      const bigger = Buffer.allocUnsafe(out.length * 2 + 1024);
      out.copy(bigger, 0, 0, op);
      out = bigger;
    }
  } else if (c === 43) {
    if (plus || n > 0) {
      // A second '+' or one after digits: the line is invalid
      // whatever follows, so skip to its end.
      bad = 1;
      const j = buf.indexOf(10, i);
      i = j < 0 ? L : j;
    } else {
      plus = 1;
      i++;
    }
  } else if (c === 13 && buf[i + 1] === 10) {
    i++;
  } else if (c === 35 || ((c | 32) >= 97 && (c | 32) <= 122)) {
    // First letter or #: the rest of the line must be an extension,
    // a marker, blanks, 1 to 6 digits, blanks, then the end. The CR
    // of a CRLF ending is not part of the line.
    const j = buf.indexOf(10, i);
    let le = j < 0 ? L : j;
    if (j >= 0 && le > i && buf[le - 1] === 13) le--;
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
      p = le;
    }
    if (!bad) {
      while (p < le && (buf[p] === 32 || buf[p] === 9)) p++;
      let ext = 0;
      while (p < le && buf[p] >= 48 && buf[p] <= 57) {
        p++;
        ext++;
      }
      while (p < le && (buf[p] === 32 || buf[p] === 9)) p++;
      if (ext < 1 || ext > 6 || p !== le) bad = 1;
    }
    i = j < 0 ? L : j;
  } else {
    bad = 1;
    const j = buf.indexOf(10, i);
    i = j < 0 ? L : j;
  }
}
if (L > 0 && buf[L - 1] !== 10) {
  fin: {
        if (bad || n === 0 || n > 18) { bad = 1; break fin; }
        const D = op + 1;
        let s = 0;
        if (!plus) {
          if (out[D] === 48) {
            if (n >= 2 && out[D + 1] === 48) s = 2;
            else if (n >= 3 && out[D + 1] === 49 && out[D + 2] === 49) s = 3;
            else { bad = 1; break fin; }
          } else if (n === 10 && out[D] >= 50) {
            out[D + 10] = out[D + 9]; out[D + 9] = out[D + 8];
            out[D + 8] = out[D + 7]; out[D + 7] = out[D + 6];
            out[D + 6] = out[D + 5]; out[D + 5] = out[D + 4];
            out[D + 4] = out[D + 3]; out[D + 3] = out[D + 2];
            out[D + 2] = out[D + 1]; out[D + 1] = out[D];
            out[op] = 43;
            out[op + 1] = 49;
            out[op + 12] = 10;
            op += 13;
            break fin;
          }
        }
        const m = n - s;
        if (m < 2 || out[D + s] === 48) { bad = 1; break fin; }
        let codeLen;
        let info;
        let code;
        if (out[D + s] === 49) {
          codeLen = 1;
          code = 1;
          info = tab[1];
        } else {
          const two = (out[D + s] - 48) * 10 + out[D + s + 1] - 48;
          info = tab[two];
          if (info) {
            codeLen = 2;
            code = two;
          } else if (m >= 3) {
            code = two * 10 + out[D + s + 2] - 48;
            info = tab[code];
            codeLen = 3;
          } else { bad = 1; break fin; }
          if (!info) { bad = 1; break fin; }
        }
        let nat = s + codeLen;
        if ((info & 64) && out[D + nat] === 48) nat++;
        const natLen = n - nat;
        if (natLen < 6 || natLen > 11 || !((info >> (natLen - 6)) & 1)) { bad = 1; break fin; }
        const first = out[D + nat];
        if ((first === 48 && code !== 39) || (code === 1 && first === 49)) { bad = 1; break fin; }
        out[op] = 43;
        if (s === 0 && nat === codeLen) {
          const w = D + codeLen + natLen;
          out[w] = 10;
          op = w + 1;
        } else {
          let w = D;
          for (let k = s; k < s + codeLen; k++) out[w++] = out[D + k];
          for (let k = nat; k < n; k++) out[w++] = out[D + k];
          out[w] = 10;
          op = w + 1;
        }
      }
      if (bad) {
        out[op] = 73; out[op + 1] = 78; out[op + 2] = 86; out[op + 3] = 65;
        out[op + 4] = 76; out[op + 5] = 73; out[op + 6] = 68; out[op + 7] = 10;
        op += 8;
      }
}

const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
writeFileSync(outDir + "/" + outName, out.subarray(0, op));
