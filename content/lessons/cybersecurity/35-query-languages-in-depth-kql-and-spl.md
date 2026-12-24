# Module 35: Query Languages in Depth: KQL and SPL

A SIEM is only as useful as the questions you can ask it. Kusto Query Language (KQL) powers Microsoft Sentinel, Microsoft Defender XDR advanced hunting and Azure Monitor logs. Search Processing Language (SPL) powers Splunk. Both read like a pipeline: start with a data source, then pass the rows through steps that filter, reshape and summarise them. This module teaches the shared habits first and the differences second, so you can move between the two. It covers filtering, aggregation, joins and lookups, pulling fields out of messy text with regular expressions, and keeping queries fast and cheap. All queries here are read-only questions about your own logs.

The lessons follow an analyst at a made-up company, Harbor Logistics, who is looking into repeated failed sign-ins. The accounts, hosts and addresses are examples; the addresses come from ranges reserved for documentation, so they never belong to a real system.

## Lesson 1: Tables, pipes and filters in KQL

A security alert tells you that something happened. A query is how you find out what, to whom, and how much. At Harbor Logistics, an alert says that one external address failed to sign in to several accounts overnight. To judge whether this is a nuisance or an attack, the analyst needs to count the failures, group them by account and by address, and read the result. This lesson teaches the basic shape of every KQL query. By the end you should be able to read a KQL query line by line and write one that filters, selects and counts events.

### Tables, rows and columns

KQL works on **tables**. A table is a set of **rows**, each one an event such as one sign-in or one process start, and **columns**, each one a field of that event such as the account name or the time. Which tables you have depends on what data your organisation sends to the SIEM. In Microsoft Sentinel, `SigninLogs` holds sign-ins to Microsoft Entra ID, `SecurityEvent` holds Windows Security events collected from your servers by an agent, and `Syslog` holds Linux and network device messages. In Microsoft Defender advanced hunting, `DeviceProcessEvents` holds every process launch on enrolled devices.

Table and column names are case-sensitive, so `signinlogs` is an error where `SigninLogs` works. That helps in one way: a typo produces an error instead of an empty result. Before writing a query on a table you do not know, list its columns and types with the `getschema` operator, for example `SecurityEvent | getschema`.

### The pipe: one step at a time

A query begins with a table name and passes its rows along a **pipe**, written `|`, through a series of operators. Each operator receives a table and produces a table, so you can read a query as a recipe: take this table, then keep these rows, then count them. Each step changes only what the previous step produced, which makes the query easy to build and to debug. If a result looks wrong, run the query again up to a line earlier and see what the table looked like at that point.

The most common operators are these. **`where`** keeps only the rows that match a condition. **`project`** keeps only the columns you name, in the order you give them. **`extend`** adds a new column calculated from others. **`summarize`** groups rows and computes totals, usually `by` one or more columns. **`sort by`** (also written `order by`) puts rows in order, and **`top N by`** returns the highest N rows. **`take`** returns an arbitrary sample of rows, useful for a quick look at the data, but not the newest or the most important ones.

### Filtering with where

The `where` operator takes a condition, and conditions use comparison operators. The text comparisons matter more than they look, because they differ in cost and in how they treat capital letters. `==` is an exact match and is case-sensitive. `=~` is an exact match that ignores case. `has` matches a whole term, ignoring case, so `Account has "admin"` matches `Admin` and `svc-admin` but not `administrator`, because `administrator` is a different term. `contains` matches any substring, so it would match all three, but it is slower because the engine has to scan the text instead of using its index of terms. When you are looking for a whole word, use `has`.

Other useful tests are `in`, which checks whether a value is in a list, with `!in` as its opposite, and `isempty()` and `isnotempty()` for missing values. Always filter on time first, for example `where TimeGenerated > ago(24h)`. Azure Monitor logs are partitioned by their `TimeGenerated` column, so a time filter lets the engine skip every partition outside the window before it does any other work. Times in Sentinel tables are in UTC, so convert before comparing them with local time.

### Reading a whole query

Here is the analyst's first query, counting failed Windows logons by account and source address over the last day:

```kusto
SecurityEvent
| where TimeGenerated > ago(24h)
| where EventID == 4625
| summarize Failures = count() by TargetAccount, IpAddress
| sort by Failures desc
| take 20
```

