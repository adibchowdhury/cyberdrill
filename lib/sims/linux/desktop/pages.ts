/** The pages in the lab browser: look-alikes of vendor life cycle pages, drawn from what the vendors publish. Plain data. */
export type BrowserPage = {
  id: string;
  url: string;
  title: string;
  /** A short line under the title. */
  lead: string;
  rows: [string, string][];
  notes: string[];
};

export const PAGES: BrowserPage[] = [
  {
    id: "ubuntu",
    url: "ubuntu.com/about/release-cycle",
    title: "Ubuntu release cycle",
    lead: "Ubuntu Server 24.04 LTS (Noble Numbat), released April 2024",
    rows: [
      ["Family", "Debian"],
      ["Package manager", "apt (dpkg underneath, .deb packages)"],
      ["Release type", "Long-term support (LTS)"],
      ["Standard security maintenance", "Until April 2029"],
      ["Extended support", "Ubuntu Pro subscription, paid, extends support for the release (not in this budget)"],
      ["Licence and cost", "Free to download and use"],
    ],
    notes: ["Always confirm exact dates on the vendor's own life cycle page before you commit a server to a release."],
  },
  {
    id: "rocky",
    url: "rockylinux.org/about/lifecycle",
    title: "Rocky Linux life cycle",
    lead: "Rocky Linux 9, a community rebuild compatible with Red Hat Enterprise Linux 9",
    rows: [
      ["Family", "Red Hat (rebuild of RHEL)"],
      ["Package manager", "dnf (rpm underneath, .rpm packages)"],
      ["Release type", "Stable, long-term, follows the RHEL 9 life cycle"],
      ["Support until", "May 2032"],
      ["Commercial support", "None from the project itself; third-party support exists"],
      ["Licence and cost", "Free"],
    ],
    notes: ["The release also records its own end date in /etc/os-release, on the SUPPORT_END line."],
  },
  {
    id: "fedora",
    url: "fedoraproject.org/server/lifecycle",
    title: "Fedora Server life cycle",
    lead: "Fedora Server, the upstream of Red Hat Enterprise Linux",
    rows: [
      ["Family", "Red Hat (upstream of RHEL)"],
      ["Package manager", "dnf (rpm underneath, .rpm packages)"],
      ["Release type", "Interim: a new release about every six months"],
      ["Support", "About 13 months, then the release stops getting updates"],
      ["Licence and cost", "Free"],
    ],
    notes: ["An interim release is not meant to run a server for five years without a rebuild or upgrade."],
  },
];

export const pageById = (id: string) => PAGES.find((page) => page.id === id);
