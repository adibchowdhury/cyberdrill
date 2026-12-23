# Module 5: PowerShell Fundamentals

## Lesson 1: Cmdlets, verb-noun naming and Get-Help

Sooner or later every Windows administrator is asked a question the graphical tools answer slowly: which of the forty servers has less than 10 GB free, or which service stopped overnight? PowerShell is the text-based tool that answers questions like these in one line, on one machine or on many, and it is also how repeatable work is automated. In this module you will use it to build the inventory report that Priya Raman, the IT Director, has asked for about the file server HQ-FS01. This first lesson teaches the building block everything else rests on, the command, and the habit that matters most: finding out how a command works instead of trying to remember it.

### What PowerShell is and where you type it

PowerShell is a **shell**, a program in which you type a command, press Enter and read the result. It is also a scripting language, which means that anything you can type, you can save in a file and run again later. Windows Server 2025 includes **Windows PowerShell 5.1**, started by running `powershell` or by choosing it from the Start menu. A newer, separately installed edition called **PowerShell 7** runs as `pwsh`. It is cross-platform and keeps receiving new features, while 5.1 no longer gets new features. The two can sit side by side on one server. Nearly everything in this module behaves the same in both, and where the two differ the lesson says so.

Run `$PSVersionTable.PSVersion` in any session to see which one you are in. A line that starts with `PS C:\>` is the **prompt**. It tells you PowerShell is waiting for a command and shows the folder you are currently in.

### Cmdlets and the Verb-Noun pattern

The commands built into PowerShell are called **cmdlets** (pronounced "command-lets"). Every cmdlet is named with a verb, a hyphen and a noun: the verb says what to do and the noun says what to do it to. `Get-Service` gets services, `Stop-Process` stops a process, `New-Item` creates a file or folder and `Set-Location` changes the current folder. Because the same verbs appear everywhere, you can often guess a command you have never used. If `Get-Service` lists services, then `Restart-Service` surely restarts one.

Microsoft keeps a short list of **approved verbs** so that cmdlets stay consistent. The ones you will use constantly are Get (read something), Set (change something that exists), New (create), Remove (delete), Start, Stop, Restart, Enable and Disable. Running `Get-Verb` prints the whole list. Notice that PowerShell uses the same verb for the same idea everywhere: it never offers `Delete-Thing` in one place and `Erase-Thing` in another. The nouns are singular, so you ask for `Get-Service`, not `Get-Services`.

Case does not matter in PowerShell command and parameter names, so `get-service` and `GET-SERVICE` do the same thing. The usual style is to capitalise each word, because it makes commands easier to read.

### Parameters change what a cmdlet does

On its own, `Get-Service` lists every service on the computer. To narrow the question you add **parameters**, which are options that begin with a dash and are followed by a value. This command asks about one service:

```powershell
Get-Service -Name Spooler
```

```
Status   Name               DisplayName
------   ----               -----------
Running  Spooler            Print Spooler
```

The `-Name` parameter says which service you mean. Many cmdlets accept their most common parameter by position, so `Get-Service Spooler` is the same command with the parameter name left out. Some parameters are **switches**, which take no value and turn a behaviour on, such as `-Recurse` on `Get-ChildItem` to look inside subfolders as well. You can type just enough of a parameter name to be unambiguous, and pressing the Tab key completes both cmdlet and parameter names for you. Tab completion saves typing and prevents spelling mistakes, so use it all the time.

Many cmdlets that change things also support `-WhatIf`, which shows what the command would do without doing it. When you are about to run `Stop-Process` or `Remove-Item` on something important, adding `-WhatIf` first is a cheap safety check.

### Finding commands with Get-Command

Nobody remembers every cmdlet, and nobody has to. **Get-Command** searches for commands by name, verb, noun or the module they belong to, and it accepts wildcards, where `*` stands for any characters. Suppose Priya's inventory needs disk information and you do not yet know the command:

```powershell
Get-Command *volume*
Get-Command -Verb Get -Noun Net*
```

The first line lists every command with "volume" in its name, including `Get-Volume`. The second lists every command whose verb is Get and whose noun starts with Net, which is how you discover the networking commands. Searching for the noun you are interested in, with a wildcard on each side, is the quickest way to learn what exists.

### Reading the manual with Get-Help

Once you have found a cmdlet, **Get-Help** tells you how to use it. `Get-Help Get-Service` shows a short description, the syntax and a list of parameters. Three switches give you more or less detail:

| Command | What it shows |
| --- | --- |
| `Get-Help Get-Service -Examples` | Worked examples you can copy and adapt. Start here. |
| `Get-Help Get-Service -Detailed` | The description plus an explanation of each parameter. |
| `Get-Help Get-Service -Full` | Everything, including technical notes about the input and output types. |

The syntax section can look intimidating, so here is how to read it. A parameter in square brackets, such as `[-Name <String[]>]`, is optional. A parameter without brackets is required. If only the dash is in brackets, as in `[[-Name] <String[]>]`, the parameter is optional but may be given by position. The text in angle brackets is the type of value it expects, and `String[]` means one or more text values.

A fresh installation of Windows ships with only partial help files. Running `Update-Help` in an elevated session (started with **Run as administrator**) downloads the complete pages from Microsoft, and it needs internet access. Until you do, `Get-Help` still shows the syntax but may suggest you update for the examples. Help also exists for concepts, not only commands: the topics whose names begin with `about_`, such as `Get-Help about_Comparison_Operators`, are short articles on the language itself.

### Aliases: shortcuts for the prompt

