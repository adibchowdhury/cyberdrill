# Fact check: Cloud Administration module 4 (Regions, Availability Zones and Global Infrastructure)

Date: 2026-12-23. Checked by cloud-writer with each page open.

## Pages opened

- Lesson 1 (regions, names, global services, sovereign clouds): Microsoft Learn, What are Azure regions; Microsoft Learn, Azure region pairs and nonpaired regions; AWS CLI reference, `ec2 describe-regions` (default lists Regions enabled for the account, `--all-regions` adds disabled ones).
- Lesson 2 (zones): Microsoft Learn, What are Azure availability zones (separate groups of datacenters, three or more zones, logical-to-physical mapping per subscription, zonal and zone-redundant); AWS, Availability Zones page (naming, AZ IDs, mapping change for new accounts); Azure CLI reference, `az vm create` (`--zone`, the `Ubuntu2204` alias, `--generate-ssh-keys`, `--admin-username`).
- Lesson 3 (pairs and disaster recovery): Microsoft Learn, region pairs; Microsoft Learn, Azure Storage data redundancy (LRS, ZRS, GRS, GZRS, asynchronous copy to the secondary, `Standard_GRS` style SKUs); AWS Well-Architected whitepaper, Disaster recovery options in the cloud (four strategies, S3 cross-Region replication).
- Lesson 4 (choosing a region): Azure CLI reference, `az vm list-skus` (`--location`, `--size` takes a partial name, `--zone`); Microsoft Learn, Azure policy tutorial (Allowed locations, from the earlier module 2 check); Microsoft Learn, What are Azure regions (latency, zones, residency as selection factors).
- Lesson 5 (edge and CDN): AWS CLI reference, `cloudfront create-invalidation` and `list-distributions`; AWS CloudFront Developer Guide, Invalidate files (versioned file names recommended for frequent changes); Azure CLI reference, `az afd endpoint purge` (cdn extension, `--content-paths`).

## Corrections

- Lesson 1: region definition reworded to Microsoft's current wording (one or more datacenters joined by a high-capacity, fault-tolerant, low-latency network).
- Lesson 1: Entra ID and IAM described as nonregional, with the note that Entra ID lets you choose a geographic area for its data.
- Lesson 1: the sovereign-cloud sentence claimed "own sign-in and rules" and that a commercial subscription "cannot create resources in them". The documentation says they serve customers in specific areas and often offer fewer services; the text now says that.
- Lesson 2: zone mapping. It said AWS spreads names like `eu-west-2a` per account without qualification. AWS now says only older accounts have independent mappings and accounts created from November 2025 share one; text updated, with zone IDs.
- Lesson 3: "at least 300 miles apart where practical" is not on the current Microsoft pages. Replaced with "hundreds of miles" (storage redundancy page). "Applies updates to one region of a pair at a time" softened to "aims to stagger". "Several regions" recovery order changed to "a whole geography" as the page says.
- Lesson 3: the strategy table gave time ranges (hours, tens of minutes, minutes, seconds) that the opened AWS text does not state. They are now relative (slowest to fastest). The four strategy names are listed.
- Lesson 3: `Standard_LRS` explanation made precise (all copies in one data centre).
- Lesson 4: `--size` described as "names that start with the text"; the reference says a partial name is accepted. Added the `--zone` option.
- Lesson 5: Front Door purge now shows the actual command and parameters. Invalidation "takes a few minutes" removed (no page states it). Added AWS's recommendation of versioned file names.

## Confirmed

- AWS and Azure zone counts: Azure zone-enabled regions have at least three zones; AWS Regions have at least three; AWS zone ID format `euw2-az1`.
- `az vm create --zone 1` and `--image Ubuntu2204` as used in the lesson examples.
- GRS copies asynchronously to the paired region; ZRS spreads across three or more zones; GZRS combines both; data in the secondary can lag, so a regional failure can lose recent writes.
- UK South pairs with UK West, North Europe with West Europe.
- `aws cloudfront create-invalidation --distribution-id ... --paths "/images/*"`; `aws cloudfront list-distributions --query "DistributionList.Items[].DomainName"` (Items can be absent when there are no distributions).
- AWS regions: `eu-west-2` is the United Kingdom and `eu-west-1` is Ireland.

## Could not confirm in official documentation

- The region short names `uksouth` and `northeurope` and where they sit (UK South is described as UK, North Europe as Ireland): confirmed only through the pairs table, which lists the display names.
- "About 200 km per millisecond" in fibre and the 170 ms London-Sydney estimate: physics approximation, not from a provider page. Sydney distance "17,000 km" is approximate.
- Cache-Control `max-age=86400` and general CDN behaviour (TTL, caching static files, not caching personal pages) are standard HTTP/CDN practice; not checked against one provider page.
- Azure Front Door and CloudFront feature list in lesson 5 (HTTPS termination, routing, web application firewall) was not read on a product page.
- The statement that traffic leaving a region is charged was not checked against a pricing page.