Read it from the top. The table is `SecurityEvent`. The first `where` keeps the last 24 hours. The second keeps event 4625, the Windows event for a failed logon. `summarize` then replaces the rows with one row per account and address pair, with a new column `Failures` holding how many events went into each. `sort by Failures desc` puts the largest first, and `take 20` keeps the first twenty. The result, a short table, is something a person can read. If one address appears against many accounts with a high count, the alert was right to worry.

### In practice

- Successful Entra sign-ins from outside an approved list of countries:

```kusto
SigninLogs
| where TimeGenerated > ago(7d)
| where ResultType == "0"
| where Location !in ("US", "GB")
| project TimeGenerated, UserPrincipalName, IPAddress, Location, AppDisplayName
```

`ResultType` of `"0"` means a successful sign-in. It is a string column, so compare it with a quoted value and check the type with `getschema`.
- Read every query from the top, one line at a time, and say what the table looks like after each pipe. If you cannot say, run it up to that line and look.
- Start with a short time window and `take 10`, to check the field names and values before asking the question over a month of data.

### Common mistakes

- Forgetting the time filter and scanning the whole retention period.
- Using `contains` when `has` would do, which is slower and can match unrelated text.
- Comparing a number to a text column, or the other way round, so nothing matches.
- Using `take` and treating the result as the full answer. It is only a sample.
- Ignoring the difference between event time (when it happened) and ingestion time (when the SIEM received it) when hunting for a late-arriving log.

### Key ideas

- A KQL query is a table name followed by operators joined by pipes, each taking a table and returning one.
- `where` filters rows, `project` and `extend` shape columns, `summarize` aggregates, `sort by` and `top` order, and `take` only samples.
- `has` matches a whole term and is faster than `contains`, which matches any substring.
- Filter on time first. Use `getschema` to check columns instead of guessing.
- Read a query one pipe at a time and check what each step produced.

### Key terms

- **KQL**: Kusto Query Language, used in Microsoft Sentinel, Defender XDR and Azure Data Explorer.
- **Table**: a set of rows (events) and columns (fields).
- **Pipe (`|`)**: passes the output table of one operator to the next.
- **`summarize`**: groups rows and computes aggregates such as `count()` or `dcount()`.
- **`has`**: term-based string match, faster than `contains`.

## Lesson 2: SPL search, stats, eval and transaction

The same alert at Harbor Logistics also reaches the team that uses Splunk for its web and firewall logs, so the analyst needs the same questions in a second language. SPL does the same job as KQL but starts differently: instead of naming a table, you search an index for matching events and then transform them. By the end of this lesson you should be able to write a basic Splunk search, aggregate it with `stats`, add a calculated field with `eval`, and know when `transaction` is the wrong tool.

### Searching an index

In Splunk, events are stored in an **index**. Each event also has a **sourcetype**, which names its format and tells Splunk how to split it into fields. A search starts with the part before the first pipe, which is a filter of terms and field values, for example:

```text
index=wineventlog EventCode=4625 earliest=-24h
```

This asks for events from the `wineventlog` index whose `EventCode` field is 4625, going back 24 hours. Naming the index and sourcetype, and setting a time range, is the equivalent of KQL's table name and time filter. It tells Splunk where to look before it does anything else, which is what keeps a search fast. Fields are usually found when you search, rather than stored in advance, and the names depend on the parsing rules of the add-on that handles the data. A field name is case-sensitive, but the value you search for is matched without regard to case, unless you use a case-sensitive form such as the `CASE()` directive.

### Transforming with a pipeline

After the first pipe, every command works on the results of the one before, as in KQL. **`stats`** aggregates events into a result table, like `summarize`: `stats count BY user, src_ip` counts events for each pair. Its other functions include `dc()` for the number of distinct values, `values()` for a list of the distinct values, `min()` and `max()`, and `earliest()` and `latest()`. **`eval`** creates a new field from an expression, for example `eval hour=strftime(_time,"%H")` takes the hour from the event's time. **`where`** filters rows using an expression after the pipe, and is different from the simple terms of the first part of the search. **`table`** and **`fields`** choose columns, **`sort`** orders results and **`head`** keeps the first N.

To see how a count changes over time, **`timechart`** counts events in time windows, as in `timechart span=1h count`, and **`bin`** (also called `bucket`) rounds each event's time down to a window so `stats` can group by it.