An **alias** is a short alternative name for a cmdlet. `dir`, `ls` and `gci` all run `Get-ChildItem`, and `cd` runs `Set-Location`. Aliases exist so that people who know older shells can be productive immediately, and they save typing at the prompt. `Get-Alias gci` shows what an alias stands for, and `Get-Alias -Definition Get-ChildItem` lists every alias of a cmdlet.

The advice is to use aliases freely when typing for yourself and never in a script that someone else will read. A colleague may not know that `gps` means `Get-Process`, and an alias that you defined on your own computer will not exist on another one. Full names are self-explanatory, which is exactly what the Verb-Noun pattern is for. Aliases can even differ between editions: `curl` and `wget` are aliases for `Invoke-WebRequest` in Windows PowerShell 5.1, but not in PowerShell 7. Full names behave the same everywhere.

### In practice

- Priya's inventory request needs the server's disk space. You do not know the command, so you search and then read its examples:

```powershell
Get-Command *volume*
Get-Help Get-Volume -Examples
```

- A new colleague asks how to see the network settings of a server. Instead of looking online, list the networking commands and read about the likely one:

```powershell
Get-Command -Verb Get -Noun *NetIPAddress*
Get-Help Get-NetIPAddress -Detailed
```

- Before the first `Get-Help` on a freshly installed server, open PowerShell as administrator and run `Update-Help` so the examples are available.

### Common mistakes

- Memorising commands instead of learning to find them. The skill that lasts is combining `Get-Command` and `Get-Help`.
- Writing scripts full of aliases. They are fine at the prompt, but full cmdlet names make a script readable by others.
- Skipping `-Examples`. The examples are usually the fastest way to see a correct command.
- Running `Update-Help` without elevation and then wondering why it reports errors for the system modules.

### Key ideas

- A cmdlet is named Verb-Noun, so commands can be guessed and found. `Get-Verb` lists the approved verbs.
- Parameters start with a dash. Some can be given by position, and switches take no value.
- `Get-Command` finds commands, and `Get-Help -Examples` explains how to use them. `Update-Help` downloads the full help.
- Aliases such as `dir`, `ls` and `gci` are shortcuts for `Get-ChildItem`, best kept out of scripts.
- Windows Server 2025 includes Windows PowerShell 5.1. PowerShell 7 (`pwsh`) is installed separately.

### Key terms

- **Shell**: a program where you type commands and read results.
- **Cmdlet**: a built-in PowerShell command named Verb-Noun.
- **Parameter**: a named option passed to a command, written with a leading dash.
- **Switch**: a parameter that takes no value and turns something on.
- **Alias**: a short alternative name for a command.
- **Get-Help**: the cmdlet that shows a command's documentation.

## Lesson 2: The pipeline and objects

When you ran `Get-Service` in the last lesson, you saw a table of text. It is natural to assume that PowerShell, like older command shells, produced a block of characters. It did not. Every PowerShell command produces **objects**, and the table on your screen is only a picture of them. This one difference is why PowerShell can answer questions in a line that took scripts of text-cutting in older shells. In this lesson you will learn what an object is, how the pipeline moves objects from one command to the next, and how to look inside them. The inventory for HQ-FS01 needs the list of installed updates, and this is the lesson that teaches you how to collect it.

### Why text is the wrong thing to pass around

Imagine you want the names of all stopped services. In a shell that passes text, one command prints a table, and the next command has to cut that text apart, for example "take the second column of every line that contains the word Stopped". That works until the output format changes, a name contains a space or a column is wider on one machine than on another. Text parsing is fragile because the structure is in the layout, and layout is only for human eyes.

PowerShell keeps the structure instead. A command hands over complete objects that still know what each of their pieces is. The next command can then ask for "the Status of each one" without counting columns.

### What an object is

An **object** is a bundle of information about one thing. It has **properties**, which are named values that describe it, and **methods**, which are actions the object can perform. A service object has the properties Name, DisplayName, Status and StartType, and methods such as Stop and Start. A file object has Name, Length (its size in bytes) and LastWriteTime. If a book were an object, its title, author and page count would be its properties.

To see the real shape of what a command produces, send it to **Get-Member**:

```powershell
Get-Service | Get-Member
```

```
   TypeName: System.ServiceProcess.ServiceController

Name        MemberType    Definition
----        ----------    ----------
Name        AliasProperty Name = ServiceName
Status      Property      System.ServiceProcess.ServiceControllerStatus Status {get;}
StartType   Property      System.ServiceProcess.ServiceStartMode StartType {get;}
Stop        Method        void Stop()
```

The output is long, and the lines above are only a sample. The first line, **TypeName**, names the kind of object. Below it every property and method is listed. The table you normally see from `Get-Service` shows only three of those properties, which are the ones Microsoft decided were most useful at a glance. The others are still there. To see everything about one service, ask for all of its properties:

```powershell
Get-Service -Name Spooler | Select-Object *
```

This is why the lesson stresses the difference between what is displayed and what exists. When someone asks "can I see the start type?", the answer is almost always yes, because the object already carries it.

### The pipeline

The **pipeline** is the `|` character, typed between two commands. It takes every object that the command on the left produces and passes it to the command on the right. You read a pipeline from left to right as a sequence of steps:

```powershell
Get-Service | Where-Object Status -eq 'Running' | Sort-Object DisplayName
```

First, `Get-Service` produces one service object for each service. Then `Where-Object` keeps only the objects whose Status is Running. Last, `Sort-Object` puts what remains in order by DisplayName. No text is read or cut apart at any stage, because each command receives real objects and can use their properties by name. The next lesson looks closely at `Where-Object` and `Sort-Object`. For now, concentrate on the idea that each step receives the output of the previous one.

The diagram shows objects flowing through the stages. Follow one object from the first command to the end and notice that it leaves each stage with the same properties it came in with, unless a stage deliberately removes some.

