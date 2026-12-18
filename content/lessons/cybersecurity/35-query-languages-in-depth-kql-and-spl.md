# Module 35: Query Languages in Depth: KQL and SPL

A SIEM is only as useful as the questions you can ask it. Kusto Query Language (KQL) powers Microsoft Sentinel, Microsoft Defender XDR advanced hunting and Azure Monitor logs. Search Processing Language (SPL) powers Splunk. Both read like a pipeline: start with a data source, then pass the rows through steps that filter, reshape and summarise them. This module teaches the shared habits first and the differences second, so you can move between the two. It covers filtering, aggregation, joins and lookups, pulling fields out of messy text with regular expressions, and keeping queries fast and cheap. All queries here are read-only questions about your own logs.

## Lesson 1: Tables, pipes and filters in KQL

A KQL query starts with a table name and sends its rows through a series of operators joined by the pipe character `|`. Each operator takes a table in and produces a table out.

### Key ideas
- A table holds rows (events) and columns (fields). In Microsoft Sentinel, `SigninLogs` holds Microsoft Entra sign-ins, `SecurityEvent` holds Windows Security events collected by the agent, and `DeviceProcessEvents` in Defender advanced hunting holds process launches.
- **`where`** keeps rows that match a condition. Put the time filter first, because it lets the engine skip data it does not need. For example `where TimeGenerated > ago(24h)`.
- **`project`** keeps (and orders) only the columns you name. **`extend`** adds a calculated column. **`summarize`** aggregates rows, usually `by` one or more columns. **`sort by`** (or `order by`) orders rows, **`take`** returns an arbitrary sample of rows and **`top N by`** returns the highest N.
- String comparison operators differ in cost and case handling: `==` is exact and case-sensitive, `=~` is exact and case-insensitive, `has` matches a whole term (case-insensitive) and `contains` matches any substring. `has` is faster than `contains` because the engine indexes terms.
- `in` tests membership in a list, and `!in` is the opposite. `isnotempty()` and `isempty()` test for missing values.
- Time functions such as `ago(1h)`, `between (start .. end)` and `bin(TimeGenerated, 1h)` handle windows and buckets. Timestamps in Sentinel tables are UTC.
- Table and column names in KQL are case-sensitive, and the engine reports an error for an unknown one, which is a quick way to catch typos.

### In practice
- Failed Windows logons in the last day, counted by account and source address:

```kusto
SecurityEvent
| where TimeGenerated > ago(24h)
| where EventID == 4625
| summarize Failures = count() by TargetAccount, IpAddress
| sort by Failures desc
| take 20
```

- Successful Entra sign-ins from outside an approved country list:

```kusto
SigninLogs
| where TimeGenerated > ago(7d)
| where ResultType == 0
| where Location !in ("US", "GB")
| project TimeGenerated, UserPrincipalName, IPAddress, Location, AppDisplayName
```

- Read a query from the top, one line at a time, and say what the table looks like after each pipe. If you cannot say, run the query up to that line and look.
- In the query editor, use `getschema` (for example `SecurityEvent | getschema`) to list a table's columns and types before guessing at field names.

### Common mistakes
- Forgetting the time filter and scanning the whole retention period.
- Using `contains` when `has` would do, which is slower and can match unrelated text.
- Comparing a number field to a quoted string. `ResultType` in `SigninLogs` is a string in many workspaces, so check the column type with `getschema`.
- Using `take` and treating the result as the full answer. `take` returns an arbitrary sample, not the newest or the most important rows.
- Ignoring the difference between event time (when it happened) and ingestion time (when the SIEM received it) when hunting for a late-arriving log.

### Key terms
- **KQL**: Kusto Query Language, used in Microsoft Sentinel, Defender XDR and Azure Data Explorer.
- **Pipe (`|`)**: passes the output table of one operator to the next.
- **`summarize`**: groups rows and computes aggregates such as `count()` or `dcount()`.
- **`has`**: term-based string match, faster than `contains`.

## Lesson 2: SPL search, stats, eval and transaction

SPL also builds a pipeline, but it starts with a search over an index rather than a table name. The first part of the search filters events, and everything after a `|` transforms them.

