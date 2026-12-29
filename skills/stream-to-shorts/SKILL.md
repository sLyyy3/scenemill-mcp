---
name: stream-to-shorts
description: Cuts the best moments of a long recording (stream, gameplay, podcast, talk) into vertical 9:16 Shorts with captions, in the video that is open in SceneMill. Use it when the user wants Shorts, TikToks, Reels or clips out of longer footage.
argument-hint: "[file or how many, how long]"
---

# A long recording into Shorts

What the user added: $ARGUMENTS

Without other wishes: three Shorts of 20 to 45 seconds each.

## 1. See what is there

- `get_project`, then `list_clips`. If the timeline is empty, take the file the user named, or ask for one, then `import_file` with its full path and `add_media`. If it holds more than the raw recording, ask before you cut: the next steps remove everything outside the Shorts.
- `transcribe`, then `get_transcript`. No speech in it is fine: the moments are then chosen by sound and picture alone.
- Look at one `get_frame` with a face or a webcam in it. Remember whether there is a facecam in a corner and whether captions are burned in.
- If several recordings are joined together, `find_in_clip` with `scene_changes` shows where one ends. Keep every Short inside one of them, also when `find_highlights` names a place that crosses the change, and look for the facecam in each.

## 2. Choose the moments

- `find_highlights` with the longest and shortest length wanted as `longest_seconds` and `shortest_seconds` (without a wish 45 and 15) and `total_seconds` about 60 for every Short wanted. These are candidates, measured by loudness and movement. Not every loud place is a good one.
- Read the transcript around each candidate. A Short must be understood by somebody who has not seen the rest: it needs its beginning (what is this about?) and its end (the answer, the laugh, the hit). Move the edges until both are in.
- Look at `look_through` of each one. Leave out menus, waiting rooms and black pictures. With two webcams in the picture SceneMill shows only one of them on top, so prefer a moment with one.
- Begin with the strongest sentence or picture, not with "so, um, okay". End right after the point, not two sentences later, but leave half a second for the reaction.

Tell the user the choice in one line each, with its time in the recording and why. Wait for their yes, unless they told you to decide yourself.

## 3. Cut

- `keep_only` with all the parts in one call, without `total_seconds`. It gives back where each part is now. Work with these times from here on.
- `get_transcript` once more. When a part starts or ends inside a word, `cut_out` the piece of the word and take over the new times.

## 4. Make them vertical

- `reframe` with `aspect` 9:16. With a webcam in a corner `layout` facecam, otherwise follow. When the whole picture matters (a board game, a table of numbers), blur.
- Look at two or three frames of every Short. Check that the person who speaks is at the top. If not, `undo_last_change` and `reframe` with layout blur, which shows the whole picture. It then applies to all the Shorts, because `reframe` turns the whole video. If one Short would lose a good facecam that way, offer to swap the other moment, and name **Timeline > Make a Short**, where the user can set the camera's box by hand.

## 5. Captions

- `add_captions` with `look` pop, unless captions are burned in already. If SceneMill reports burned-in captions, look at the Shorts with `get_frames`: it checks the whole file, also what you cut away. Say what you see and ask the user. Only after a yes, pass `burned_in_captions` as `user_agreed`.
- `check_captions` and correct names and game words with `fix_caption`. Only what you are sure of. The rest stays marked, and `check_edit` names it again: list those words for the user.
- Check that the first and the last words of every Short have their caption, and add a missing one with `add_subtitle`.

## 6. Check

- `check_edit` with `aspect` 9:16 and `captions` true. It also reports captions that lie under the buttons of TikTok, Reels and Shorts.
- One frame just after the start of every Short: this is what people see first.

## 7. Hand over

Tell the user for each Short its length, its first sentence and where it is on the timeline. Then offer to export them. Only on their yes: one `export_video` for each, with its `from_seconds` and `to_seconds`, its own `file_name` and `made_for` as `list_export_targets` names it. `export_status` says when they are finished.