{{visual:powershell-pipeline}}

### How a command knows what to do with piped objects

Why does `Get-Service -Name Spooler | Restart-Service` work without telling `Restart-Service` which service? The receiving cmdlet is designed to accept pipeline input, and PowerShell fits the objects to its parameters in one of two ways. In the first, the cmdlet takes the whole object, so `Restart-Service` accepts a service object directly. In the second, PowerShell matches a property of the incoming object to a parameter with the same name, so an object with a Name property can feed a parameter called `-Name`. You do not need to remember which cmdlets do what. When in doubt, read the Parameters section of `Get-Help <cmdlet> -Full`: a parameter marked "Accept pipeline input: True" will take objects from the pipeline.

If a command does not accept the type of object you send, PowerShell shows an error, which is annoying but safe. A good habit when a pipeline will change something is to add `-WhatIf` to the last command first.

### Collecting data for the inventory

Priya's request has two halves. For the first, you need the installed updates, which Windows calls hotfixes. The cmdlet that lists them is `Get-HotFix`:

```powershell
Get-HotFix
```

```
Source   Description      HotFixID    InstalledBy           InstalledOn
------   -----------      --------    -----------           -----------
HQ-FS01  Security Update  KB5044284   NT AUTHORITY\SYSTEM   10/15/2026 12:00:00 AM
```

Each row is an object with properties named HotFixID and InstalledOn, which are exactly the two columns Priya asked for in the updates file. You can check by piping to Get-Member, or by choosing only the properties you want:

```powershell
Get-HotFix | Select-Object HotFixID, InstalledOn
```

`Select-Object` takes the stream of objects and gives back new objects that contain only the properties you named. It is the key to building a report, and the next lesson covers it properly. For the second half of the request, the machine name and operating system version come from another source, the `Win32_OperatingSystem` information that Windows keeps about itself, which you read with `Get-CimInstance Win32_OperatingSystem`. It returns an object whose properties include CSName (the computer name) and Version (the Windows version number, for example 10.0.26100 on Windows Server 2025).

### Working with the objects, not just viewing them

Piping is not limited to Get commands. Anything you can do to an object, you can do to a whole stream of them. The properties you saw let you count, total and compare, and `Measure-Object` summarises a numeric property for you:

```powershell
Get-Process | Measure-Object WorkingSet -Sum -Average
```

Remember that some values are stored in raw units. File sizes and memory are in bytes, so a large number is normal. PowerShell understands the suffixes KB, MB and GB for convenience, as in `Where-Object Length -gt 1MB`. Because the values are real numbers rather than text, `Measure-Object` can add them up, find the largest or count how many there are, and a later command can compare them without any conversion.

### In practice

