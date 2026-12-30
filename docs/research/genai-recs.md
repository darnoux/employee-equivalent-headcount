# GenAI Circle recommendations for raising EEH

GenAI Circle recommendations for raising EEH, research input for web/data/recs.json. 35 items pulled in December 2026 from GenAI Circle playbooks, toolkit skills, recipes, the tools channel, the MCP list and the 17 Dec 2026 session. Tool names and practices only. Member names, client names and local file paths were removed before this copy.

This is the research input. The shipped set lives in `web/data/recs.json`. Read the section at the end for what was dropped from it and why.

## Product and engineering

### Claude Code plus Codex as a pair
- What it does. Claude plans and reviews, Codex builds or checks the same work. Each catches the other's mistakes and covers when one provider is down.
- Empty desks it fills. software_engineer, maintenance_engineer, qa_engineer
- Input it raises. `sources.codex.used`
- Effort. hours
- Why it raises EEH. A second agent source adds measured active hours and more merged PRs survive review, so prs_merged and code_lines_surviving go up.
- Traction. playbook draft plus 2 skills plus repeated chat mentions

### Parallel git checkouts (swarm lab)
- What it does. Clone the repo into 3 to 5 checkouts or worktrees and run one agent per checkout on separate features or experiments.
- Empty desks it fills. software_engineer, qa_engineer
- Input it raises. `agents.peak_parallel`
- Effort. hours
- Why it raises EEH. More agents working at the same time lifts peak_parallel and the number of PRs merged per week.
- Traction. playbook pattern plus workflow plus Expert playbook 'Ship 5-10 Features Simultaneously'

### tmux agent teams
- What it does. Split one terminal into panes, one agent per pane, with saved layouts so a team of agents restarts in seconds.
- Empty desks it fills. software_engineer, operations_manager
- Input it raises. `agents.peak_parallel`
- Effort. minutes
- Why it raises EEH. Running several sessions side by side raises peak_parallel and sessions.
- Traction. playbook section plus workflow plus tools channel

### Plan, build, verify loop with fresh workers
- What it does. A senior model plans, a second model checks the plan, fresh sub-agents build, both readers verify.
- Empty desks it fills. software_engineer, qa_engineer, operations_manager
- Input it raises. `agents.subagent_runs`
- Effort. hours
- Why it raises EEH. Each step is a separate sub-agent run. Verified work has a higher survival share.
- Traction. toolkit skill plus talk content

### Superpowers skill pack
- What it does. Open source skills for planning, test driven development, debugging and git worktrees inside Claude Code or Codex.
- Empty desks it fills. qa_engineer, software_engineer, maintenance_engineer
- Input it raises. `artifacts.tests_written`
- Effort. minutes
- Why it raises EEH. Test first workflows write test cases by default and debugging skills close more bugs.
- Traction. MCP master list, curated tools, toolkit README

### Context7 MCP
- What it does. Pulls current library docs into the agent's context so it stops guessing APIs. Pin the version.
- Empty desks it fills. software_engineer, maintenance_engineer
- Input it raises. `artifacts.code_lines_surviving`
- Effort. minutes
- Why it raises EEH. Fewer wrong API calls means more of the written code is kept.
- Traction. MCP master list, tools channel, tools gaining traction

### Model routing ladder with open models
- What it does. A senior model plans and judges, a mid model does the work, cheap open models through one OpenRouter key take mechanical jobs.
- Empty desks it fills. software_engineer, data_engineer, ops_engineer
- Input it raises. `agents.subagent_runs`
- Effort. hours
- Why it raises EEH. Cheap mechanical runs let you run many more sub-agents on the same budget.
- Traction. playbook pattern plus 3 skills plus talk

### Safety hooks and /security-audit
- What it does. Hooks that block destructive git commands and edits to secret files, back up files and notify when a long task ends.
- Empty desks it fills. ops_engineer, software_engineer
- Input it raises. `agents.active_hours`
- Effort. minutes
- Why it raises EEH. Guardrails make it safe to leave agents running longer without watching them.
- Traction. toolkit hooks plus MCP list security section plus security playbook