### Putting it together

The analyst's Splunk version of the first query:

```text
index=wineventlog EventCode=4625 earliest=-24h
| stats count AS failures BY Account_Name, Source_Network_Address
| sort - failures
| head 20
```

`stats` counts the failures for each account and address, and `AS failures` names the result column. `sort - failures` puts the largest first, and `head 20` keeps twenty rows. To pick out accounts attacked from many sources, add `eval` and `where`:

```text
index=wineventlog EventCode=4625 earliest=-24h
| stats count AS failures, dc(Source_Network_Address) AS sources BY Account_Name
| eval suspicious=if(failures>50 AND sources>5, "yes", "no")
| where suspicious="yes"
```

This counts failures and distinct sources per account, labels each account with the `if()` function and keeps only those labelled "yes". The thresholds, 50 and 5, are examples; choose yours from what is normal in your own data. A rule that fires every day on harmless activity is soon ignored, and one set too high misses the real attack, so look at a few weeks of results before you fix the numbers, and revisit them when the business changes.

### Grouping events: transaction versus stats

Sometimes you want all the events of one session together, such as every web request between a user's first and last visit. The **`transaction`** command does this: it groups events that share a field, such as a session ID, into one combined event. It is flexible, but it holds events in memory while it works, which makes it slow and expensive on large data. When all you need is the count, the first and last time, or the duration, `stats` can do the same job much faster:

```text
index=web sourcetype=access_combined earliest=-4h
| stats earliest(_time) AS start, latest(_time) AS end, count BY session_id
| eval duration=end-start
```

Use `transaction` only when you need the combined events themselves, for example to read the text of the whole session in order.

### Common field names

Splunk's **Common Information Model (CIM)** is a set of standard field names, such as `user`, `src` and `dest`, that add-ons map their data onto. When your data has been mapped to it, a single search or detection rule works on logs from different products. When it has not been mapped, you must use the field names that the add-on produced, such as `Account_Name` above, and the field sidebar shows you what they are. This is also why a search copied from a blog post or another company often returns nothing: it uses field names from a different add-on or a different version of the data. Rename the fields in the search to match yours, and check a few results by eye against the raw events before trusting the counts.

### In practice

- Check the field names on your own system before reusing any search from another source. Run your index with `| head 5` and look at the field list.
- Run a long search first over one hour, check the numbers, and widen it afterwards.
- When a colleague's search uses `transaction`, ask whether `stats` with `BY` would answer the same question.

### Common mistakes

- Searching `index=*` over a long time range instead of naming the index and sourcetype.
- Using `transaction` when `stats` would answer the question at a fraction of the cost.
- Putting a heavy filter after a `stats` command that could have gone before it, so the engine processes far more events than needed.
- Assuming a field exists on every event. An event without the field is left out of a `stats ... BY field`, which can hide data.
- Copying a search without checking that the field names match your data.

### Key ideas

- A Splunk search starts with an index, sourcetype, time range and field filters, then transforms the results through pipes.
- `stats` aggregates, `eval` calculates new fields, `where` filters after a pipe, and `timechart` counts over time.
- `stats` with `BY` is usually the cheaper way to get durations, counts and first or last times.
- `transaction` groups related events but costs memory. Use it only when you need the combined events.
- The CIM gives common field names across data sources, when your data is mapped to it.

### Key terms

- **SPL**: Search Processing Language, used in Splunk.
- **Index and sourcetype**: where events are stored and how they are parsed.
- **`stats`**: aggregates events into a results table.
- **`eval`**: creates or changes a field using an expression.
- **`transaction`**: groups related events into one, at higher cost.
- **CIM**: Splunk's Common Information Model of standard field names.

## Lesson 3: Joins, lookups and time bucketing

The analyst now knows that the address `203.0.113.50` failed against 40 accounts. A count alone is not an answer. Were any of those accounts senior staff? Did the address succeed anywhere? Is 40 failures an unusual night or a normal one? Each question needs data from somewhere else: a list of important accounts, another table of successful sign-ins, or the same count from last week. After this lesson you should be able to combine two sets of data in KQL and SPL, enrich events from a reference list, and count events in time windows to compare against a normal baseline.

### Joining two tables