- Find the five processes that have used the most processor time. Each process object has a CPU property, the total processor seconds it has used:

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 5
```

- Restart one service by passing the service object straight into the next command (run PowerShell as administrator, because restarting services needs elevation):

```powershell
Get-Service -Name Spooler | Restart-Service
```

- Not sure which properties a command returns? Ask the objects themselves before you guess:

```powershell
Get-HotFix | Get-Member -MemberType Property
```

### Common mistakes

- Treating the output as text and trying to cut columns apart. Ask for the property by name instead.
- Assuming the columns on screen are all the properties. `Select-Object *` or `Get-Member` shows the rest.
- Piping to a command that does not accept pipeline input, then reading the error as a sign that PowerShell is broken. Check the parameters in `Get-Help -Full`.
- Running a destructive pipeline such as `Stop-Process` or `Remove-Item` without `-WhatIf` first.

### Key ideas

- PowerShell commands output objects. The table you see is a formatted view of them.
- An object has properties (values) and methods (actions). `Get-Member` lists both.
- The pipeline `|` passes every output object to the next command, which works with the properties by name.
- A cmdlet that accepts pipeline input is shown as such in `Get-Help -Full`.
- `Get-HotFix` returns the HotFixID and InstalledOn properties needed for the inventory's updates file.

### Key terms

- **Object**: structured data about one thing, with properties and methods.
- **Property**: a named value on an object, such as Status.
- **Method**: an action an object can perform, such as Stop().
- **Pipeline**: the `|` that passes one command's output objects to the next command.
- **Get-Member**: the cmdlet that lists the properties and methods of objects.

## Lesson 3: Filter, sort and select

Almost every administrative question has the same shape: show me the things that match this condition, in this order, with these details. Which volumes are low on space? Which updates were installed most recently? Which services are set to start automatically but are not running? Three cmdlets turn that shape into a command. **Where-Object** keeps the objects that match, **Sort-Object** puts them in order and **Select-Object** chooses which properties, or how many objects, to keep. For the HQ-FS01 inventory, they are how you reduce everything Windows knows about the server's disks to the five columns Priya asked for.

### Filtering with Where-Object

`Where-Object` looks at each object passing through the pipeline, tests a condition and lets the object continue only when the condition is true. The simplest form names a property, a comparison operator and a value:

```powershell
Get-Service | Where-Object Status -eq 'Stopped'
```

Read it as "keep each service whose Status equals Stopped". Everything else is dropped from the pipeline. PowerShell does not use `=` or `>` for comparisons, because `=` assigns a value to a variable and `>` writes output to a file. It uses short words that begin with a dash:

| Operator | Meaning | Example |
| --- | --- | --- |
| `-eq` / `-ne` | equal to / not equal to | `Status -eq 'Running'` |
| `-gt` / `-ge` | greater than / greater than or equal to | `Length -gt 1MB` |
| `-lt` / `-le` | less than / less than or equal to | `Size -lt 10GB` |
| `-like` | matches a pattern with wildcards | `Name -like 'Sql*'` |
| `-match` | matches a regular expression | `Name -match '^KB\d+'` |

Text comparisons ignore upper and lower case by default, so `-eq 'running'` still matches Running. Numbers can carry the size suffixes KB, MB, GB and TB, which makes disk questions easy to write: `-gt 100GB` means more than 100 gigabytes. Note that PowerShell counts in powers of 1,024 here, the same way Windows reports disk sizes.

### Conditions with more than one test

The short form handles one comparison. When you need several, switch to the script block form. The condition goes inside braces, and `$_` stands for the object currently being tested:

```powershell
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' }
```

This reads "keep each service whose start type is Automatic and whose status is not Running". On a healthy server this list is short, and every service on it deserves a look, because a service that should be running but is not is a common cause of problems. The words `-and`, `-or` and `-not` combine tests. When mixing `-and` with `-or`, add parentheses to make the order obvious, as in arithmetic.

Use the short form when a single comparison is enough, because it is easier to read, and the braces form when you need combinations or want to calculate something. Both do the same job.

### Filter as early as you can

Imagine asking for all log files larger than 100 MB. You could list every file on the drive and then filter, but the listing might contain a million objects, all of which PowerShell must create before discarding most of them. Many cmdlets have their own filter parameters that discard unwanted items much sooner, often inside Windows itself. `Get-ChildItem -Filter *.log` lets the file system do the matching, and `Get-Service -Name Sql*` accepts wildcards directly. Use a cmdlet's own parameters first and `Where-Object` for whatever they cannot express. The rule is simple: filter to the left of the pipeline, near the source, and shape the results to the right.

### Sorting with Sort-Object

`Sort-Object` orders the objects by one or more properties, ascending unless you add `-Descending`:

```powershell
Get-ChildItem C:\Logs -File | Sort-Object Length -Descending
```

This puts the largest log file first. You can sort by more than one property by listing them with commas, for example `Sort-Object Status, Name`. The comparison uses the data type of the property, so sizes are ordered as numbers and dates as dates. That is exactly why keeping the objects instead of text matters: sorted as text, 9 would come after 10.

Sorting needs to see every object before it can produce the first one, because the last object might belong at the top. So it cannot stream, and it is best done after filtering has shrunk the data.

### Choosing properties and counts with Select-Object

`Select-Object` has two jobs. The first is choosing properties. It produces new objects that contain only the properties you name:

```powershell
Get-HotFix | Select-Object HotFixID, InstalledOn
```

This is precisely the second table Priya wants. The second job is limiting how many objects pass. `-First 5` keeps the first five, `-Last 5` the last five and `-Skip 1` drops the first. Together with sorting they answer "top N" questions: sort by InstalledOn descending, select the first one, and you have the most recent update.

When you need the value of a single property rather than an object that contains it, add `-ExpandProperty`:

```powershell
Get-Service | Where-Object Status -eq 'Stopped' | Select-Object -ExpandProperty Name
```

The result is a plain list of names that you can store, count or compare, instead of objects with a single Name property.

### Calculated properties: computing a column

Sometimes the property you need does not exist in the form you need. Disk sizes are held in bytes, but Priya wants gigabytes. A **calculated property** is a small hashtable (a set of named values, covered in the next lesson) that tells `Select-Object` to build a new column. It has a Name for the column and an Expression, a script block that produces the value for each object, where `$_` is the current object:

```powershell
Get-Volume | Select-Object DriveLetter, @{Name='FreeGB'; Expression={ [math]::Round($_.SizeRemaining / 1GB, 2) }}
```

`[math]::Round(value, 2)` rounds to two decimal places. `Name` can be shortened to `n` and `Expression` to `e`, and you will see that form in many scripts. Dividing a value in bytes by `1GB` converts it to gigabytes. The same pattern produces the TotalGB column from the Size property.

### Putting the pieces together for the inventory

Disks are the hardest part of the inventory, so here is the whole thought process. `Get-Volume` returns one object per volume with DriveLetter, DriveType, Size and SizeRemaining. Priya wants each fixed drive, which means a drive that is physically part of the server rather than a removable or network drive, so you filter on DriveType:

```powershell
Get-Volume | Where-Object DriveType -eq 'Fixed' | Select-Object DriveLetter, SizeRemaining, Size
```

Volumes that have no drive letter, such as the small recovery partition, would appear with an empty DriveLetter. A second `Where-Object DriveLetter` removes those. Filter first, select afterwards, and add calculated properties last. Each step is small enough to check on its own: run the pipeline up to a step, look at the output, then add the next stage.

### In practice

- Find log files larger than 100 MB, largest first, and keep only the useful properties:

```powershell
Get-ChildItem C:\Logs -Recurse -File | Where-Object Length -gt 100MB | Sort-Object Length -Descending | Select-Object FullName, Length
```

- List the five most recent updates on the server:

```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 5 HotFixID, InstalledOn
```

- Find automatic services that are not running:

```powershell
Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' }
```

### Common mistakes

- Using `=`, `>` or `<` to compare. In PowerShell `>` redirects output to a file, and a stray one can overwrite a file with your output. Use `-eq`, `-gt` and `-lt`.
- Sorting or selecting before filtering, which makes PowerShell process far more data than it needs to.
- Forgetting that `Select-Object` creates new objects with only the properties you chose. Later stages cannot use a property you dropped.
- Using `-like` with a regular expression or `-match` with a wildcard pattern. `-like` uses `*` and `?`, while `-match` uses regular expressions.

### Key ideas

- `Where-Object` keeps matching objects. Use `$_` inside braces for combined conditions.
- Comparison operators are words with a leading dash, and text comparisons ignore case by default.
- `Sort-Object` orders by property, and `-Descending` reverses the order.
- `Select-Object` chooses properties, limits counts with `-First`, `-Last` and `-Skip`, and builds calculated properties.
- Filter early, using a cmdlet's own parameters where they exist, and format or shape later.

### Key terms

- **Filter**: keep only the objects that match a condition.
- **`$_`**: the object currently passing through a script block in the pipeline.
- **Comparison operator**: a word such as `-eq` or `-gt` that compares two values.
- **Script block**: code inside braces `{ }` that runs for each object.
- **Calculated property**: a custom column defined with a Name and an Expression.

## Lesson 4: Variables and basic types

So far every command you have typed produced output and then forgot it. That is fine for a quick question, but real tasks need to remember things: the server name that appears in four places, the list of disks you will loop over, the result of a slow command that you want to use twice. A **variable** is a named place to keep a value. In this lesson you will learn how to create variables, what kinds of values PowerShell understands, and the quoting rules that trip up almost every beginner. The inventory for HQ-FS01 uses variables to hold the computer name and the collected results before they are written to files.

### Creating and using variables

A PowerShell variable name starts with a dollar sign. You create one by assigning to it with `=`, and you use it by writing its name again:

```powershell
$server = 'HQ-FS01'
$server
```

The second line prints HQ-FS01. There is no declaration step: the first assignment creates the variable, and a later assignment replaces its value. Variable names are not case sensitive, so `$Server` and `$server` are the same variable. Variables live only for the current session, which means they disappear when you close the window, and inside a script they disappear when the script finishes.

A variable can hold the output of a command, which is where they become really useful:

```powershell
$updates = Get-HotFix
$updates.Count
```

Now `$updates` holds every update object that `Get-HotFix` returned, and you can examine it as many times as you like without running the command again. This matters when a command is slow or when you want to be certain that two calculations use the same data. A few variables are created for you, such as `$PSVersionTable` (details of your PowerShell version) and `$env:COMPUTERNAME` (the name of the computer you are on, read from an environment variable).

### Types: what kind of value is this

Every value has a **type**, which decides what you can do with it. PowerShell chooses the type for you from what you type, and you can check it with `.GetType()`:

| Type | Example | What it is for |
| --- | --- | --- |
| String | `'HQ-FS01'` | Text |
| Integer | `5`, `-2` | Whole numbers |
| Double | `3.5` | Numbers with a fractional part |
| Boolean | `$true`, `$false` | Yes or no answers |
| DateTime | `Get-Date` | A point in time |
| Array | `1, 2, 3` | An ordered list of values |
| Hashtable | `@{ Name = 'Dana' }` | Named values, looked up by key |

Types explain behaviour that would otherwise seem odd. Adding two integers gives their sum, so `2 + 3` is 5, while adding two strings joins them, so `'2' + '3'` is the text 23. A date can be compared with another date, and subtracting two dates gives a time span. If something behaves strangely, run `$value.GetType().Name` to see what it really is. You can also force a type by putting it in square brackets before the variable, for example `[int]$count = '5'` converts the text 5 into a number.

### Arrays: lists of values

An **array** holds several values in order. You create one by separating values with commas, and you read one item by its position inside square brackets. Positions start at zero:

```powershell
$servers = 'HQ-FS01', 'HQ-DC01', 'HQ-WEB01'
$servers[0]
$servers.Count
```

The first line is `HQ-FS01`, and the count is 3. A negative index counts from the end, so `$servers[-1]` is the last one. Whenever a command returns more than one object, such as `Get-HotFix` on a server with several updates, what you get in the variable is an array of those objects. That is why `$updates.Count` works above, and why `$updates[0].HotFixID` gives the first update's identifier. A command that returns a single object gives you the object itself, not an array of one, so asking for `[0]` on it fails. Wrapping the command in `@( )` always produces an array, which is the safe choice when your code needs to count or index results.

### Hashtables: values with names

A **hashtable** stores pairs: each value is found by a **key**. It is written with `@{ }`, and pairs are separated by semicolons or new lines:

```powershell
$user = @{ Name = 'Dana'; Department = 'Office' }
$user.Name
$user['Department']
```

You read a value with a dot and the key, or with the key in square brackets. Hashtables are how you describe something that has fields, and you have already met one: the calculated property from the last lesson, `@{Name='FreeGB'; Expression={...}}`, is a hashtable with two keys. They are also used to pass several parameters to a command at once, which keeps long commands readable.

### Single quotes and double quotes

Text in PowerShell can use either kind of quote, and the difference matters. Single quotes are literal: what you type is exactly what you get. Double quotes **expand** variables, replacing each variable name with its value:

```powershell
$server = 'HQ-FS01'
'Report for $server'
"Report for $server"
```

```
Report for $server
Report for HQ-FS01
```

If you want a property or a calculation inside a double-quoted string, wrap it in `$( )`, called a subexpression: `"There are $($updates.Count) updates"`. Without the extra parentheses, PowerShell would substitute only `$updates` and then print the text `.Count` after it. Use single quotes by default, so that nothing is expanded by accident, and double quotes when you want values inserted. File paths with backslashes are fine in both, because PowerShell does not use the backslash as an escape character. Its escape character is the backtick, which is easy to confuse with a quote mark.

### Working with sizes, dates and ranges

PowerShell has conveniences that suit administration. The suffixes `KB`, `MB`, `GB`, `TB` and `PB` multiply a number by the matching power of 1,024, so `500MB` is 524,288,000 and `$disk.Free / 1GB` converts bytes to gigabytes. The range operator `1..5` produces the numbers 1 to 5. `Get-Date` returns the current date and time as a DateTime object, and `(Get-Date).AddDays(-30)` is the moment 30 days ago, a handy cut-off when you want updates installed in the last month. Notice that these are all values with types, which is why they combine properly with comparisons you learned in the last lesson.

### Using a variable for the inventory

For HQ-FS01 you might store the name once and reuse it, then keep the collected data in variables before exporting it:

```powershell
$computer = $env:COMPUTERNAME
$os = Get-CimInstance Win32_OperatingSystem
$volumes = Get-Volume | Where-Object DriveType -eq 'Fixed'
"Collected $($volumes.Count) volumes from $computer, Windows $($os.Version)"
```

Each variable holds objects, and the last line uses a double-quoted string with subexpressions to build a readable summary. The advantage over typing the pipeline again is that the data is collected once and every later step sees the same values. It also makes mistakes easier to find: if the report looks wrong, you can print `$volumes` or `$os` and see at once whether the problem is in the collecting or in the exporting. Keep collecting and presenting as separate steps, and a long task becomes a series of short ones that you can check one at a time.

### In practice

- Store a disk once and use it for several calculations. `Get-PSDrive` returns drives with a Free property in bytes:

```powershell
$disk = Get-PSDrive C
$disk.Free / 1GB
```

- Check what a variable actually holds when a command misbehaves:

```powershell
$count = 5
$count.GetType().Name
```

- Build a message that includes a value:

```powershell
$server = 'HQ-FS01'
Write-Output "Inventory started for $server"
```

### Common mistakes

- Using single quotes and wondering why `$server` appears literally in the output. Use double quotes to expand variables.
- Writing `"$obj.Name"` and getting the object's text followed by `.Name`. Use `"$($obj.Name)"`.
- Forgetting that arrays count from zero, so the first item is `[0]`.
- Reusing a variable name for something different in a long script, which causes confusing bugs. Choose names that say what they hold.
- Assuming a variable still exists in a new session. Variables are not saved.

### Key ideas

- A variable starts with `$`, and assignment with `=` creates or changes it. Variables can hold command output.
- Common types are string, integer, boolean, DateTime, array and hashtable. `.GetType()` shows the type.
- Arrays are zero-based lists. Hashtables are keyed pairs created with `@{ }`.
- Double quotes expand variables and `$( )` expands expressions. Single quotes do not expand.
- The suffixes `KB`, `MB` and `GB` make size arithmetic readable.

### Key terms

- **Variable**: a named stored value, written with a leading `$`.
- **Type**: the kind of value, which decides how it behaves.
- **Array**: an ordered list of values, read by position starting at zero.
- **Hashtable**: a set of key and value pairs.
- **Subexpression**: `$( )`, used to put an expression inside a double-quoted string.

## Lesson 5: Format and export output

PowerShell can collect and shape information, but the manager who asked for it will not read your console. Priya wants a file she can open in Excel. This lesson covers the two ways to present results: **formatting**, which changes how objects look on screen, and **exporting**, which saves objects to a file in a form other programs understand. It also explains the most common reporting mistake, mixing the two up, and a quirk of Windows PowerShell 5.1 that adds an unwanted line to the top of CSV files. The two CSV files in the inventory project are produced with the tools in this lesson.

### How PowerShell decides what you see

When a pipeline ends at the console, PowerShell must turn objects into text, and it picks a default layout for each kind of object. That is why `Get-Service` shows three columns although the objects carry more. The default view is a convenience, and you can replace it. The **Format** cmdlets control the screen layout, while the **Export** and **Out** cmdlets control what is saved. They have different jobs, and treating them as the same is the source of many broken reports.

### Format-Table and Format-List

`Format-Table` shows objects as columns, one row per object. `Format-List` shows each object as a block, with one property per line, which suits cases with many properties:

```powershell
Get-Service Spooler | Format-List Name, Status, StartType, DisplayName
Get-Volume | Format-Table DriveLetter, FileSystemLabel, Size, SizeRemaining -AutoSize
```

`-AutoSize` makes the columns just wide enough, and `-Wrap` wraps long text instead of cutting it with an ellipsis (...). If you pass `*` instead of a list of properties, `Format-List *` shows every property of the object, which is a quick way to discover what is available. `Format-Wide` shows one property in several columns and is rarely needed.

There is one rule to learn well. Format cmdlets produce **formatting instructions**, not your original objects. Once an object has been through `Format-Table`, it no longer has its properties, only a description of how to display them. Nothing useful can follow a Format cmdlet except the commands that display or save text. So the Format cmdlets go last in a pipeline, and only when a person will read the result.

### Saving to a CSV file

A **CSV** (comma-separated values) file is a plain text table: the first line lists the column names and each following line is one row. Excel opens it directly. `Export-Csv` writes each object as a row and each property as a column:

```powershell
Get-HotFix | Select-Object HotFixID, InstalledOn | Export-Csv C:\Reports\updates.csv -NoTypeInformation
```

The path after `Export-Csv` is the file to create. If the file exists, it is overwritten, and the folder must already exist. Create it first with `New-Item -ItemType Directory C:\Reports`. The result looks like this:

```
"HotFixID","InstalledOn"
"KB5044284","10/15/2026 12:00:00 AM"
```

Notice the order of the work: `Select-Object` chose the properties, so the columns are exactly the ones Priya wants and in the order you named them. Without `Select-Object`, `Export-Csv` would write every property of every object, including many she does not need.

### The #TYPE line

In Windows PowerShell 5.1, `Export-Csv` writes an extra first line that looks like `#TYPE Selected.System.Management.Automation.PSCustomObject`. It records the .NET type of the objects. Excel treats that line as the header, so your real column names appear as ordinary data in row two, and the sheet looks wrong. Adding `-NoTypeInformation` removes it. PowerShell 7 leaves the line out by default, so the switch is harmless there and you can include it in every command. The inventory project checks for this: both CSV files must be free of the `#TYPE` line.