### CLAUDE.md, memory and your own skills
- What it does. One instructions file, a memory folder and written skills so every session starts with your context. /create-skill writes new skills from plain English.
- Empty desks it fills. operations_manager, content_writer, software_engineer
- Input it raises. `departments.*.skills_count`
- Effort. hours
- Why it raises EEH. Each skill covers a role and repeat work survives more often, which lifts skills_count and survival.
- Traction. 2 full playbooks plus /init-brain plus /create-skill, community default setup

### Shared Supabase database for every routine
- What it does. One central repo plus a Supabase database that outreach, SEO and ads routines all read from and write back to.
- Empty desks it fills. data_engineer, analyst
- Input it raises. `artifacts.data_queries`
- Effort. hours to days
- Why it raises EEH. Every routine writes queries and tables, so data work shows up as artifacts.
- Traction. skill plus several recipes that store results in Supabase

## Marketing

### Content Production Engine
- What it does. Topic and angle sub-agents feed 5 to 10 writer sub-agents in parallel, with a human gate on angles.
- Empty desks it fills. content_writer, newsletter_editor
- Input it raises. `artifacts.articles`
- Effort. 2 to 3 hours setup, then 30 to 60 minutes per weekly batch (from the playbook)
- Why it raises EEH. 5 to 10 articles a week from parallel writers lifts articles and subagent_runs.
- Traction. Expert playbook plus /content-pipeline skill plus member case study

### Voice profile and humanize pass
- What it does. Extract your voice from 5 to 10 samples, ban giveaway words, set a reading level, then run drafts through /humanize.
- Empty desks it fills. content_writer, social_media_manager, newsletter_editor
- Input it raises. `artifacts.posts`
- Effort. hours
- Why it raises EEH. Drafts that sound like you get published instead of rewritten, so more output is kept.
- Traction. full playbook plus 3 skills (extract-voice, humanize, method-act)

### Programmatic SEO with DataForSEO
- What it does. Keyword research through the DataForSEO API, then one templated page per keyword with real data.
- Empty desks it fills. seo_specialist
- Input it raises. `artifacts.programmatic_pages`
- Effort. days
- Why it raises EEH. Templates count as page equivalents, so new templates add EEH (capped per template).
- Traction. 2 playbooks plus a recipe plus member results

### SEO and GEO audit plus citable pages
- What it does. Audit a site for Google and AI citation readiness, then publish citable pages before search volume exists.
- Empty desks it fills. seo_specialist, web_designer
- Input it raises. `artifacts.pages_published`
- Effort. hours
- Why it raises EEH. Turns audit findings into shipped pages.
- Traction. 6 SEO and GEO playbooks plus /seo-audit plus a skill, hot topic all year

### LinkedIn engine plus a posting API
- What it does. Draft a week of posts in one session, then schedule through an API such as getLate.dev.
- Empty desks it fills. social_media_manager
- Input it raises. `artifacts.posts`
- Effort. hours
- Why it raises EEH. A weekly batch raises posts per month.
- Traction. skill plus 90-day playbook plus tools channel

### Design assets in code plus image models
- What it does. Build visuals in HTML and CSS from a brand kit, add Nano Banana or Gemini images and Quiver SVGs.
- Empty desks it fills. designer, presentation_designer
- Input it raises. `artifacts.designs`
- Effort. hours
- Why it raises EEH. Each brief produces several on-brand visuals in minutes.
- Traction. playbooks (Replace Canva, Nano Banana) plus /design-asset plus tools channel

### AI video plus audio cleanup
- What it does. Generate short clips with Seedance or an AI host and clean audio with Auphonic.
- Empty desks it fills. video_editor
- Input it raises. `artifacts.videos`
- Effort. hours
- Why it raises EEH. Adds short videos a person would otherwise edit by hand.
- Traction. 1 playbook plus 2 chat mentions

### Website prototyping with Google Stitch or v0
- What it does. Generate page designs with Stitch, v0 or Variant and export them into Claude Code.
- Empty desks it fills. web_designer
- Input it raises. `artifacts.pages_published`
- Effort. hours
- Why it raises EEH. Hand-built pages ship faster from a generated starting design.
- Traction. playbook plus rising theme Mar 2026 plus tools channel