A **join** combines two sets of rows by matching a column that appears in both, called the key. The important choice is the **kind** of join. In KQL, `join kind=inner` keeps only rows that have a match on both sides. `leftouter` keeps every row from the left side, with empty values where nothing matched. `leftanti` keeps the left rows that have *no* match on the right, which answers questions of the form "this happened and that did not".

Here is an example of the last kind: addresses that had failed sign-ins but never a successful one in the same period.

```kusto
let failures = SigninLogs
| where TimeGenerated > ago(1d) and ResultType != "0"
| summarize Failures = count() by IPAddress;
let successes = SigninLogs
| where TimeGenerated > ago(1d) and ResultType == "0"
| distinct IPAddress;
failures
| join kind=leftanti successes on IPAddress
```

The `let` lines give a name to each intermediate table. The `join` keeps the failure rows whose address does not appear in the successes. Swap in `inner` and the result would be the addresses that failed and also succeeded, which is the more worrying case.

Joins are heavy, so shape the data first. KQL joins work best when the first, left table is the smaller one, and the keys have the same type on both sides. Filter both tables and drop unneeded columns with `project` before the join, so that it works on as few rows as possible.

### Enriching from a small list

Often one side is just a short reference list. Microsoft Sentinel lets you keep these as **watchlists**, and `_GetWatchlist("name")` reads one as a table. KQL also has a `lookup` operator, which is a lighter alternative to `join` for adding columns from a small table to a large one. In Splunk the equivalent is **`lookup`**, which adds fields from a lookup table, such as a CSV file uploaded to Splunk, at search time:

```text
index=wineventlog EventCode=4624 earliest=-24h
| lookup hr_users.csv user AS Account_Name OUTPUT department
| stats count BY department
```

This reads each logon event, looks up its account name in the file `hr_users.csv`, adds the `department` field and counts logons per department. Splunk also has a `join` command, which runs a second search as a **subsearch**, but subsearches are cut off at limits on rows and time, so for large data prefer `lookup`, or a single `stats` over both datasets joined by a common field.

### Matching keys carefully

Most failed joins are quiet failures: the query runs and returns nothing, because the keys did not match. `Alice@harbor.example` and `alice@harbor.example` are different strings, and so are a text value `"5"` and a number 5. Make both sides the same case with `tolower()`, and the same type, before joining. Here is the analyst's check on important accounts, using a watchlist of VIPs:

```kusto
let vips = _GetWatchlist('VipAccounts') | project UserPrincipalName = tolower(SearchKey);
SigninLogs
| where TimeGenerated > ago(7d)
| extend UserPrincipalName = tolower(UserPrincipalName)
| join kind=inner vips on UserPrincipalName
| summarize Attempts = count(), Failures = countif(ResultType != "0") by UserPrincipalName, bin(TimeGenerated, 1d)
```

Both sides are lower-cased, and the result shows, for each VIP and day, the total attempts and the failures. `countif()` counts only the rows that meet the condition, so one pass gives both totals. If a VIP shows many failures from an address that also attacked other accounts, the analyst has linked the single alert to the people it matters most for, and can warn them first. The same shape of query works for any reference list: privileged accounts, servers that hold customer data, or addresses of known scanners.

### Counting over time

The last part of the question, whether 40 failures is unusual, needs **time bucketing**: grouping events into windows so you can count per hour or per day. In KQL, `bin(TimeGenerated, 1h)` inside `summarize` rounds each time down to the hour. In SPL, use `timechart span=1h count`, or `bin _time span=1h` followed by `stats`. For example, `index=proxy earliest=-24h | timechart span=1h count` draws one value per hour.

A bucketed count means little on its own. The useful comparison is against a **baseline**, the normal level. Count per hour for today, then for the same weekday a week earlier, and look at the difference. Choose the bucket size to suit the pattern: one-minute buckets show a brute-force burst, while daily buckets show a slow trend over weeks. Too coarse a bucket hides the spike, and too fine a bucket makes a chart that is mostly noise.

### In practice

- Before a join, run each side separately and note its row count. After the join, check the count again. If it is zero, suspect the keys. If it is far larger than either side, duplicate keys have multiplied the rows.
- Keep reference lists, such as VIP accounts or known scanner addresses, in watchlists or lookup tables with an owner who keeps them up to date, because a stale list gives confident wrong answers.
- Show the same chart for today and last week side by side in the incident notes.
- Write down the join kind you chose and why, in a comment above the query, so the next reader does not have to work it out.