### Key ideas
- A Splunk search begins with terms and field filters, such as `index=wineventlog EventCode=4625`. An **index** is a store of events, and **sourcetype** describes the format and parsing rules for an event. Narrowing by `index`, `sourcetype` and a time range first keeps searches quick.
- Fields in Splunk are extracted at search time (and sometimes at index time). Field names are case-sensitive, but field values in a search are matched case-insensitively unless you use a function like `case()` or the `CASE()` directive.
- **`stats`** aggregates, much like `summarize`: `stats count by user, src_ip`. Other common functions are `dc()` (distinct count), `values()`, `min()`, `max()` and `earliest()`/`latest()`.
- **`eval`** computes a new field with an expression, such as `eval hour=strftime(_time,"%H")`. **`where`** filters after a pipe using an expression, while the search terms before the first pipe use a simpler syntax. **`table`** and **`fields`** choose the columns you want, **`sort`** orders them and **`head`** returns the first N results.
- **`timechart`** aggregates over time buckets, and **`bin`** (also written `bucket`) rounds timestamps into them.
- **`transaction`** groups events that belong together, for example everything for one session between a start and an end event. It is flexible but expensive, because it holds events in memory. When you only need counts, durations or first/last times, `stats` with `by` is usually faster.
- The Common Information Model (CIM) maps field names such as `user`, `src` and `dest` across sourcetypes so a search or detection can work across data sources, when the data has been mapped to it.

### In practice
- Failed Windows logons in the last 24 hours, counted by account and source:

```text
index=wineventlog EventCode=4625 earliest=-24h
| stats count AS failures BY Account_Name, Source_Network_Address
| sort - failures
| head 20
```

- The same idea with `eval` to flag accounts with many failures:

```text
index=wineventlog EventCode=4625 earliest=-24h
| stats count AS failures, dc(Source_Network_Address) AS sources BY Account_Name
| eval suspicious=if(failures>50 AND sources>5, "yes", "no")
| where suspicious="yes"
```

- Compare a `transaction` with an equivalent `stats`. Group web events by session ID and report duration:

```text
index=web sourcetype=access_combined earliest=-4h
| stats earliest(_time) AS start, latest(_time) AS end, count BY session_id
| eval duration=end-start
```

- Field names such as `Account_Name` depend on the add-on that parses the data, so confirm them in the field sidebar on your own system.

### Common mistakes
- Searching `index=*` over a long time range instead of naming the index and sourcetype.
- Using `transaction` when `stats` would answer the question at a fraction of the cost.
- Putting a heavy filter after a `stats` command that could have gone before it, so the engine processes far more events than needed.
- Assuming a field exists on every event. A missing field means the event does not show up in a `stats ... by field` for that field, which can hide data.
- Copying a search from the internet without checking that the field names match your data.

### Key terms
- **SPL**: Search Processing Language, used in Splunk.
- **Index and sourcetype**: where events are stored and how they are parsed.
- **`stats`**: aggregates events into a results table.
- **`transaction`**: groups related events into one, at higher cost.

## Lesson 3: Joins, lookups and time bucketing

Single tables rarely answer a real question. An alert on a sign-in becomes useful when you add who the user is, what the address is known for and what else happened in the same hour.

### Key ideas
- **A join** combines two result sets on a shared key. In KQL, `join kind=inner` keeps rows that match on both sides, `leftouter` keeps all left rows, and `leftanti` keeps left rows with no match, which is useful for "this happened and that did not".
- KQL joins work best when the left side is the smaller table (the first one in the query), and the keys are the same type. Filter both sides before the join, and join on as few rows as you can.
- In Sentinel and Defender, the `lookup` operator is a lighter alternative to `join` for enriching a big table with a small one. Watchlists are small reference tables (such as a list of VIP accounts or known scanner addresses) that you read with `_GetWatchlist("name")`.
- In SPL, **`lookup`** enriches events from a lookup table (a CSV or other source defined in Splunk) at search time, and **`join`** runs a subsearch. Subsearches have limits on rows and runtime, so prefer `lookup`, or a single `stats` over both datasets joined by a common field, for large data.
- **Time bucketing** groups events into windows so you can count per hour or per day. KQL uses `bin(TimeGenerated, 1h)` inside `summarize`; SPL uses `timechart span=1h count` or `bin _time span=1h` followed by `stats`.
- Compare against a baseline: count by hour for today and for the same weekday last week, then look at the difference. Without a baseline, "a lot" is only a feeling.