### Reading a CSV back

`Import-Csv` does the reverse: it reads a CSV file and turns each row back into an object, with the header names as property names. This is the basis of bulk administration. A file with one user per row can drive a loop that creates every account. One thing to know is that everything read from a CSV is text. A column that holds numbers arrives as strings, so sorting it sorts as text unless you convert the values with `[int]` or `[double]`.

### Other ways to save output

CSV is not the only destination, and the right choice depends on who reads the file.

| Need | Command | Result |
| --- | --- | --- |
| A table for Excel | `Export-Csv` | One row per object |
| The text exactly as shown on screen | `Out-File` | A plain text report |
| Data for another program or web service | `ConvertTo-Json` | JSON text |
| A page to email or publish | `ConvertTo-Html` | An HTML table |

`Out-File` captures the display text, so it is the place for a Format cmdlet: `Get-Service | Format-Table -AutoSize | Out-File C:\Reports\services.txt`. The redirection operator `>` does the same job as `Out-File`, and `>>` appends instead of overwriting. Be careful with text encoding. Windows PowerShell 5.1 writes `Out-File` and `>` output in UTF-16 by default, and PowerShell 7 uses UTF-8 without a byte order mark. If a tool cannot read your file, add `-Encoding UTF8`. The `ConvertTo-` cmdlets only convert, they do not save, so pipe them into `Out-File` or `Set-Content`.

