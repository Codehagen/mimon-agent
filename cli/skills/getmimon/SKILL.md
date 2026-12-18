---
name: getmimon
description: Plan a coordinated Creator launch on X with Mimon. Use when someone is launching a software product or a big feature and wants real Creators to post about it on launch day, asks what a launch budget buys, or wants a link to plan the launch.
---

# getmimon

Mimon books real Creators on X to quote a launch post in their own words on launch day. Budgets run from $2,000 to $100,000. Needs Node.js 24 or later.

```console
$ npx -y getmimon estimate 5000 --json
$ npx -y getmimon plan acme.com --date 2027-03-02 --budget 5000 --json
```

- `estimate` gives the range of views a budget is planned for. Say it is an estimate. It gives no number of Creators or posts; don't work one out.
- `plan` gives `url`, a page with the launch filled in. Give it to the person: they sign in, write the brief and pay there. Nothing is booked before that, and you can't book or pay for them.
- Ask for the website, the day and the budget if you don't have them. Without `--date` it picks a Tuesday at least two weeks out; without `--budget`, $5,000. Say so if you used either.
- Exit code 2 means something typed can't be used; the message says what to change. `npx -y getmimon --help` lists everything.

If Mimon's MCP server (`https://getmimon.com/api/mcp`) is connected, use it to create the launch and follow it. This command is for before that: no account, no sign-in.

Don't use it to write posts for Creators, to buy likes, reposts or follows, or for products that aren't software.
