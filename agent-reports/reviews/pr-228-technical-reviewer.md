[technical-reviewer] verdict: PASS
commit: dac673cf53c846aedeab81d455433e2ffe9aefdf

- components/visuals/user-kernel-mode.tsx: correct. Notepad and a browser (user mode) reach the disk and network card only through the kernel (ntoskrnl.exe) and drivers (.sys files), which run in kernel mode; the round trips match a system call and its reply. NetworkMap, looping, zoned layout, registered as user-kernel-mode and embedded in Windows module 1 lesson 1. No check files changed.
