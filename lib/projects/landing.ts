/** Words for the public /projects page. The stories follow the sample tickets in lib/path/showcase.ts, command by command. */

export const landing = {
  title: ["Practice the job", "before you get it."],
  description:
    "Interviewers ask what you have done, not what you have read. Every HackLynx project is a realistic IT ticket that you solve yourself in a simulated workplace, so you have something real to say.",
  primary: "Get Started",
  secondary: "See how it helps",
} as const;

export type Story = {
  /** Id of the sample ticket in lib/path/showcase.ts. */
  sample: string;
  tab: string;
  resume: string;
  question: string;
  /** The answer, and the moment in the project each part comes from. */
  answer: { part: string; from: string; code?: boolean; say: string }[];
};

export const stories: Story[] = [
  {
    sample: "linux",
    tab: "A website goes down",
    resume: "Restored a failed Nginx web server in a simulated Linux environment: traced the fault in the system logs, corrected the configuration and verified service on two servers.",
    question: "Tell me about a time you fixed something that was down.",
    answer: [
      { part: "Situation", from: "INC-2207 · Shop site is down", say: "In a lab project, customers were getting errors from one of two web servers." },
      { part: "Task", from: "Restore the site and find the cause.", say: "I had to get the site back and work out why it had failed, not just restart it." },
      { part: "Action", from: "journalctl -u nginx -n 2", code: true, say: "The log pointed to a stray bracket in the site's configuration. I fixed it, tested the file, then restarted the service." },
      { part: "Result", from: "HTTP/1.1 200 OK", code: true, say: "Both servers answered again, and I checked each one before closing the ticket." },
    ],
  },
  {
    sample: "windows",
    tab: "A branch needs file shares",
    resume: "Built a Windows file server in a simulated environment, with department shares, group-based permissions and access tests.",
    question: "How would you give two teams their own shared files?",
    answer: [
      { part: "Situation", from: "REQ-1078 · Branch file services", say: "In a lab project, a new branch needed separate storage for Finance and Operations." },
      { part: "Task", from: "Use the existing domain groups.", say: "Each team had to reach its own files, and guests had to be kept out." },
      { part: "Action", from: "New-SmbShare -Name Finance", code: true, say: "I installed the file server role, made one share per team and gave access to groups instead of single users." },
      { part: "Result", from: "Access is denied.", code: true, say: "I tested it with a guest account, and it was refused, which is what the ticket asked for." },
    ],
  },
];

