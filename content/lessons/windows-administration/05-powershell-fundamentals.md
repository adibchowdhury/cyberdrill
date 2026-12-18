# Module 5: PowerShell Fundamentals

## Lesson 1: Cmdlets, verb-noun naming and Get-Help

PowerShell is the main command-line and automation tool for Windows administration. Its commands, called **cmdlets**, follow a predictable **Verb-Noun** pattern, so once you know the pattern you can often guess a command before looking it up.

### Key ideas
- Cmdlets are named Verb-Noun: `Get-Service`, `Stop-Process`, `New-Item`, `Set-Location`. Common verbs: Get, Set, New, Remove, Start, Stop, Enable, Disable.
- Parameters start with a dash: `Get-Service -Name Spooler`. Some parameters can be positional: `Get-Service Spooler`.
- **Get-Help** explains any command: `Get-Help Get-Service -Examples` shows practical examples. Run `Update-Help` (as admin) to download the full help.
- **Get-Command** finds commands: `Get-Command *service*` or `Get-Command -Noun NetIPAddress`.
- Aliases are shortcuts for common commands: `dir`, `ls` and `gci` all run `Get-ChildItem`.
- Windows includes **Windows PowerShell 5.1**. **PowerShell 7** is the newer cross-platform version installed separately; most admin commands work in both.

### In practice
- `Get-Command -Verb Get -Noun *Net*` lists networking commands.
- `Get-Help Install-WindowsFeature -Detailed` explains every parameter.
- Tab completion fills in command and parameter names as you type.

### Common mistakes
- Memorizing commands instead of learning to find them with Get-Command and Get-Help.
- Writing scripts with aliases. They are fine at the prompt, but full names make scripts readable.

### Key terms
- **Cmdlet**: a PowerShell command.
- **Parameter**: a named option passed to a command.
- **Alias**: a short alternative name for a command.

## Lesson 2: The pipeline and objects

The biggest difference between PowerShell and older shells is that PowerShell passes **objects**, not text. Each command outputs objects with properties, and the **pipeline** (`|`) hands them to the next command, which can work with those properties directly.

{{visual:powershell-pipeline}}

### Key ideas
- `Get-Service` outputs service objects with properties such as Name, Status and StartType. What you see on screen is just a formatted view.
- The pipeline sends one command's output into the next: `Get-Service | Where-Object Status -eq 'Running'`.
- **Get-Member** shows an object's properties and methods: `Get-Service | Get-Member`.
- Because objects keep their structure, you never need to cut up text to find a column.

### In practice
- `Get-Process | Sort-Object CPU -Descending | Select-Object -First 5` lists the five processes using the most CPU time.
- `Get-Service -Name Spooler | Restart-Service` passes the service object straight into Restart-Service.
- Use `Get-Member` whenever you are not sure what properties are available.

### Common mistakes
- Treating output as text and trying to parse it. Ask for the property instead.
- Assuming the columns on screen are all the properties. Many more exist; `Select-Object *` shows them.

### Key terms
- **Object**: structured data with properties and methods.
- **Pipeline**: passing output from one command to the next with `|`.
- **Property**: a named value on an object.

## Lesson 3: Filter, sort and select

Most admin questions are "show me the things that match this, in this order, with these details". Three cmdlets answer them: **Where-Object** filters, **Sort-Object** orders and **Select-Object** picks properties or a number of results.

### Key ideas
- `Where-Object` keeps objects that match a condition: `Where-Object Status -eq 'Stopped'`. For complex conditions: `Where-Object { $_.Length -gt 1MB -and $_.Extension -eq '.log' }`, where `$_` is the current object.
- Comparison operators: `-eq`, `-ne`, `-gt`, `-lt`, `-ge`, `-le`, `-like` (wildcards), `-match` (regular expressions).
- `Sort-Object` orders by one or more properties: `Sort-Object Length -Descending`.
- `Select-Object` picks properties (`Select-Object Name, Status`) or limits results (`-First 10`).
- **Filter early**: many cmdlets have their own filter parameters, which are faster than filtering afterwards, for example `Get-ChildItem -Filter *.log`.

### In practice
- Find large log files: `Get-ChildItem C:\Logs -Recurse -File | Where-Object Length -gt 100MB | Sort-Object Length -Descending | Select-Object FullName, Length`.
- Find services set to start automatically that are not running: `Get-Service | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -ne 'Running' }`.

