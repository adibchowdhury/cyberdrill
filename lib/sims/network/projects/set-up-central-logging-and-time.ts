import { mgmtConfig as cfg } from "../mgmt";
import type { NetworkProject } from "./types";

export const setUpCentralLoggingAndTime: NetworkProject = {
  path: "network-engineering",
  module: "time-and-network-management-protocols",
  slug: "set-up-central-logging-and-time",
  lab: "mgmt",
  ticket: {
    id: "NET-12001",
    title: "Set Up Central Logging and Time",
    priority: "High",
    from: "Dana Whitfield, Operations Manager",
    request:
      "After last week's outage we could not line up what the router logged with what our other systems saw: its timestamps are minutes off, and its logs live only in its own memory, so a reboot wipes them. Please fix RTR1. It must take its time from our two internal NTP servers (10.0.0.10 and 10.0.0.11) and keep its clock in UTC, and it must send its log messages to our syslog server SYSLOG1 (10.0.0.20) with proper dates and times, always from its Loopback0 address. Then prove a message from RTR1 shows up on SYSLOG1 with the right time.",
    requirements: [
      "Open RTR1, enter privileged mode and configure terminal. Point RTR1 at both internal NTP servers and set its time zone to UTC with an offset of 0.",
      "Check the clock with show ntp status, show ntp associations and show clock. A new association needs a few minutes: in this simulation each command you enter moves time on by one minute.",
      "Give RTR1's log messages a date and a time with milliseconds, send them to the syslog server at informational level (not debugging), and use Loopback0 as the source.",
      "Check the logging settings with show logging, then create a message (leave configuration mode, or use send log) and read it on SYSLOG1 with tail /var/log/network.log. Compare its timestamp with the time SYSLOG1 received it.",
    ],
  },
  tasks: [
    { id: "ntp-servers", title: "Configure both internal NTP servers, 10.0.0.10 and 10.0.0.11, on RTR1", lesson: 1, check: cfg.ntpServers },
    { id: "utc", title: "Set RTR1's time zone to UTC with clock timezone UTC 0", lesson: 1, check: cfg.utc },
    { id: "synchronized", title: "Wait for the association to finish and see Clock is synchronized in show ntp status", lesson: 1, check: (s) => cfg.ntpServers(s) && cfg.synchronized(s) && cfg.seen(s, "ntp:status-synced") },
    { id: "timestamps", title: "Stamp log messages with the date and the time in milliseconds (service timestamps log datetime msec)", lesson: 2, check: cfg.timestamps },
    { id: "syslog-host", title: "Send RTR1's logs to the syslog server 10.0.0.20 with logging host", lesson: 2, check: cfg.host },
    { id: "severity", title: "Set the trap level to informational (or notifications), not debugging", lesson: 2, check: (s) => cfg.host(s) && cfg.trap(s) },
    { id: "source", title: "Send the logs from a fixed source address with logging source-interface Loopback0", lesson: 5, check: cfg.source },
    { id: "verify-logging", title: "Run show logging and see Logging to 10.0.0.20", lesson: 5, check: (s) => cfg.host(s) && cfg.seen(s, "logging:verified") },
    { id: "arrives", title: "Read a fresh RTR1 message on SYSLOG1 whose timestamp matches the real time and whose source is the Loopback0 address", lesson: 5, check: (s) => cfg.seen(s, "server:good-message") },
  ],
};
