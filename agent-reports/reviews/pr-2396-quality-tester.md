[quality-tester] verdict: PASS
commit: 8ec7f5db660a3333af369704e6e6e7ca7393cbc3

Checked (article `content/blog/year-2038-problem.md`, built and run locally, viewed at 390 and 1280 wide):
- Ran every command: `date -u -d @0`, `@1000000000`, `@2147483647`, `@-2147483648`, `@2147483648`, `@4294967295`, `getconf LONG_BIT` and the `time_t` C program. All outputs match the article (including 7 Feb 2106 and 8 bytes). 2^63 seconds is about 292 billion years.
- Opened all 7 sources; all load. Confirmed: glibc "cannot handle dates beyond Y2038" and 2038-01-19 03:14:07, kernel "overflows in year 2038 on 32-bit", POSIX Epoch, Senate committee two-digit years (1968 example), White House fact sheet quotes (the "major breakdowns" line is the Council's report, announced by the White House), Gentoo "recipe for disaster" and the CPPFLAGS caveat.
- Both pictures are 1600x900, render at phone and desktop, honest captions and alt text, listed in docs/media-sources.md. The bar positions match the dates (2027 marker, 2038, 2106).
- No horizontal page scroll at 390; code blocks scroll inside themselves. `date: 2027-01-01` is used by no other article.
- Answers its title; own reasoning is labelled as ours.
- Not checked: the 32-bit `_TIME_BITS=64` build route (not run, no 32-bit toolchain).
- Nit, not blocking: the picture says "2027: today", so it will date after 2027.
