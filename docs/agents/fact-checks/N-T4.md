# Fact check: Network Engineering module 4 (Physical Layer and Cabling)

Date: 2026-12-23. Checked by legal-counsel (Nadia).

## Pages opened

- Lessons 1 and 3 (copper categories, structured cabling): vendor and standards-summary pages on the TIA-568 channel (90 m permanent link plus 10 m patch cords, 100 m total), Cat6 10GBASE-T reach (about 55 m) and Cat8 (30 m channel, 25/40GBASE-T, IEEE 802.3bq). The TIA and IEEE documents themselves are paywalled and were not opened.
- Lesson 2 (fiber): Ethernet Alliance, "10GbE Standardized to 400 Meters on OM4 Fiber"; other sources for 300 m on OM3, 50 µm multimode and 9 µm single-mode cores.
- Lesson 4 (PoE): Cisco "Troubleshoot Power over Ethernet on Catalyst 9000 Switches"; Cisco command reference results for `show power inline` (Available, Used, Remaining); the Wikipedia PoE summary table of IEEE 802.3af/at/bt power levels (15.4, 30, 60, 90 W at the PSE; 12.95 W at the PD for 802.3af).
- Lesson 5 (testing): Cisco command reference results for `test cable-diagnostics tdr` and `show cable-diagnostics tdr`.

## Corrections

- Lesson 2: "400 meters is too far for most 10 Gbps multimode optics" now says 400 m is at the very limit (OM4 only).
- Lesson 3: "often a third more than the plan" had no source; now "noticeably longer".
- Lesson 4: "most switches power devices first-come" is not in the Cisco documentation; reworded to depend on model and settings, and mentions the `ILPOWER_POWER_DENY` log message that Cisco documents. The classification step now says how the switch learns the class (measured current, or CDP/LLDP). The `show power inline` sample gained the Class and Max columns the Cisco page shows. The Cat5e line is now "a sensible minimum" and states the 100 m limit.
- Lesson 5: the OTDR example put a fault at 12 m, inside an OTDR dead zone; moved to 120 m and a launch fiber note added.

## Not confirmed

- The 55 m Cat6 figure and the 90 m + 10 m split come from vendor summaries, not the TIA text.
- OTDR dead zone and launch fiber: standard practice, but no official page was opened.
- `show interfaces transceiver` output and the exact `show interfaces status` columns: the Cisco reference pages were too long to read in full.
- PoE sample class values for the phone (Class 2, 7 W) are illustrative.
