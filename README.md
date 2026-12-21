# Fastest Phone Normalizer

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/dankurniaone/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/dankurniaone/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

[Bounty page](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

Reads messy phone numbers, one per line, and writes each one in E.164 form or INVALID. The rules in the bounty brief decide every case: extensions, noise characters, the +, 00 and 011 prefixes, ten digit North American numbers, trunk zeros, and a table of 46 calling codes with their national lengths.

`main.ts` only imports `f.mjs`, so Node spends almost no time stripping types at startup. The work is one pass over the input bytes. Digits collect in a small buffer, the calling code is one lookup in a packed table, and answers go straight into an output buffer. No strings per line, no regular expressions.
