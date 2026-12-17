[security] verdict: PASS
commit: 4c28682bfa4e64a5e1a8682572210d6e72693186

Lesson-only change (one markdown file). Searched the added lines for raw HTML, script/iframe tags, javascript: links, external URLs, embedded secrets and keys: none found. No code, no new dependencies. Commands shown are Defender cmdlets. Note (non-blocking): Lesson 4 runs Set-MpPreference -DisableRealtimeMonitoring $true to test tamper protection; it follows a status check and tells the learner to restore it, but could say 'only if IsTamperProtected is True' explicitly. Exclusion advice says use the narrowest one.