## Sales

### Lead enrichment in Claude Code
- What it does. Enrich a company or lead list with Apify, Firecrawl or an enrichment MCP server instead of a paid enrichment tool.
- Empty desks it fills. lead_researcher
- Input it raises. `artifacts.prospects_researched`
- Effort. hours
- Why it raises EEH. Researched accounts per month go up at very low cost per lead.
- Traction. 2 playbooks plus /lead-enrich plus 2 recipes

### Client research stack
- What it does. 5, 15 or 30 minute research briefs on a company from Apify, Firecrawl, Browser MCP and Anysite.
- Empty desks it fills. lead_researcher, research_analyst, account_executive
- Input it raises. `artifacts.research_reports`
- Effort. hours
- Why it raises EEH. Each brief is a research report. Prospect briefs count as accounts researched.
- Traction. Expert playbook plus /research plus /competitor-intel

### Cold outreach setup that protects your domains
- What it does. Separate sending domains, warmup, a sequencer such as Lemlist, Smartlead or Instantly plus one researched first line per account.
- Empty desks it fills. sdr
- Input it raises. `artifacts.emails_sent`
- Effort. days
- Why it raises EEH. Personalised emails staged by agents lift emails_sent.
- Traction. playbook plus /cold-outreach plus long member thread

### Signal watches
- What it does. Weekly watches on hiring posts, competitor news, Meta ads and Google Ads bidders, with one 'why now' line per account.
- Empty desks it fills. lead_researcher, sdr, analyst
- Input it raises. `artifacts.prospects_researched`
- Effort. hours
- Why it raises EEH. Accounts surface with a reason, which feeds research and outreach volume.
- Traction. 4 recipes plus a skill plus GTM stack playbook draft

### Meeting notes to CRM and follow-up
- What it does. Granola MCP or a transcript feeds /meeting-processor, which writes notes, actions and a follow-up email.
- Empty desks it fills. sales_ops, account_executive
- Input it raises. `artifacts.crm_updates`
- Effort. minutes
- Why it raises EEH. Every call produces CRM writes and a follow-up draft without manual entry.
- Traction. playbook plus skill plus workflow plus MCP list ('works super well')

### Branded decks from Claude
- What it does. Build decks with PptxGenJS, the Gamma API or the Canva MCP from your brand kit.
- Empty desks it fills. presentation_designer, account_executive
- Input it raises. `artifacts.decks`
- Effort. hours
- Why it raises EEH. Decks and proposals come out in your format in minutes.
- Traction. playbook plus SaaS purge row plus MCP list plus 3 member workflows

### Project proposals with an AI editor
- What it does. Write a project proposal from call notes in Cursor or Claude Code.
- Empty desks it fills. account_executive
- Input it raises. `artifacts.proposals`
- Effort. hours
- Why it raises EEH. Adds proposals sent per month.
- Traction. 1 playbook only

## Ops and finance

### Headless claude -p on a schedule (launchd or cron)
- What it does. Run a skill unattended at a set time, such as a 7am morning briefing or call notes turned into docs.
- Empty desks it fills. ops_engineer, research_analyst, operations_manager
- Input it raises. `artifacts.automations`
- Effort. minutes to hours
- Why it raises EEH. Agents keep working while you sleep, which adds active hours and counts as automations.
- Traction. playbook pattern plus 2 workflows plus a skill, top community theme Mar 2026

### n8n plus the n8n MCP
- What it does. Self-hosted n8n with an MCP so Claude builds and edits workflows for you.
- Empty desks it fills. ops_engineer
- Input it raises. `artifacts.automations`
- Effort. hours
- Why it raises EEH. Each workflow built counts as an automation.
- Traction. community favourite in MCP list, SaaS purge row, research stack

### Invoice and document handling with MCP
- What it does. Claude Code reads, files and drafts invoices and documents, with MarkItDown to turn PDFs and Office files into text.
- Empty desks it fills. bookkeeper, operations_manager
- Input it raises. `artifacts.invoices`
- Effort. hours
- Why it raises EEH. Invoices and documents get drafted by an agent and counted.
- Traction. 1 playbook plus tools channel

