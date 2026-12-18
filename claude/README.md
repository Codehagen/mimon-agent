# Mimon for Claude

Mimon runs coordinated Creator launches for software on X. This plugin connects your agent to Mimon's hosted MCP server, so it can:

- show a Brand its launches, the Creators who posted and what the posts brought
- start a launch for a Brand, and set its launch post once it is on X
- show a Creator their offers, posts and earnings
- hand in a Creator's post link, and say they're interested in a new launch

It never writes a Creator's post: every post is the Creator's own words. It never moves money, accepts an offer or posts to X.

## What it can do in your name

Most tools only read. These change something in Mimon, for the signed-in person only, and your agent asks before each one:

| Who | Tool | What it does |
| --- | --- | --- |
| Brand | `create_launch` | Creates a new launch, unpaid. Nothing is charged: you pay for it yourself in your Mimon workspace. |
| Brand | `set_launch_post` | Saves which post on X is your launch post. Mimon then emails the Creators who said yes that the launch is live. |
| Creator | `hand_in_post` | Hands in the link to the post you wrote on X, so Mimon can check it. |
| Creator | `say_interested` | Tells Mimon you're interested in a new launch, or takes it back. |
| Mimon staff | `create_launch_for_brand` | Creates a launch for a Brand and returns its payment link. |
| Mimon staff | `add_creator_to_launch` | Offers a Creator a place on a launch at a price, and returns the offer link staff send them. |
| Mimon staff | `record_past_launch` | Records a launch that already happened, with its posts and what the Creators were paid outside Mimon. Nothing is charged, paid or emailed. |
| Mimon staff | `update_launch` | Changes a launch's title, day, budget, brief and similar details. Overwrites the old values. |
| Mimon staff | `delete_launch` | Deletes a launch for good, only if no money has moved on it. |

Staff tools are only offered to Mimon staff accounts; Brands and Creators never see them. No tool pays anyone, changes who has access, or posts to X.

Requires a Mimon account ([getmimon.com](https://getmimon.com)).

## Install

In Claude Code: `/plugin install mimon --marketplace Codehagen/mimon-agent`. The first time a tool runs, your browser opens Mimon's sign-in (OAuth 2.1 with PKCE). Allow or Deny on the consent page; the agent then acts as you, with what your account may do.

There is no local code: every tool call goes over HTTPS to `https://getmimon.com/api/mcp`. No telemetry beyond the requests the tools make.

## Links

- Documentation: https://getmimon.com/agents
- Privacy: https://getmimon.com/privacy
- Terms: https://getmimon.com/terms
- Support: hello@getmimon.com

This folder is the Claude plugin. The rest of the repository packages the same server for other agents.