### Building the inventory report

Now the pieces fit together. The first file has the columns ComputerName, OSVersion, Drive, FreeGB and TotalGB, one row per fixed drive. The computer name and OS version come from variables and the sizes are calculated, so each row is built as a calculated property:

```powershell
$computer = $env:COMPUTERNAME
$os = (Get-CimInstance Win32_OperatingSystem).Version
Get-Volume | Where-Object { $_.DriveType -eq 'Fixed' -and $_.DriveLetter } |
  Select-Object @{n='ComputerName'; e={$computer}},
                @{n='OSVersion'; e={$os}},
                @{n='Drive'; e={$_.DriveLetter}},
                @{n='FreeGB'; e={[math]::Round($_.SizeRemaining / 1GB, 2)}},
                @{n='TotalGB'; e={[math]::Round($_.Size / 1GB, 2)}} |
  Export-Csv C:\Reports\inventory.csv -NoTypeInformation
```

A line ending with a pipe continues on the next line, which keeps long pipelines readable. After running it, open the file with `Get-Content C:\Reports\inventory.csv` and read it before you send it to anyone. Checking the output yourself catches empty columns, a wrong unit or a stray `#TYPE` line.

### In practice

- Make a disk report for the ticket, saved where Priya can reach it:

```powershell
Get-PSDrive -PSProvider FileSystem | Select-Object Name, @{n='FreeGB'; e={[math]::Round($_.Free/1GB, 1)}} | Export-Csv C:\Reports\disk.csv -NoTypeInformation
```

