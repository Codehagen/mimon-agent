# getmimon

See your launch day on X in the terminal, then plan it with [Mimon](https://getmimon.com).

```console
$ npx getmimon acme.com
```

Your briefs go out, your launch post goes up, and every Creator's quote is a firework of its own. Then you see the views the budget is planned for.

Needs Node.js 24 or later and a window of at least 60 by 20. It looks best at 140 columns in a truecolor terminal such as Ghostty, kitty, WezTerm or iTerm2.

## Commands

| Command | What it does |
| --- | --- |
| `getmimon [website]` | Watch a simulated launch day |
| `getmimon estimate 5000` | Views a budget is planned for, roughly |
| `getmimon plan acme.com --date 2027-03-02 --budget 5000` | A link to the launch, filled in |

Add `--json` for scripts and agents, `--open` to open the link, `--still` to skip the animation. On a Mac with Reduce Motion on, it is skipped for you.

Without a terminal (a pipe, CI, an agent) nothing is drawn: you get the plan as text.

## What it doesn't do

- It books nothing and charges nothing. A person signs in, writes the brief and pays at getmimon.com.
- It sends nothing anywhere. The numbers are worked out on your machine, and the website you type only leaves it in the link you open.
- It never makes up Creators' posts. They write their own words, so the simulation leaves them blank.

## Develop

```console
$ npm install
$ npm run dev -- acme.com
$ npm test
$ node scripts/film.ts film acme.com   # out/show.mp4, for review
```