### Common mistakes

- Joining on a key with different cases or types, so nothing matches and the result is silently empty.
- Running a join on the full, unfiltered tables.
- Expecting a join to return one row per key. Duplicate keys multiply rows.
- Forgetting that a subsearch in SPL is cut off at its limits, so results can be incomplete without an obvious error.
- Choosing a bucket size that is too coarse to see the pattern or too fine to be readable.

### Key ideas

- A join combines two datasets on a key. The kind (`inner`, `leftouter`, `leftanti`) decides which rows survive.
- Filter and shrink both sides before a join, make the keys the same case and type, and check row counts.
- Use watchlists, `lookup`, or a single `stats` over both datasets to enrich large data with a small list.
- Time bucketing counts events per window. A baseline from a comparable earlier period gives the count meaning.

### Key terms

- **Join**: combining two datasets on a shared key.
- **Lookup / watchlist**: a small reference table used to enrich events.
- **Subsearch**: a search run inside another, subject to limits.
- **Bucket (bin)**: a fixed time window used for counting.
- **Baseline**: normal behaviour to compare against.

## Lesson 4: Parsing messy fields with regex and extraction

Not every log arrives with neat columns. Harbor Logistics' firewall writes each event as one line of text, and the analyst wants to know which outside addresses were blocked while trying to reach the remote desktop port. The useful values, the source address and the port, are buried inside the line, so the query cannot filter or group on them yet. After this lesson you should be able to pull values out of text into fields using KQL's `parse` and `extract` and SPL's `rex`, test your pattern, and know when to extract in the query and when at ingestion.

### Why extraction is needed

A log line from a firewall, a web server or a custom application is often a single string, such as this one:

```text
Dec 18 03:12:44 fw01 DENY src=203.0.113.50 dst=10.0.0.5 dport=3389 proto=TCP
```

A human sees an address, a destination and a port. To the SIEM it is one piece of text, and to count by source address it must first be split into fields. This is **extraction**, and the tools are patterns that describe where each value sits. Until you extract, the only thing you can do with such a line is search it for words, which finds the lines but cannot count them by address, sort them by port or join them with another table. Once the values are fields, the whole toolkit from lessons 1 to 3 applies to them.

### Regular expressions in short

A **regular expression**, or **regex**, is a pattern language for matching text. A handful of pieces cover most security work. `\d` matches one digit and `\w` one letter, digit or underscore. `.` matches any single character. `+` means "one or more of the previous", `*` means "zero or more", and `?` means "optional". `[^ ]+` matches any run of characters that are not spaces, which is how you grab one word. Brackets `( )` form a **capture group**, the part of the match you want to keep as a value. Splunk and many tools use `\S+` for "a run of non-space characters". Applied to the firewall line above, the pattern `src=(\S+)` finds the text `src=`, then keeps everything up to the next space, which is the address `203.0.113.50`. Each piece is simple, and a longer pattern is just several of them in a row, so build a pattern one piece at a time and test it after each addition.

### Extracting in KQL

For text in a fixed shape, KQL's `parse` operator is easiest to read: you write the line with names where the values go.

```kusto
Syslog
| where TimeGenerated > ago(1d) and SyslogMessage startswith "DENY"
| parse SyslogMessage with "DENY src=" Src " dst=" Dst " dport=" DstPort:int " proto=" Proto
| summarize Denies = count() by Src, DstPort
| sort by Denies desc
```

The words in quotes are the fixed text between the values, and each name takes everything up to the next quoted word. `:int` converts the port to a number, which lets you compare it with `==` or sort it properly. Because `parse` expects the text to follow the shape you wrote, a line in a different shape produces empty fields instead of an error, which is why the next section on testing matters. When you need a pattern instead, `extract(regex, captureGroup, text)` returns one value, and `parse_json()` splits a column that holds JSON.

### Extracting in SPL

SPL uses **`rex`**, which takes a regex with named capture groups:

```text
index=firewall "DENY"
| rex field=_raw "src=(?<src>\S+)\s+dst=(?<dst>\S+)\s+dport=(?<dport>\d+)"
| stats count BY src, dport
| sort - count
```