- Take a quick detailed look at one object without saving anything:

```powershell
Get-Service Spooler | Format-List *
```

- Check that a file looks as intended before sending it:

```powershell
Get-Content C:\Reports\updates.csv -TotalCount 3
```

### Common mistakes

- Piping `Format-Table` into `Export-Csv`. You then export formatting data rather than your objects, and the file contains strange columns.
- Forgetting `-NoTypeInformation` on Windows PowerShell 5.1, which leaves the `#TYPE` line at the top of the CSV.
- Sending screen-formatted text with truncated columns. Use `Export-Csv` for data and `-Wrap` or `Format-List` for reading.
- Exporting into a folder that does not exist, which fails with an error about the path.
- Sorting numbers read back from a CSV without converting them, so 9 sorts after 10.

### Key ideas

- Format cmdlets change only the display and go last. Export cmdlets keep the data.
- `Export-Csv` writes one row per object and one column per property. Use `Select-Object` first to choose columns.
- On Windows PowerShell 5.1, add `-NoTypeInformation` to avoid the `#TYPE` line. PowerShell 7 omits it by default.
- `Import-Csv` reads rows back as objects, but every value is text.
- `Out-File`, `ConvertTo-Json` and `ConvertTo-Html` serve other readers.

### Key terms

- **Format cmdlets**: commands that control how objects look on screen.
- **CSV**: a text file of comma-separated values, one row per line.
- **Export-Csv**: the cmdlet that saves objects as a CSV file.
- **Out-File**: the cmdlet that saves the text output to a file.
- **Calculated property**: a custom column defined with a Name and an Expression.

## Lesson 6: Modules and finding commands

By now you have used cmdlets such as `Get-Volume`, `Get-HotFix` and `Get-CimInstance` without asking where they live. Windows contains thousands of cmdlets, and they are not all loaded at once or even installed on every server. They are organised into **modules**: packages that group related commands, such as everything for networking or for storage. Knowing about modules explains two situations that confuse beginners: a command that works on one server and is "not recognised" on another, and a command you need that you cannot find. This final lesson shows how to see which modules exist, how to find the one that holds a command and how to get more safely. It also finishes the inventory by confirming that you are using the right commands for each piece of data.

### What a module is

