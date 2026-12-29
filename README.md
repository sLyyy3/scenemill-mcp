<p>
<a href="https://scenemillofficial.com/"><picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png">
<img src="docs/logo-light.png" width="300" alt="SceneMill">
</picture></a>
</p>

# Edit video by asking for it

SceneMill is a free video editor for Windows and Linux. This repository connects it to Claude or any other AI program that speaks MCP. You say what you want, the AI works in the project you have open, and you watch the clips move on your own timeline. Ctrl+Z takes back every change to the timeline.

![The timeline of an interview, 47 seconds in one piece. Below it the same interview after the recipe: 32 seconds, ten clips, with captions.](docs/clean-interview.png)

*Above, a 47-second test interview: a computer voice over car footage. Below, the same recording after `/scenemill:clean-interview`: the filler words, a false start and five long pauses are gone, and it has captions. The gap at 0:23 is a pause before an answer, left in on purpose.*

## Set it up

You need [SceneMill](https://scenemillofficial.com/#download) 1.5.6 or newer, [Claude Code](https://code.claude.com/docs/en/setup) and [Node.js](https://nodejs.org/) 18 or newer.

1. In SceneMill, open **File > Settings > AI** and switch on **Let an AI program work in the open project**.
2. In a terminal:

```
claude plugin marketplace add sLyyy3/scenemill-mcp
claude plugin install scenemill@scenemill
```

Then open a project in SceneMill, start `claude` and ask: *What is on my timeline?*

For captions and anything else that needs to know what is said, SceneMill needs a speech model. Download it once under **Timeline > Auto Captions**.

<details>
<summary>Claude Desktop and other AI programs</summary>

<br>

SceneMill comes with its own connector, so you need neither Node.js nor this repository. The same settings page has the entry for your program ready to copy.

The recipes work there too: paste the text of one from [`skills`](skills) into the chat and write what you want in place of `$ARGUMENTS`.

</details>

<details>
<summary>Already connected with <code>claude mcp add</code>?</summary>

<br>

The plugin brings the connection along. Remove the old entry, or Claude Code sees every tool twice:

```
claude mcp remove --scope user scenemill
```

</details>

<details>
<summary>Remove it again</summary>

<br>

```
claude plugin uninstall scenemill@scenemill
claude plugin marketplace remove scenemill
```

Then switch the AI connection off in SceneMill's settings.

</details>

## Three recipes

You can ask for anything in your own words. For common jobs there are recipes, which tell the AI what to do in which order and what to check.

### A long recording into Shorts

```
/scenemill:stream-to-shorts three of them, the funny moments
```

Finds the moments, cuts each one so that it makes sense without the rest, turns it to 9:16 with the camera on the person or the action, and adds captions. [Read the recipe](skills/stream-to-shorts/SKILL.md)

### An interview, tidied up

```
/scenemill:clean-interview
```

Takes out filler words, false starts and long pauses, and noise if there is any. At the end it lists every sentence it cut, word for word. [Read the recipe](skills/clean-interview/SKILL.md)

### A montage on the beat

```
/scenemill:cut-to-the-beat 20 seconds, energetic
```

Picks the best parts of your clips, puts them in an order that builds up, and lets every cut fall on the beat. With your own music or one of the 24 tracks that come with SceneMill. [Read the recipe](skills/cut-to-the-beat/SKILL.md)

![Twelve car clips on the timeline; every cut falls on a yellow mark in the music below](docs/cut-to-the-beat.png)

*Made from six car clips: twelve parts, 20 seconds, 140 beats per minute. The yellow marks in the music are the first beat of each bar.*

If you have a recipe that works well for you, [add it](CONTRIBUTING.md).

## What it can and cannot do

The AI gets 122 tools: cut, trim, titles, captions in 14 languages, transitions, effects, keyframes, masks, music, speed, sound, export and more. The full list is in [`server/tools.json`](server/tools.json).

It sees still pictures and reads the transcript and measurements of the sound. It does not hear your music and does not see movement, so look at the result before you publish it.

## What leaves your computer

SceneMill cuts, transcribes and exports on your computer, and the connector opens no network port. Your video and sound files are not uploaded.

What the AI reads goes to the company that runs it: your request, names, times and texts in the project, the transcript, measurements, the pictures it looks at, and sometimes folder paths. With a model that runs on your own computer, nothing leaves it.

An AI can be misled by text it reads, including text in a video or a file name. Keep an eye on what it does with footage from strangers.

## Is this open source?

The connector and the recipes are, under the [MIT licence](LICENSE). SceneMill itself is free to use, without watermark or account, but its source is not public.

The licence does not cover the SceneMill name, logo and icon, or the pictures in `docs`. The car footage in them is from Pexels.

Trouble with the connection: [open an issue](../../issues). Anything about the editor: [Help and contact](https://scenemillofficial.com/support.html) or **Help > Report a Problem** in the program. For security problems see [SECURITY.md](SECURITY.md).
