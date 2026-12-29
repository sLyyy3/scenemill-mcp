# Adding a recipe

A recipe is one text file: `skills/<name>/SKILL.md`. It tells the AI in which order to use SceneMill's tools and what to look out for. No code.

1. Copy the folder of the recipe that comes closest and rename it.
2. In the header at the top, `name` is the folder's name and `description` says when the AI should reach for it. The AI chooses by that line, so use the words people would use.
3. Name tools and parameters exactly as they are in [`server/tools.json`](server/tools.json).
4. Try it on real footage: `claude --plugin-dir <this folder>`, then `/scenemill:<name>`. Where the AI goes wrong, make the text clearer.
5. Open a pull request. Put in what you tried it on, and a picture of the timeline before and after.

What we look for:

- The recipe asks before it does something the user cannot see coming, and never exports unasked.
- It ends with a check (`check_edit`, a look at some frames).
- It does one job and stays short.

Something wrong with the connection itself? Open an issue with the version of SceneMill (Help > About) and the text the AI got back. Leave out file names you do not want to be public.

`node --test` runs the tests. They need neither SceneMill nor an internet connection.