A **module** is a file or folder that contains commands, and sometimes other items such as help files. When PowerShell loads a module, its cmdlets become available in your session. The commands you meet in this path come from modules with descriptive names. `Get-Volume` and `Get-Disk` are in the **Storage** module, `Get-NetIPAddress` is in **NetTCPIP**, `Get-WindowsFeature` and `Install-WindowsFeature` are in **ServerManager**, and the core commands such as `Get-ChildItem` and `Where-Object` come from modules whose names begin with `Microsoft.PowerShell`. Some modules arrive with Windows. Others arrive when you add a role or its management tools: the **ActiveDirectory** module appears once the Active Directory tools are installed, and **DnsServer** appears with the DNS Server role.

### Seeing what is available and what is loaded

Two views are worth knowing. `Get-Module` shows the modules loaded into your current session. `Get-Module -ListAvailable` shows every module that is installed and could be loaded:

```powershell
Get-Module
Get-Module -ListAvailable | Select-Object Name, Version
```

PowerShell looks for modules in the folders listed in the `PSModulePath` environment variable, and `$env:PSModulePath -split ';'` prints them one per line. Both editions have their own folders, so a module that is visible in Windows PowerShell 5.1 might not appear in PowerShell 7, one reason a command can be "missing" after you change editions.

You rarely need to load anything yourself. Since PowerShell 3.0, **module auto-loading** loads a module the first time you use one of its commands. Type `Get-Volume` and PowerShell finds the Storage module, loads it and runs the command. `Import-Module Storage` does it explicitly, and is the answer when you want to be sure or when a script must fail early if the module is missing.

### Which module does this command come from

Combine `Get-Command` with what you learned in the first lesson. Given a command name, you can ask where it came from:

```powershell
(Get-Command Get-NetIPAddress).Source
Get-Command -Module NetTCPIP
```

The first line prints the module that holds the command. The second lists every command in the NetTCPIP module, which is how you discover the whole family of networking commands in one go. If you know the module but not the command, `Get-Command -Module Storage -Verb Get` narrows the list to the commands that read information. These two questions, "what is in this module" and "which module has this command", cover most of what you need.

Roles matter here. A server that does not have the DNS Server role has no DnsServer module, so `Get-DnsServerZone` fails with a message that the term is not recognised. That is not a typing error. The command simply does not exist on that machine, and the fix is to install the role or its management tools, which later modules cover, or to run the command on a server that has them.

### Getting more commands from the PowerShell Gallery

The **PowerShell Gallery** is Microsoft's public repository of modules written by Microsoft and by other people and companies. `Find-Module` searches it and `Install-Module` downloads one:

```powershell
Find-Module -Name PSWindowsUpdate
Install-Module -Name PSWindowsUpdate -Scope CurrentUser
```

The first time you install from the Gallery, PowerShell asks you to confirm that you trust the repository (and may offer to install a helper component called the NuGet provider). The `-Scope CurrentUser` option installs for your account alone, which does not need administrator rights. Without it, the module is installed for every user and needs elevation.

Treat the Gallery like any software download. A module is code that runs with your permissions, and on a server that can mean administrator permissions. Before installing one, check who published it, how many people have downloaded it and what its page says it does, and test it on a lab machine rather than on a production server. Install only modules you trust, and prefer the ones that ship with Windows when they do the job. The newer **PSResourceGet** commands (`Find-PSResource` and `Install-PSResource`) do the same job and come with PowerShell 7.4 and later.

### Finishing the inventory with the right commands

You can now justify each choice in Priya's report. Disk sizes and free space come from `Get-Volume`, which lives in the Storage module. The operating system version comes from `Get-CimInstance Win32_OperatingSystem`, a command from the CimCmdlets module that reads management information stored by Windows. Installed updates come from `Get-HotFix`, which belongs to the Microsoft.PowerShell.Management module. All of these ship with the operating system, so nothing has to be downloaded and the report can be produced on any Windows Server 2025 machine. If a colleague runs your commands and gets "not recognised", the questions to ask are which module the command belongs to, and whether it is installed on their computer.

A habit worth building is to verify a command before relying on it. Run `Get-Command <name>` to confirm it exists, `Get-Help <name> -Examples` to see how it is meant to be used and `(Get-Command <name>).Source` to learn what to install if it is missing.

### In practice

- List the commands that manage server roles and features:

```powershell
Get-Command -Module ServerManager
```

- Find the networking commands used to read IP settings:

```powershell
Get-Command -Module NetTCPIP -Verb Get
```

- A colleague reports that `Get-ADUser` is not recognised on a file server. Check whether the module exists on that machine:

```powershell
Get-Module -ListAvailable ActiveDirectory
```

Nothing is returned if the Active Directory tools are not installed, which explains the error.

### Common mistakes

- Concluding that a command does not exist because it is missing on one machine, when the module or role is simply not installed there.
- Installing random Gallery modules on production servers without review.
- Forgetting that Windows PowerShell 5.1 and PowerShell 7 have separate module folders, so a module visible in one may be missing in the other.
- Using `Install-Module` without `-Scope CurrentUser` from a non-elevated window and then reading the permission error as a network problem.

### Key ideas

- Commands come in modules. `Get-Module -ListAvailable` shows what is installed and `Get-Module` shows what is loaded.
- PowerShell auto-loads a module the first time one of its commands is used.
- `(Get-Command <name>).Source` names a command's module, and `Get-Command -Module <name>` lists its commands.
- Roles and management tools add modules such as ActiveDirectory and DnsServer.
- `Find-Module` and `Install-Module` use the PowerShell Gallery. Install only what you trust.

### Key terms

- **Module**: a package of related commands.
- **PowerShell Gallery**: the public repository where modules are published.
- **Auto-loading**: PowerShell loading a module when one of its commands is first used.
- **PSModulePath**: the list of folders PowerShell searches for modules.
- **Role**: a server function, such as DNS Server, that adds its own commands.