### Common mistakes
- Using `=` or `>` for comparisons. In PowerShell, `>` redirects output to a file.
- Sorting or selecting before filtering, which processes far more data than needed.

### Key terms
- **Filter**: keep only matching objects.
- **$_**: the current object in the pipeline.
- **Comparison operator**: `-eq`, `-gt`, `-like` and so on.

## Lesson 4: Variables and basic types

**Variables** store values so you can reuse them. In PowerShell they start with `$`. Values have **types** (text, numbers, true/false, lists), and knowing the type explains how a value behaves.

### Key ideas
- Assign with `=`: `$server = 'HQ-FS01'`, `$count = 5`.
- Common types: strings (text), integers, booleans (`$true`, `$false`), arrays (lists) and hashtables (key-value pairs).
- Arrays: `$servers = 'HQ-FS01', 'HQ-DC01'`; access with `$servers[0]`.
- Hashtables: `$user = @{ Name = 'Dana'; Department = 'Office' }`; access with `$user.Name`.
- Double quotes expand variables (`"Server: $server"`); single quotes do not (`'Server: $server'`).
- Variables can hold command output: `$services = Get-Service`.

### In practice
- Store a result once and reuse it: `$disk = Get-PSDrive C` then `$disk.Free / 1GB`.
- Use `.GetType()` to check a type: `$count.GetType().Name`.
- PowerShell understands size units: `1GB`, `500MB`.

### Common mistakes
- Using single quotes and wondering why `$server` appears literally in the output.
- Reusing a variable name for something different in a long script, which causes confusing bugs.

### Key terms
- **Variable**: a named stored value.
- **Array**: an ordered list of values.
- **Hashtable**: a set of key-value pairs.

## Lesson 5: Format and export output

PowerShell decides how to display objects, but you control the final output. **Format-** cmdlets change how results appear on screen. **Export** and **Out-** cmdlets save results to files for reports, tickets and other tools.

### Key ideas
- `Format-Table` shows columns; `Format-List` shows every chosen property on its own line, useful for one detailed object.
- Format cmdlets produce display output only. Use them **last** in the pipeline: nothing useful can follow them.
- `Export-Csv` saves objects as a CSV file (opens in Excel): `Export-Csv report.csv -NoTypeInformation`.
- `Out-File` saves the text as it appears on screen. `ConvertTo-Json` and `ConvertTo-Html` produce other formats.
- `Import-Csv` reads a CSV back into objects, which is the basis of bulk administration.

### In practice
- Disk report: `Get-PSDrive -PSProvider FileSystem | Select-Object Name, @{n='FreeGB'; e={[math]::Round($_.Free/1GB, 1)}} | Export-Csv C:\Reports\disk.csv -NoTypeInformation`.
- Quick detailed look: `Get-Service Spooler | Format-List *`.

### Common mistakes
- Piping Format-Table into Export-Csv. You export formatting data, not your objects.
- Sending reports with truncated columns because Format-Table cut them to fit the screen.

### Key terms
- **Format cmdlets**: control display only.
- **CSV**: comma-separated values file.
- **Calculated property**: a custom column defined with `@{n=...; e={...}}`.

## Lesson 6: Modules and finding commands

PowerShell commands come in **modules**, packages that group related cmdlets: networking, storage, Active Directory and more. Windows and installed roles bring their own modules, and more are available from the **PowerShell Gallery**.

### Key ideas
- List available modules: `Get-Module -ListAvailable`. List loaded ones: `Get-Module`.
- PowerShell loads a module automatically the first time you use one of its commands.
- Find a module's commands: `Get-Command -Module NetTCPIP`.
- Role-specific modules appear when you install the role or its management tools, such as ActiveDirectory or DnsServer.
- `Find-Module` and `Install-Module` get modules from the PowerShell Gallery. Install only modules you trust, from known publishers.

### In practice
- `Get-Command -Module ServerManager` lists Get-WindowsFeature and Install-WindowsFeature.
- `Get-Command -Module NetTCPIP` lists the networking cmdlets used to configure IP settings.
- Check where a command comes from: `(Get-Command Get-NetIPAddress).Source`.

### Common mistakes
- Assuming a command does not exist because it is missing on one machine, when its module or role is not installed there.
- Installing random gallery modules on production servers without review.

### Key terms
- **Module**: a package of related commands.
- **PowerShell Gallery**: the public repository of modules.
- **Auto-loading**: modules load when a command is first used.
