import type { Result } from "./commands";

/**
 * The manual pages on the simulated server: the page index that `whatis`, `apropos` and `man -k` search,
 * and the text of `man`. Only a few pages have a body, shortened from the real ones; the rest show their NAME only.
 */
export type ManualPage = { name: string; section: string; description: string; body?: string };

const TAR = `NAME
       tar - an archiving utility

SYNOPSIS
   Traditional usage
       tar {A|c|d|r|t|u|x}[GnSkUWOmpsMBiajJzZhPlRvwo] [ARG...]

   UNIX-style usage
       tar -c [-f ARCHIVE] [OPTIONS] [FILE...]

       tar -t [-f ARCHIVE] [OPTIONS] [MEMBER...]

       tar -x [-f ARCHIVE] [OPTIONS] [MEMBER...]

DESCRIPTION
       GNU tar is an archiving program designed to store multiple files in a single file (an archive), and to manipulate such archives.  The archive can be either a regular file or a device (e.g. a tape drive, hence the name of the program, which stands for tape archiver), which can be located either on the local or on a remote machine.

OPTIONS
   Main operation mode
       -c, --create
              create a new archive

       -r, --append
              append files to the end of an archive

       -t, --list
              list the contents of an archive

       -x, --extract, --get
              extract files from an archive

   Device selection and switching
       -f, --file=ARCHIVE
              use archive file or device ARCHIVE

   Compression options
       -j, --bzip2
              filter the archive through bzip2

       -z, --gzip, --gunzip, --ungzip
              filter the archive through gzip

   Local file selection
       -C, --directory=DIR
              change to directory DIR

   Informative output
       -v, --verbose
              verbosely list files processed

SEE ALSO
       The full documentation for tar is maintained as a Texinfo manual.  If the info and tar programs are properly installed at your site, the command

              info tar

       should give you access to the complete manual.

(CyberDrill simulation: a shortened copy of the tar(1) page.)
`;

const RSYNC = `NAME
       rsync - a fast, versatile, remote (and local) file-copying tool

SYNOPSIS
       Local:  rsync [OPTION...] SRC... [DEST]

       Access via remote shell:
         Pull: rsync [OPTION...] [USER@]HOST:SRC... [DEST]
         Push: rsync [OPTION...] SRC... [USER@]HOST:DEST

DESCRIPTION
       Rsync is a fast and extraordinarily versatile file copying tool.  It can copy locally, to/from another host over any remote shell, or to/from a remote rsync daemon.  It offers a large number of options that control every aspect of its behavior and permit very flexible specification of the set of files to be copied.  It is famous for its delta-transfer algorithm, which reduces the amount of data sent over the network by sending only the differences between the source files and the existing files in the destination.

OPTIONS SUMMARY
       -v, --verbose            increase verbosity
       -r, --recursive          recurse into directories
       -a, --archive            archive mode is -rlptgoD (no -A,-X,-U,-N,-H)
       -h, --human-readable     output numbers in a human-readable format
       -n, --dry-run            perform a trial run with no changes made
       -u, --update             skip files that are newer on the receiver
       -z, --compress           compress file data during the transfer
           --delete             delete extraneous files from destination dirs
           --exclude=PATTERN    exclude files matching PATTERN
           --progress           show progress during transfer
       -P                       same as --partial --progress

SEE ALSO
       rsync-ssl(1), rsyncd.conf(5), rrsync(1)

(CyberDrill simulation: a shortened copy of the rsync(1) page.)
`;

const LS = `NAME
       ls - list directory contents

SYNOPSIS
       ls [OPTION]... [FILE]...

DESCRIPTION
       List information about the FILEs (the current directory by default).  Sort entries alphabetically if none of -cftuvSUX nor --sort is specified.

       -a, --all
              do not ignore entries starting with .

       -l     use a long listing format

       -h, --human-readable
              with -l and -s, print sizes like 1K 234M 2G etc.

       -R, --recursive
              list subdirectories recursively

(CyberDrill simulation: a shortened copy of the ls(1) page.)
`;

const PASSWD_1 = `NAME
       passwd - change user password

SYNOPSIS
       passwd [options] [LOGIN]

DESCRIPTION
       The passwd command changes passwords for user accounts. A normal user may only change the password for their own account, while the superuser may change the password for any account. passwd also changes the account or associated password validity period.

SEE ALSO
       passwd(5)

(CyberDrill simulation: a shortened copy of the passwd(1) page.)
`;

const PASSWD_5 = `NAME
       passwd - the password file

DESCRIPTION
       /etc/passwd contains one line for each user account, with seven fields delimited by colons (":"). These fields are:

       o   login name
       o   optional encrypted password
       o   numeric user ID
       o   numeric group ID
       o   user name or comment field
       o   user home directory
       o   optional user command interpreter

SEE ALSO
       passwd(1)

(CyberDrill simulation: a shortened copy of the passwd(5) page.)
`;

