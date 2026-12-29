---
name: cut-to-the-beat
description: Makes a montage in SceneMill whose cuts fall on the beat of the music, from the user's clips. Use it when the user wants a beat-synced edit, a montage, a travel, car, sport or gaming clip set to music.
argument-hint: "[music, length, mood]"
---

# A montage on the beat

What the user added: $ARGUMENTS

Without other wishes: 20 to 30 seconds.

## 1. See what is there

- `get_project`, `list_media` and `list_clips`. If there are no clips, ask for their full paths, then `import_file` each one.
- If there is already an edit on the timeline, ask before you build over it.

## 2. Everything on the timeline, then the music

The music decides how many pictures you need, so choose it first.

- `add_media` for each file that is not on the timeline yet, whole, one after the other.
- The user's own track: `import_file`, then `add_media` with `at_seconds` 0. Otherwise `list_sounds` with `search` music, choose by mood, `add_sound` at 0 with `percent` 100. Say which one it is.
- `detect_beats`. If it finds none, stop and tell the user that this music has no clear beat.
- Choose the pace. A bar is four beats. Up to about 110 beats per minute, a cut every 2 beats; faster music, a cut every bar. The first cut falls on the first beat (or bar) after 0, so the first part is often a short one. The number of parts you need: the length wanted minus the time of that first cut, divided by the time between two cuts, rounded, plus one. Example: 20 seconds, first bar at 1.3, a bar every 1.71 seconds: 18.7 / 1.71 is 11, plus one makes 12 parts.
- `delete_clip` the music for now, or the next steps cut holes in it. Its beats stay known. If the user had already placed and adjusted it, ask first and note its volume and start.

## 3. Choose the pictures

- `look_through` every file. In long footage let `find_highlights` name places first, but take the number and the length of the parts from step 2, not from its answer.
- Choose by eye: something moves, it is sharp, it does not look like the part before. Check the first and the last moment of each part too.
- If there are not enough good parts, make the film shorter or the pace slower. Do not repeat a weak shot.
- `keep_only` with all the parts, each half a second longer than the time between two cuts.

## 4. Order, music, cut

- The order: the second best picture opens, the best one comes at about two thirds, a good one ends it. Neighbours should differ in size or direction. In that order, `move_clip` each clip to a place far behind the film (100 seconds, 110 and so on), then `close_gaps`.
- If one clip deserves slow motion, `speed_ramp` hero_moment on it now, before the cuts. The cuts shorten the clip afterwards, so check that the slow moment is still in it.
- The music again at 0, as before.
- `cut_to_beats`, with `every_beats` 2 or, for a cut every bar, `bars` true. (`every_beats` 4 counts from the first beat, which need not be the first of a bar.) The film is a little shorter now.
- If the film is more than a second shorter than wanted, a part is missing: `delete_clip` the music, `add_media` one more clip before the last one, `trim_clip` it to the length of the others, `slip_clip` it to its best moment, then the music and `cut_to_beats` again.
- `trim_clip` the music's `new_end` to the exact end of the last picture, and give it `fade_out_seconds` 2 with `set_volume`. Do not use `fit_music` after the cuts: it can take bars out of the music, and then the beats move.
- The clips' own sound: 0 with `set_volume`, unless the user wants to hear engines or waves. Then about 20.

## 5. A few accents

At most two of these in the whole film, the slow motion included:

- `pulse_on_beats` on one or two clips in the loud part, `amount_percent` 5 to 8.
- One look over everything with `add_effect_clip`, after `list_effects`.

This does not count as an accent: if one clip looks dull or yellow next to the others, try `match_color` with its neighbour or `auto_enhance`. Look at the frame, and use `undo_last_change` if it is no better.

Use hard cuts. `add_transition` only if the user asks for it.

## 6. Check and hand over

- `check_edit` with `length_seconds` and `music` true. Half a second off a round number is right when the last cut falls on a beat.
- `list_clips`, and compare the cuts with the times of `detect_beats`. If one is more than 0.05 seconds off, `cut_to_beats` again.
- `get_frames` in the middle of every clip. If a picture is weak, replace it.
- Tell the user the length, the music, its beats per minute, and which clips you left out. Offer another pace. Export only on their yes.
