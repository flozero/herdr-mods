---
name: sdlc-linear-issue-update
description: "Write to Linear: a new issue, a marked comment ([grill], [risk], [spec], [followup], [recap], and on-call's [timeline], [finding], [observe], [daily], [handover]), the status, the assignee, the risk-0..risk-4 and work-type labels, any other label, sub-issues. The one writer to Linear in the sdlc flow."
argument-hint: "<ID> <what to change>"
---

# Update the Linear issue

Conventions: `../sdlc-conventions/SKILL.md`.

Linear goes through the `linear-me` MCP tools (`mcp__linear-me__<tool>`).

**Open** an issue for the user in Linear's desktop app with its absolute link (the `url` of `get_issue`, `https://linear.app/` replaced by `linear://`): `open "linear://<workspace>/issue/<ID>"`. Open it once it is created, and when a workflow starts on it; not after each change.

- **Comment**: `save_comment` (`issueId`, `body`). The first line is the marker: `[grill]`, `[risk]`, `[spec]`, `[followup]`, `[recap]`, `[timeline]`, `[finding]`, `[observe]`, `[daily <YYYY-MM-DD>]`, `[handover]`. One comment per marker: when it exists (`list_comments`), update it (`id`).
- **Status**: `list_issue_statuses` for the issue's team, then `save_issue` (`id`, `state`: the status id). No status of that name in the team: stop and say so.
- **Assignee**: `save_issue` with `assignee: "me"`, or the person named (`list_users` when the name is ambiguous).
- **Risk**: the single-select group `risk` with `risk-0` to `risk-4`. When the team lacks it (`list_issue_labels`, `team`, `includeGroups: true`), create it with `save_issue_label` (`isGroup: true`, `teamId`), then its labels (`parent: "risk"`; `#4ea7fc`, `#4cb782`, `#f2c94c`, `#f2994a`, `#eb5757`).
- **Work type**: one label of the team's `type` group, only when the issue has none.
- **Label**: any other label: `list_issue_labels` for the issue's team (`includeGroups: true`, follow `cursor`), then `save_issue` (`id`, `addLabels: [name]`). No label of that name in the team: create it with `save_issue_label` (`teamId`, `name`, `parent` for a group's label), then add it. A group takes one label per issue.

  Team **platform**:
  - `platform-technology` (group): AWS, Kubernetes, Terraform / OpenTofu, Docker / ECR, Postgress, Cassandra, ElasticSeach, Alembic, Alexandria, Warcstore, Saturn, Istio, Sequin, Sekoia, Tailscale, Network, Certificates, SSO, Authentication, session-management, Secrets, IAM Role, S3 bucket, EC2, Virtual Machine, Gitlab, CI, Grafana / Loki, Fluentbit, Email, Nodes, MCP, N8N, Fireworks, AI Agentic, Documentation, Cost management, CloudZero, Platform Security
  - `platform-support` (group): Request, Investigation, Enhancement, Optimization, Observability
  - `alert-investigation`: an issue that comes from an alert (on-call)
- **Issue**: `list_issues` (`query`, `team`) for one that already covers it: there is one, stop and show it to user. Else `save_issue` (`team`, `title`, `description`, `state`), assigned to the user, then open it.
- **Sub-issue**: `save_issue` (`team`, `title`, `description`, `parentId`).

Labels change with `addLabels` and `removeLabels`, never `labels` (it replaces them all).

Done when Linear shows the change (`get_issue`, `list_comments`).
