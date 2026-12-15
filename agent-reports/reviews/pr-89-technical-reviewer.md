[technical-reviewer] verdict: PASS
commit: 044da8f55cf0a6e0764bc9f44f14e6f86f961f09

Linux module 7. File name, heading, all 5 lesson titles and order match the curriculum JSON; every lesson has intro, Key ideas, In practice, Common mistakes and Key terms; no diagrams, so no visual ids to check. nano keys (Ctrl+O, Ctrl+X, Ctrl+W, Ctrl+K, Ctrl+U, Ctrl+G, -l, -w, +N), vim modes, :s flags, :e!, sudoedit lookup order (SUDO_EDITOR, VISUAL, EDITOR), sshd -t, ssh vs sshd unit names and select-editor are correct (man pages). Optional, not blocking: visudo does not strictly refuse a bad file, it warns and offers to re-edit or exit without saving, so 'refuses to save a syntax error' could say 'warns about a syntax error and lets you re-edit'.