### Weekly tracker reports
- What it does. Scheduled routines that store results in Supabase and send a weekly report, such as rank or ad trackers.
- Empty desks it fills. analyst
- Input it raises. `artifacts.dashboards`
- Effort. hours
- Why it raises EEH. Each recurring report counts as a dashboard.
- Traction. recipes only, dashboards were requested with no playbook yet (Mar 2026)

### Deep research and web to markdown tools
- What it does. Deep Research style runs plus Firecrawl, Jina Reader, Defuddle or markdown.new to read the web cheaply.
- Empty desks it fills. research_analyst, lead_researcher
- Input it raises. `artifacts.research_reports`
- Effort. minutes
- Why it raises EEH. Research reports per month go up and token cost per page drops.
- Traction. many tools channel mentions plus MCP list

### Voice notes to second brain
- What it does. Dictate with Wispr Flow, SuperWhisper or local Whisper. Notes get transcribed, summarised and filed with action items.
- Empty desks it fills. operations_manager
- Input it raises. `agents.sessions`
- Effort. hours
- Why it raises EEH. Talking is faster than typing, so you brief more agents per day.
- Traction. skill plus tools channel plus member system

### Task board for your agents
- What it does. Linear MCP with a skill, Vibe Kanban or TaskMaster to hand tasks to agents and track them like a project manager.
- Empty desks it fills. operations_manager
- Input it raises. `agents.peak_parallel`
- Effort. hours
- Why it raises EEH. A queue of ready tasks keeps more agents busy at once.
- Traction. playbook (Vibe Kanban) plus tools channel plus curated tools

### Slack bot backed by your skills
- What it does. Teammates ask an /ask-brain command in Slack and get answers from your skills and docs.
- Empty desks it fills. support_agent, people_ops
- Input it raises. `agents.sessions`
- Effort. 2 to 4 hours (from the skill)
- Why it raises EEH. Internal questions get answered by an agent, adding sessions outside your own terminal.
- Traction. playbook draft plus skill

### Voice agents for calls
- What it does. ElevenLabs with Twilio or Retell for inbound and follow-up calls.
- Empty desks it fills. support_agent, sdr
- Input it raises. `artifacts.tickets_resolved`
- Effort. days
- Why it raises EEH. Calls handled by an agent count as resolved tickets.
- Traction. new theme Mar 2026, no playbook yet

### Reach your agents from your phone
- What it does. Tailscale with Termius, a Telegram bot or Remote Control to check and steer agents away from your desk.
- Empty desks it fills. operations_manager, ops_engineer
- Input it raises. `agents.active_hours`
- Effort. hours
- Why it raises EEH. Agents get unblocked from anywhere, so idle gaps shrink.
- Traction. recurring request plus 17 Dec 2026 session clinic

## Coverage by role

| Role | Recommendations |
|---|---|
| software_engineer | codex-second-reader, parallel-checkouts, tmux-agent-teams, full-loop, superpowers, context7, model-routing, safety-hooks, claude-md-memory-skills |
| maintenance_engineer | codex-second-reader, superpowers, context7 |
| qa_engineer | codex-second-reader, parallel-checkouts, full-loop, superpowers |
| operations_manager | tmux-agent-teams, headless-routines, full-loop, claude-md-memory-skills, invoice-docs, voice-to-brain, agent-task-board, remote-access |
| ops_engineer | headless-routines, model-routing, safety-hooks, n8n-mcp, remote-access |
| research_analyst | headless-routines, client-research-stack, deep-research |
| data_engineer | model-routing, supabase-company-os |
| content_writer | claude-md-memory-skills, content-engine, voice-profile |
| analyst | supabase-company-os, signal-watch, weekly-reports |
| newsletter_editor | content-engine, voice-profile |
| social_media_manager | voice-profile, linkedin-engine |
| seo_specialist | pseo-dataforseo, seo-geo-audit |
| web_designer | seo-geo-audit, site-prototyping |
| designer | html-design-assets |
| presentation_designer | html-design-assets, branded-decks |
| video_editor | ai-video |
| lead_researcher | replace-clay, client-research-stack, signal-watch, deep-research |
| account_executive | client-research-stack, meeting-to-crm, branded-decks, proposal-writer |
| sdr | cold-outreach-setup, signal-watch, voice-agents |
| sales_ops | meeting-to-crm |
| bookkeeper | invoice-docs |
| support_agent | slack-brain-bot, voice-agents |
| people_ops | slack-brain-bot |
| recruiter | none |
| candidate_screener | none |

