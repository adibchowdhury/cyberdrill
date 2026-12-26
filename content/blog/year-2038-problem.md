---
title: What is the Year 2038 problem? The next Y2K, explained
description: Why some computers will think it is 1901 on 19 January 2038, how it differs from Y2K, whether your devices are at risk, and how to check a Linux machine yourself.
date: 2027-01-01
topic: Explained
image: /blog/year-2038-clock.webp
imageAlt: Two boxes joined by an arrow. The first shows Tuesday 19 January 2038, 03:14:07 UTC, with the number 2,147,483,647. The second shows one second later, with the number minus 2,147,483,648 and the date Friday 13 December 1901.
---

The Year 2038 problem is a bug waiting in software that stores the time as a **32-bit signed number**. That number counts seconds from 1 January 1970, and it runs out at **03:14:07 UTC on Tuesday 19 January 2038**. One second later it wraps around to a large negative number, and a program can read that as a date in 1901.

It is the cousin of Y2K, and like Y2K it is a story about a small shortcut that outlived the people who chose it. This guide explains how the clock works, what actually breaks, why you are probably fine, and how to check a machine yourself in under a minute.

## First, how does a computer know what time it is?

Most Unix-style systems, including Linux and macOS, keep time as a single count of seconds. The starting point is called the **Epoch**: [1970-01-01 00:00:00 UTC](https://man7.org/linux/man-pages/man2/time.2.html). The `time()` call returns the seconds since that moment, and every date you see on screen is worked out from that one number.

The standard that defines this, [POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html), says each day is counted as exactly 86,400 seconds. So the maths is simple: a count of 86,400 means 2 January 1970.

You can ask for any count on a Linux machine with GNU `date`. The `-u` shows UTC and `@` means "this many seconds since the Epoch":

```
date -u -d @0
Thu Jan  1 00:00:00 UTC 1970

date -u -d @1000000000
Sun Sep  9 01:46:40 UTC 2001
```

Try it. Seeing a plain number turn into a date makes the rest of this article much easier to follow.

## Where does 2038 come from?

A **bit** is a single 1 or 0, and a number stored in 32 bits has room for 2^32 values, about 4.3 billion. A **signed** number uses one of those bits to say plus or minus, so it can count from -2,147,483,648 up to **2,147,483,647**. That top number is 2^31 - 1.

Count that many seconds from 1970 and you land here:

```
date -u -d @2147483647
Tue Jan 19 03:14:07 UTC 2038
```

The [GNU C Library manual](https://sourceware.org/glibc/manual/latest/html_node/64_002dbit-time-symbol-handling.html) uses exactly this moment, 2038-01-19 03:14:07, as the edge: 32-bit time "cannot handle dates beyond" it. The [Linux kernel documentation](https://www.kernel.org/doc/html/latest/core-api/timekeeping.html) says the same from the other side: the seconds field "overflows in year 2038 on 32-bit architectures".

What happens next is called an **overflow**. Add one to the biggest number the box can hold and it wraps to the smallest, like a car odometer rolling over, except it rolls to *minus* 2,147,483,648. Counting back that many seconds from 1970 gives:

```
date -u -d @-2147483648
Fri Dec 13 20:45:52 UTC 1901
```

That is why the headline says 1901. What a given program does with the negative number depends on how it was written. Some show a 1901 date, some crash, some treat it as an error. Nobody can promise one behaviour for all software.

![A bar for each kind of counter, showing where it runs out](/blog/counter-ranges.webp "Three ways to store the same count of seconds. The 2106 and 2038 dates come from the date command; the 64-bit figure is our own arithmetic.")

## How is this different from Y2K?

Y2K was about *years*; 2038 is about *seconds*. They share the cause, though: a number that was given too little room.

For Y2K, a US Senate committee [explained it](https://www.govinfo.gov/content/pkg/GPO-CPRT-106sprt10/pdf/GPO-CPRT-106sprt10-6.pdf) this way: to save memory in the early days of computing, programmers stored four-digit years as two digits, so 1968 became 68. When the year 2000 arrived, a two-digit "00" could be read as 1900, and calculations across the century boundary went wrong.

| | Y2K | Year 2038 |
|---|---|---|
| **What ran out** | Two digits for the year | 31 bits of positive seconds |
| **Where it lives** | Old business, banking and government programs | Software and devices using a 32-bit `time_t` |
| **The shortcut** | Save memory | Fit the time into one standard-sized number |
| **The date** | 1 January 2000 | 19 January 2038, 03:14:07 UTC |
| **The fix** | Four-digit years | Store time in 64 bits |

In late 1999 the White House [said](https://clintonwhitehouse6.archives.gov/1999/11/1999-11-10-fact-sheet-on-final-y2k-readiness-report.html) that "major breakdowns in key economic and infrastructure sectors now appear unlikely", and also warned that "Not every Y2K problem will be evident on January 1, 2000." Both lines are worth remembering. A date problem can be mostly fixed in advance, and still leave small surprises behind.

## Is my computer or phone at risk?

Probably not, and here is the practical way to think about it.

**The fix already exists.** A system that stores time in 64 bits does not run out of room. A signed 64-bit count of seconds lasts roughly 292 billion years (our own arithmetic: 2^63 seconds, divided by the seconds in a year). The glibc manual describes this: builds that use a 64-bit time "can handle dates beyond" 2038. Software built with 64-bit time is not where the risk lives.

**The risk is in things that are 32-bit and old.** Think of things like these (our own general picture, not a count of what is affected):

- embedded devices such as routers, cameras and controllers, which can run for years without updates
- older software compiled when 32-bit time was normal, and never rebuilt
- file formats and databases that put a 32-bit timestamp in their data layout, because changing a layout affects everything that reads it

That last one is the awkward case. Switching the programming type is easy. Changing a stored format that millions of files already use is not.

**Dates in the future can bite early.** Software that works out "expires in 10 years" can pass the limit well before the clock itself reaches 2038. This is our reasoning from how the number works, not something we have measured.

## How to check a Linux machine yourself

You do not need special tools. Three quick checks tell you most of what a beginner needs.

**1. Is the system 64-bit?**

```
getconf LONG_BIT
```

If it prints `64`, you are on a 64-bit system. Most computers from the last decade are.

**2. How big is `time_t`?** `time_t` is the C type that holds the count of seconds. Save this as `size.c`:

```c
#include <stdio.h>
#include <time.h>

int main(void) {
    printf("time_t is %zu bytes\n", sizeof(time_t));
    return 0;
}
```

Compile and run it with `gcc size.c -o size && ./size`. On a 64-bit Linux machine, we got `time_t is 8 bytes`. Eight bytes is 64 bits, so that program is safe. If yours says 4, you are running 32-bit time.

**3. Does your date tool go past 2038?**

```
date -u -d @2147483648
Tue Jan 19 03:14:08 UTC 2038
```

If that prints the correct 2038 date instead of an error or a 1901 date, the tool you just used handles it. This tests one tool, not your whole system. Every program carries its own answer.

## What the fixes look like

If you ever work on this, the common approaches are short enough to remember:

1. **Use 64-bit time.** On 32-bit systems with glibc, the manual describes `_TIME_BITS=64` as the switch. The Gentoo project's [migration notes](https://wiki.gentoo.org/wiki/Project:Toolchain/time64_migration) say that "not all packages may support/respect `CPPFLAGS`", and call mixing 32-bit and 64-bit `time_t` between a library and its users "a recipe for disaster". So check, don't assume.
2. **Rebuild old software.** A binary compiled years ago still carries the old size.
3. **Plan for the data.** If a file or protocol stores 32 bits of time, the format needs a new version, and every reader must know about it.
4. **Test with dates past 2038.** Set a test machine's clock forward and see what breaks. Do this on a lab machine, never on one people depend on.

None of this needs a clever trick. It is routine, careful engineering.

## Common questions

**Will the world end in 2038?** No. The problem is real, but it is narrow, known, and has a known fix. The best sign is that people are already working on it, from the Linux kernel to the C library.

**Is 2038 the only date?** No. A 32-bit counter with no sign runs out later. Using `date` again, the largest 32-bit unsigned value, 4,294,967,295, lands on 7 February 2106. Different systems break on different dates.

**Does this matter for an IT job?** It can. Help desk and sysadmin staff do meet old devices, and the habit of asking "what's the oldest thing here, and when does it expire?" is worth having. That question is also at the heart of good asset tracking and patching.

## Where to go next

- Run the three checks on a machine you own, and write down what you find.
- Read the glibc page linked above. It is short and written for people who maintain real software.
- Look at the Gentoo page too, to see what a real migration involves.

## Sources

- [time(2), Linux manual page](https://man7.org/linux/man-pages/man2/time.2.html): the Epoch.
- [POSIX, "Seconds Since the Epoch"](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html): the definition.
- [GNU C Library manual, 64-bit time symbol handling](https://sourceware.org/glibc/manual/latest/html_node/64_002dbit-time-symbol-handling.html): 2038-01-19 03:14:07.
- [Linux kernel timekeeping documentation](https://www.kernel.org/doc/html/latest/core-api/timekeeping.html): overflow in 2038 on 32-bit architectures.
- [US Senate Special Committee on the Year 2000 Technology Problem](https://www.govinfo.gov/content/pkg/GPO-CPRT-106sprt10/pdf/GPO-CPRT-106sprt10-6.pdf): why two-digit years caused Y2K.
- [White House fact sheet on the final Y2K readiness report, 10 November 1999](https://clintonwhitehouse6.archives.gov/1999/11/1999-11-10-fact-sheet-on-final-y2k-readiness-report.html).
- [Gentoo, time64 migration](https://wiki.gentoo.org/wiki/Project:Toolchain/time64_migration).