`(?<src>\S+)` captures a run of non-space characters and stores it in a field called `src`. SPL also has `spath` for JSON and XML. The pattern reads like this: `src=` is literal text, `(?<src>\S+)` captures the address, `\s+` skips the spaces between the values, and `(?<dport>\d+)` captures one or more digits for the port. If a field name in the pattern is `dport`, then the search afterwards can group by `dport` exactly as if Splunk had extracted it itself. Both languages let you filter and group on the new fields as on any other, and for a regular expression in KQL you would use `extract` or `extract_all` where the shape of the text varies too much for `parse`.

### Testing the pattern

A regex tuned on a single line often breaks on the next. Test it on many real lines, including the awkward ones: empty values, extra spaces, IPv6 addresses and unusual user names. Then measure what you lost. Count the rows where the extracted field is empty, such as `where isempty(Src)` in KQL, so you know how many events your pattern missed. A pattern that silently skipped 30 percent of the logs gives a count that looks right and is wrong.

Be careful with `.*`, which means "any characters, as many as possible". It matches more than you intended and can be slow on long lines. Prefer a specific class such as `[^ ]+`.

### Extract once, not in every query

If your team writes the same regex in every query, there will be slightly different versions, and field names will drift apart. Where you can, extract at ingestion, using a data collection rule or transformation in Azure, or a field extraction or add-on in Splunk. The parsed field is then available to everyone, faster, with the same name. Keep extraction in a query for one-off investigations and for testing a pattern before you make it permanent. Hand the tested pattern to whoever looks after the data connector, with the sample lines you tested it on, so they can add it to the parser and the whole team benefits from your work.

### Treat the text as hostile

Log text can contain whatever an attacker typed: a user name, a web address, a user agent. Treat extracted values as untrusted data. Do not paste them into a shell command, a web page or a ticket template without escaping them, because they may contain commands or markup. A user agent string in a web log, for instance, is chosen entirely by the client, and an attacker can fill it with script tags or shell characters to trick a tool or a person who displays it carelessly. The same applies when a playbook takes an extracted address or file name and passes it to another system: validate it first, and allow only the characters a real value could contain. Reading the data is safe. Acting on it without checking is where the risk begins.

### In practice

- Write the log line you are parsing at the top of the query as a comment, so the next reader can see what the pattern expects.
- Use documentation address ranges (such as `203.0.113.0/24`) in training examples and shared notes. Real addresses can identify real systems.
- Compare the count of extracted events with the count of the raw events, and investigate the difference.

### Common mistakes

- Trusting an extraction without checking how many events it skipped.
- Writing a regex that works on one sample and fails on the format's variants.
- Extracting in every query when one parser would serve all of them.
- Using `.*` everywhere, which is slow and can match the wrong part of the line.
- Treating extracted values as trusted input.

### Key ideas

- Raw log lines must be split into fields before you can filter or group on their values.
- A regex describes a text pattern, and a capture group marks the part to keep.
- KQL uses `parse`, `extract` and `parse_json`. SPL uses `rex`, `spath` and `extract`.
- Test on varied lines and count the events that did not match.
- Extract once at ingestion when you can, and treat all extracted text as untrusted.

### Key terms

- **Regex**: a pattern language for matching text.
- **Capture group**: the part of a regex match that is kept as a value.
- **`parse` / `extract` / `rex`**: operators that pull values out of text.
- **Ingest-time parsing**: extracting fields as data arrives, so queries do not have to.

## Lesson 5: Query performance and cost

The analyst's first query worked, but the team's shared workspace slowed down at nine in the morning, and one colleague's 90-day search of the whole firewall index ran for twenty minutes and held up everyone else. Queries are not free. In Microsoft Sentinel and Azure Monitor, you pay for data that is ingested and, for some kinds of storage and search, for what a query reads. In Splunk, long searches use search capacity that analysts share. After this lesson you should be able to tell why a query is slow or expensive, rewrite it, and use the platform's tools to check the result.

### Read less data

Almost all of a query's cost comes from how much data it reads, so the main habit is to **filter early**. The reason is that a query is run as a series of steps, and each step handles whatever the previous one passed on. If the first step passes on a month of events, every later step must handle a month of events. Put the time range and the most selective conditions first, before `join`, `summarize` or `eval`, so the engine reads less and has less to carry through the later steps. **Selectivity** is how much a filter narrows the data: `EventID == 4625` removes most events from a Windows table, while `Computer != ""` removes almost none.

