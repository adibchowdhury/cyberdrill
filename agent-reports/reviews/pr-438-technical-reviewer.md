[technical-reviewer] verdict: PASS
commit: b89091e2988b852f604e0d4a15a44242698f54ed

File: content/lessons/linux-administration/61-monitoring-and-alerting.md
Fit/structure: file name, 5 lessons, exact titles/order, and sections all match the curriculum JSON. No visuals used. Scope is right (Prometheus, node_exporter, Grafana, Nagios mention, thresholds, alert fatigue, on-call). The 85 percent disk alert matches the project ticket.

Facts checked and correct: node_exporter 9100 /metrics, Prometheus 9090, Grafana 3000, Debian/Ubuntu package and unit `prometheus-node-exporter`, `/etc/prometheus/prometheus.yml`, `promtool check config|rules`, reload via systemd, alert rule syntax (expr/for/labels/annotations), PromQL queries (rate on counters, MemAvailable, filesystem avail), `predict_linear`, Nagios states OK/WARNING/CRITICAL/UNKNOWN, Alertmanager role, and 192.0.2.x documentation addresses. Confidence high (Prometheus, node_exporter, Grafana and Debian docs).

Non-blocking: the "Graph tab" in current Prometheus UIs is labelled "Query". The summary metric type is not mentioned next to counter/gauge/histogram. Neither is an error.
