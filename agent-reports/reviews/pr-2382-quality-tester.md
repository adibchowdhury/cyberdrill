[quality-tester] verdict: PASS
commit: c8fa7d6dc20e9ea638031904cfcb290d84f9e61b

Built the branch and opened NET-1001 (the page from my request) with the test viewer at 390x844, 360x740 and 1280x900.
- 390 and 360: every label now sits inside the canvas, and MAIL shows the full "198.51.100.25" (right edge 372 of 390, 342 of 360). No sideways page scroll. Desktop is unchanged.
- Small nit, not blocking: at 360 wide the ISP-RTR address and the MAIL address nearly touch (4px overlap of their boxes). Link port labels overlapping on phone was already like that.
- Not checked: other topology projects that use LabCanvas.