## Gaps

- People roles (recruiter, candidate_screener) have no GenAI Circle content. people_ops only gets the Slack bot as a stretch.
- support_agent and newsletter_editor have thin coverage.
- Effort values are estimates unless the line quotes a playbook.
## What shipped in web/data/recs.json

29 of the 35 items ship. Each shipped item moves a scanned input that enters the number (an artifact counter or agent active hours) and lists a desk only when it moves that desk's counter or adds agent hours. Links point at the public tool or its docs.

Left out, and why:

- Lead enrichment in Claude Code (Apify, Firecrawl). The scanner counts prospects only through named prospecting tools, so this work would not show.
- Voice agents for calls (ElevenLabs, Retell). Tickets count only through a helpdesk MCP, so calls handled there would not show.
- n8n plus the n8n MCP. Workflows built inside n8n leave no file or schedule the scanner counts.
- Context7 MCP. It saves rework and adds no counted output.
- CLAUDE.md, memory and your own skills. The skills count is shown on the page but does not enter the number.
- Voice profile and humanize pass. It improves quality. The number counts quantity.

Changed on the way in. Signal watches move research briefs (a research sub-agent writes one brief a week). Branded decks point at HTML slides or the Google Slides MCP, since PowerPoint files are not counted yet. Invoices point at a billing tool's MCP. Several items were narrowed to the desks whose counter they move.

## Review round, 20 Dec 2026 (recs.json 2.0.0)

Two reviewers flagged that a list ranked by the lowest scanned input reads as a guide to gaming the number. The list changed in four ways.

1. A rec shows under a desk only when it moves that desk's counted output. Agent active hours, sessions and subagent runs are no longer targets anywhere.
2. Scan coverage comes first: merge every machine, then add Codex logs when the scan has none. Recs follow, ranked by the relevance of the empty desks they fill.
3. Every external capability claim carries a primary `source` URL and a `retrieved` date (20 Dec 2026).
4. Recs that only added hours or could not be backed by a primary source were cut.

Cut because they only moved agent hours, sessions or subagent runs: codex-second-reader (now the Codex coverage fix), parallel-checkouts, tmux-agent-teams, full-loop, model-routing, safety-hooks, voice-to-brain, agent-task-board, slack-brain-bot, remote-access.

Cut or reworded because a primary source did not back the claim:
- ai-video. Higgsfield's MCP (higgsfield.ai/mcp) runs Seedance, but no Higgsfield page lists its tool names, so we cannot say the scanner counts each clip.
- html-design-assets. The line about images made through Nano Banana or Gemini was cut, the scanner does not match those tools.
- cold-outreach-setup became prospect-research-mcp. Gmail's sender guidelines (support.google.com/a/answer/81126) say nothing about separate domains for cold email. Smartlead publishes contact search tools (api.smartlead.ai/mcp/tools) the scanner matches. Instantly and Lemlist publish no exact lookup tool names. Sends from a sequencer's own schedule stay uncounted.
- invoice-docs. Stripe's MCP has no invoice tool of its own (docs.stripe.com/mcp, invoices go through a generic API write tool the scanner does not match). Qonto's `create_client_invoice` (docs.qonto.com/mcp/tools/invoices) is matched. Xero was dropped.
- meeting-to-crm. HubSpot's MCP writes through `manage_crm_objects`, which the scanner does not match. Attio's `create-record` and `update-record` (docs.attio.com/mcp/overview) are matched.
- branded-decks. No official Google Slides MCP, so that line was cut.
- linkedin-engine. Late is now Zernio (docs.zernio.com/platforms/linkedin).
- site-prototyping. Google says Stitch generates front end code. It does not say HTML and CSS, so the copy no longer does.