### In practice
- KQL: sign-ins by users on a VIP watchlist, with the number of failures first:

```kusto
let vips = _GetWatchlist('VipAccounts') | project UserPrincipalName = tolower(SearchKey);
SigninLogs
| where TimeGenerated > ago(7d)
| extend UserPrincipalName = tolower(UserPrincipalName)
| join kind=inner vips on UserPrincipalName
| summarize Attempts = count(), Failures = countif(ResultType != "0") by UserPrincipalName, bin(TimeGenerated, 1d)
```

- KQL: accounts that had a successful sign-in with no matching device compliance record, using `leftanti` to keep only the unmatched rows.
- SPL: add a department to each logon event from a lookup table, then count per department:

```text
index=wineventlog EventCode=4624 earliest=-24h
| lookup hr_users.csv user AS Account_Name OUTPUT department
| stats count BY department
```

- SPL: events per hour, drawn as a chart: `index=proxy earliest=-24h | timechart span=1h count`.
- Whenever you join, check the row count on each side first, then after the join, so you notice if the key duplicated rows.

### Common mistakes
- Joining on a key with different cases or types (`Alice@corp` against `alice@corp`), so nothing matches and the result is silently empty.
- Running a join on the full, unfiltered tables.
- Expecting a join to always return one row per key. Duplicate keys multiply rows.
- Forgetting that a subsearch in SPL is cut off at its limits, so results can be incomplete without an obvious error.
- Choosing a bucket size that is too coarse to see the pattern or too fine to be readable.

### Key terms
- **Join**: combining two datasets on a shared key.
- **Lookup / watchlist**: a small reference table used to enrich events.
- **Bucket (bin)**: a fixed time window used for counting.
- **Baseline**: normal behaviour to compare against.

## Lesson 4: Parsing messy fields with regex and extraction

Real logs are often a single string. A firewall message, a web server line or a custom application log may have the useful values buried in text. You extract them into fields so you can filter and group.

### Key ideas
- A **regular expression** (regex) describes a text pattern. Common pieces: `\d` a digit, `\w` a word character, `.` any character, `+` one or more, `*` zero or more, `?` optional, `[^ ]+` any run of non-space characters, and `( )` a capture group that holds the part you want.
- KQL has `extract(regex, captureGroup, text)` for one value, `parse` for fixed patterns such as `parse Message with * "user=" User " src=" Src " " *`, and `parse_json()` for JSON stored in a string column.
- SPL uses **`rex`** to extract with named capture groups: `rex field=_raw "user=(?<user>\S+)"`. It also has `spath` for JSON and XML, and `extract` to apply an extraction.
- Where you can, extract once when data is ingested (a parser, a data collection rule, a Splunk add-on or a field extraction) rather than in every query. Ingest-time or saved parsing is faster for everyone and keeps field names consistent.
- Test a regex against several real lines, including odd ones: empty fields, extra spaces, IPv6 addresses and unusual user names. A pattern tuned on one line often breaks on the next.
- Greedy patterns (`.*`) match as much as they can and can swallow more than you meant. Prefer specific classes such as `[^ ]+`, and avoid patterns with heavy backtracking on long lines.
- Treat the log text as data. A line can contain attacker-controlled text (a user agent, a user name, a URL), so do not paste extracted values into a command or a web page without escaping them.

### In practice
- A firewall line: `Dec 18 03:12:44 fw01 DENY src=203.0.113.50 dst=10.0.0.5 dport=3389 proto=TCP`. In KQL:

```kusto
Syslog
| where TimeGenerated > ago(1d) and SyslogMessage startswith "DENY"
| parse SyslogMessage with "DENY src=" Src " dst=" Dst " dport=" DstPort:int " proto=" Proto
| summarize Denies = count() by Src, DstPort
| sort by Denies desc
```