export const MANUAL: ManualPage[] = [
  { name: "apropos", section: "1", description: "search the manual page names and descriptions" },
  { name: "cat", section: "1", description: "concatenate files and print on the standard output" },
  { name: "chmod", section: "1", description: "change file mode bits" },
  { name: "cp", section: "1", description: "copy files and directories" },
  { name: "df", section: "1", description: "report file system space usage" },
  { name: "du", section: "1", description: "estimate file space usage" },
  { name: "find", section: "1", description: "search for files in a directory hierarchy" },
  { name: "grep", section: "1", description: "print lines that match patterns" },
  { name: "gzip", section: "1", description: "compress or expand files" },
  { name: "journalctl", section: "1", description: "Print log entries from the systemd journal" },
  { name: "logger", section: "1", description: "enter messages into the system log" },
  { name: "logrotate", section: "8", description: "rotates, compresses, and mails system logs" },
  { name: "truncate", section: "1", description: "shrink or extend the size of a file to the specified size" },
  { name: "less", section: "1", description: "opposite of more" },
  { name: "ls", section: "1", description: "list directory contents", body: LS },
  { name: "man", section: "1", description: "an interface to the system reference manuals" },
  { name: "mandb", section: "8", description: "create or update the manual page index caches" },
  { name: "mount", section: "8", description: "mount a filesystem" },
  { name: "passwd", section: "1", description: "change user password", body: PASSWD_1 },
  { name: "passwd", section: "5", description: "the password file", body: PASSWD_5 },
  { name: "rsync", section: "1", description: "a fast, versatile, remote (and local) file-copying tool", body: RSYNC },
  { name: "scp", section: "1", description: "OpenSSH secure file copy" },
  { name: "ssh", section: "1", description: "OpenSSH remote login client" },
  { name: "tar", section: "1", description: "an archiving utility", body: TAR },
  { name: "uname", section: "1", description: "print system information" },
  { name: "useradd", section: "8", description: "create a new user or update default new user information" },
  { name: "whatis", section: "1", description: "display one-line manual page descriptions" },
];

/** man-db's default section search order. */
const SECTION_ORDER = ["1", "n", "l", "8", "3", "0", "2", "5", "4", "9", "6", "7"];
const UNDOCUMENTED = "See 'man 7 undocumented' for help when manual pages are not available.\n";


const fail = (err: string, code = 1): Result => ({ out: "", err, code });

const entryLine = (page: ManualPage) => `${`${page.name} (${page.section})`.padEnd(20)} - ${page.description}\n`;
const byName = (a: ManualPage, b: ManualPage) => (a.name === b.name ? SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) : a.name < b.name ? -1 : 1);

function pageText(page: ManualPage) {
  return page.body ?? `NAME\n       ${page.name} - ${page.description}\n\n(CyberDrill simulation: only the NAME of this page is shown.)\n`;
}

/** `man [section] page...` and `man -k` / `man -f`. Without a terminal pager the whole page is printed, as man does when piped. */
export function runMan(args: string[]): Result {
  if (args[0] === "-k" || args[0] === "--apropos") return runApropos(args.slice(1));
  if (args[0] === "-f" || args[0] === "--whatis") return runWhatis(args.slice(1));
  for (const arg of args) if (arg.startsWith("-")) return fail(`man: invalid option -- '${arg.replace(/^-+/, "")[0]}'\n`, 1);
  if (args.length === 0) return fail("What manual page do you want?\nFor example, try 'man man'.\n");
  let section: string | null = null;
  let names = args;
  if (args.length > 1 && /^(\d|n|l)$/.test(args[0])) {
    section = args[0];
    names = args.slice(1);
  }
  let out = "";
  let err = "";
  let code = 0;
  for (const name of names) {
    const matches = MANUAL.filter((page) => page.name === name && (section === null || page.section === section)).sort(byName);
    if (matches.length === 0) {
      err += section ? `No manual entry for ${name} in section ${section}\n` : `No manual entry for ${name}\n`;
      err += UNDOCUMENTED;
      code = 16;
    } else out += pageText(matches[0]);
  }
  return { out, err, code };
}

export function runWhatis(args: string[]): Result {
  const names = args.filter((arg) => !arg.startsWith("-"));
  if (names.length === 0) return fail("whatis what?\n");
  let out = "";
  let err = "";
  let code = 0;
  for (const name of names) {
    const matches = MANUAL.filter((page) => page.name === name).sort(byName);
    if (matches.length === 0) {
      err += `${name}: nothing appropriate.\n`;
      code = 16;
    } else out += matches.map(entryLine).join("");
  }
  return { out, err, code };
}

/** `apropos` and `man -k`: keywords are matched as case-insensitive substrings of a page name or description. */
export function runApropos(args: string[]): Result {
  const words: string[] = [];
  let all = false;
  let section: string | null = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-a" || arg === "--and") all = true;
    else if (arg === "-s" || arg === "--sections") section = args[++i] ?? "";
    else if (arg.startsWith("--sections=")) section = arg.slice("--sections=".length);
    else if (arg.startsWith("-") && arg.length > 1) return fail(`apropos: invalid option -- '${arg.replace(/^-+/, "")[0]}'\n`);
    else words.push(arg);
  }
  if (words.length === 0) return fail("apropos what?\n");
  let out = "";
  let err = "";
  let code = 0;
  const matches = (page: ManualPage, word: string) => `${page.name}\n${page.description}`.toLowerCase().includes(word.toLowerCase());
  const pool = MANUAL.filter((page) => section === null || page.section === section).sort(byName);
  if (all) {
    const hits = pool.filter((page) => words.every((word) => matches(page, word)));
    if (hits.length === 0) {
      err = `${words.join(" ")}: nothing appropriate.\n`;
      code = 16;
    } else out = hits.map(entryLine).join("");
  } else {
    for (const word of words) {
      const hits = pool.filter((page) => matches(page, word));
      if (hits.length === 0) {
        err += `${word}: nothing appropriate.\n`;
        code = 16;
      } else out += hits.map(entryLine).join("");
    }
  }
  return { out, err, code };
}