Narrow the scope as well. In KQL, name the single table you need instead of searching across tables. In Splunk, name the index and sourcetype, and avoid `index=*` unless you truly do not know where the data is. When you do not know, search a short time window first to find the right source, then widen the window.

### Carry less data

After the engine has found the rows, every extra column and row costs more. Drop columns with `project` (KQL) or `fields` (SPL) before a join or a sort. Shrink big results with `summarize` or `stats` before you show them, because a table of counts is smaller than the events behind it. Prefer the cheaper operator when two give the same answer: `has` over `contains` in KQL, `stats` over `transaction` in SPL, and a watchlist or `lookup` over a join of two large tables.

### Test small, then widen

Check the logic on a small slice. Run the query over one hour, with `take 10` or `head 10`, and confirm that each stage returns about the number of rows you expect. Only then widen the time range. A mistake in a join found on an hour of data costs a second, and the same mistake on 90 days costs minutes and other people's capacity. Also correct before fast: do not tune a query that gives wrong answers. Make it right, then make it fast, and re-check the result after each change, because an optimisation that changes the answer is a bug.

### Saving the heavy work

If a team runs the same heavy query every morning, repeat the work once and keep the result. In Sentinel, a scheduled query or a summary rule can write the result into a table that later queries read cheaply. In Splunk, a scheduled saved search, a summary index or a data model does the same. The work then happens once, in a quiet period, and many analysts reuse it.

Data age matters too. Recent data in the fast tier is quick and cheap to query. Older data in archive or low-cost tiers can be slower, have fewer query features and, on some platforms, be billed for each query, so check your platform's pricing and limits before you search it.

### Measuring instead of guessing

Both platforms show what a query did. Azure's query statistics, shown beside the result, report how much data was scanned and how long it took, and the `Usage` table reports how much data is ingested for each table. In Splunk, the job inspector lists how many events a search scanned and how long each stage took. A large gap between events scanned and events returned means the search is not selective enough. Use those numbers to see whether a rewrite actually helped. Keep a note of the figures before and after, because they are the evidence that the change was worth making, and they are the easiest way to teach colleagues why a habit matters. A query that reads 40 times less data for the same answer needs no further argument. It is also worth looking at the most expensive queries your team runs each week, since a small number of them usually account for most of the load, and fixing those gives the largest gain for the least work.

### In practice

Here is a slow query and its rewrite. Before:

```kusto
SecurityEvent
| where Account contains "admin"
| join kind=inner (SecurityEvent | where EventID == 4624) on Account
| where TimeGenerated > ago(30d)
```

This scans the table twice, uses the slower `contains`, joins two large sets and puts its time filter last, so the engine is asked to read the whole retention period first. After, with the time filter first, a cheaper operator and fewer columns:

```kusto
SecurityEvent
| where TimeGenerated > ago(1d)
| where EventID == 4624 and Account has "admin"
| project TimeGenerated, Account, Computer, IpAddress
```

It reads one day instead of 30, filters to one event type, uses `has`, and needs no join at all.

- Write down the question, and the cheapest data source that can answer it, before you write the query.
- In Splunk, open the job inspector for a slow search and compare the events scanned with the events returned.

### Common mistakes

- Searching 30 or 90 days to answer a question about this morning.
- Joining two big tables when a filtered subset or a lookup is enough.
- Scheduling a heavy query to run every few minutes, which uses capacity and, on some platforms, costs money.
- Leaving a query running with no time limit while testing.
- Optimising before the query is correct.

### Key ideas

- Cost follows the amount of data read, so filter early on time and selective conditions, and name the table or index.
- Drop columns and aggregate before sorting or joining, and choose cheaper operators.
- Test on a small window first, then widen. Make it right before making it fast.
- Save repeated heavy work as scheduled summaries, and check the pricing of archived data.
- Measure with the platform's own statistics and job inspector.

### Key terms

- **Selectivity**: how much a filter narrows the data.
- **Scan**: reading stored data to evaluate a query.
- **Summary / saved search**: precomputed results that save repeated work.
- **Hot and cold tiers**: fast, recent storage versus cheaper, slower storage.