- The same extraction in SPL:

```text
index=firewall "DENY"
| rex field=_raw "src=(?<src>\S+)\s+dst=(?<dst>\S+)\s+dport=(?<dport>\d+)"
| stats count BY src, dport
| sort - count
```

- Count lines where the pattern did not match, such as `where isempty(Src)` in KQL, so you know how much data your parsing missed.
- Use a documentation address range (such as `203.0.113.0/24`) in training examples. Real addresses in shared notes can identify real systems.

### Common mistakes
- Trusting an extraction without checking how many events it skipped.
- Writing a regex that works on one sample and fails on the format's variants.
- Extracting in every query when one parser would serve all of them.
- Using `.*` everywhere, which is slow and can match the wrong part of the line.
- Treating extracted values as trusted input.

### Key terms
- **Regex**: a pattern language for matching text.
- **Capture group**: the part of a regex match that is kept as a value.
- **`parse` / `extract` / `rex`**: operators that pull values out of text.
- **Ingest-time parsing**: extracting fields as data arrives, so queries do not have to.

## Lesson 5: Query performance and cost

Queries are not free. In Microsoft Sentinel and Azure Monitor you may pay for data ingested and for some kinds of retention and search. In Splunk, long searches consume search capacity that other analysts share. A good query gets the right answer and spends little to get it.

### Key ideas
- **Filter early.** Apply the time range and the most selective conditions first, before `join`, `summarize` or `eval`. The engine reads less data, and there is less to carry through the pipeline.
- **Narrow the scope.** Name the table (KQL) or the index and sourcetype (SPL). Avoid searching across all tables or `index=*` unless you really do not know where the data is.
- **Return only what you need.** Use `project` or `fields` to drop columns before a join or a sort, and use `summarize` or `stats` to shrink big results before you display them.
- **Prefer the cheap operators.** `has` over `contains` in KQL, a plain `stats` over `transaction` in SPL, and a `lookup` or watchlist over a large join.
- **Test small, then scale.** Try a one-hour window and a `take 10` or `head 10` to confirm the logic, then widen the time range. Check how many rows each stage produces.
- **Save heavy work.** A frequently run query that scans a lot can be turned into a scheduled summary, a summary rule, a data model or a saved search that stores the result, so the work is done once and reused.
- **Hot and cold data.** Recent data in the fast tier is cheap to query. Searching older archived or low-cost tiers can be slower, can be limited in features and may be billed per query, so check your platform's pricing and limits before you search them.
- Use the built-in tools: the query statistics in the Azure portal (and the `Usage` table for ingestion volumes) and the Splunk job inspector show how much data a search scanned and how long each step took.

### In practice
- Rewrite a slow KQL query. Before:

```kusto
SecurityEvent
| where Account contains "admin"
| join kind=inner (SecurityEvent | where EventID == 4624) on Account
| where TimeGenerated > ago(30d)
```

After, with the time filter first, a cheaper operator and fewer columns:

```kusto
SecurityEvent
| where TimeGenerated > ago(1d)
| where EventID == 4624 and Account has "admin"
| project TimeGenerated, Account, Computer, IpAddress
```

- In Splunk, open the job inspector for a slow search and note the event count scanned against the count returned. A large gap means the search is not selective enough.
- Write down the question and the cheapest data source that can answer it before you write the query.

### Common mistakes
- Searching 30 or 90 days to answer a question about this morning.
- Joining two big tables when a filtered subset or a lookup is enough.
- Scheduling a heavy query to run every few minutes, which uses capacity and, on some platforms, costs money.
- Leaving a query running with no time limit while testing.
- Optimising before the query is correct. Make it right, then make it fast, and re-check the result after each change.

### Key terms
- **Selectivity**: how much a filter narrows the data.
- **Scan**: reading stored data to evaluate a query.
- **Summary / saved search**: precomputed results that save repeated work.
- **Hot and cold tiers**: fast, recent storage versus cheaper, slower storage.
