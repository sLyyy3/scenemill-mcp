---
name: clean-interview
description: Tidies up spoken footage in SceneMill - filler words, long pauses, false starts, noise, uneven volume - and adds captions. Use it when the user wants an interview, podcast, course, voice-over or talking-head video cleaned up or tightened.
argument-hint: "[file or special wishes]"
---

# Tidy up an interview

What the user added: $ARGUMENTS

Keep the speech natural and leave some pauses in. Never change the meaning of what somebody said.

## 1. See what is there

- `get_project`, then `list_clips`. If the timeline is empty, take the file the user named, or ask for one, then `import_file` with its full path and `add_media`. If there is already an edit on it, ask before you change it.
- Several cameras of the same talk: `make_multicam`, then `cut_by_speaker`, before anything else.
- Note the length, for the summary at the end.
- `measure_timeline` over the first minutes. The high values are the voice, the lowest ones are the pauses.

## 2. The sound, before the first cut

Do this while the recording is still one clip, so that one call is enough.

- Less than about 30 dB between the voice and the pauses means audible hiss, hum or room: `isolate_voice` on the clip. The first time it needs a model from the internet. Ask, and only after a yes pass `download_model` as `user_agreed`. Without a yes, leave the sound as it is and say so.
- `transcribe`. After `isolate_voice`, name the cleaned file in `file`; `list_media` shows it.
- `get_transcript`, and keep it to compare with at the end.

## 3. Cut the words

In this order, because every step moves what follows:

1. `remove_filler_words`.
2. False starts: in `get_transcript`, look for a sentence that breaks off and is begun again. `cut_out` the broken one up to 0.1 seconds before the first word of the new one, and keep the last. With several, start at the end of the timeline and work towards its beginning, then the earlier times stay right.
3. The pauses. `get_transcript` with `words` true shows them as gaps. Keep a pause that means something, for example before an important answer.
   - If there is none to keep: `shorten_pauses` with `longer_than_seconds` 0.8 and `keep_seconds` 0.35.
   - Otherwise shorten the others that are longer than 0.8 seconds with `cut_out` to about 0.35 seconds, again from the end towards the beginning, and tell the user which one you kept.
4. `list_clips`. If your cuts left a piece of the recording shorter than a fifth of a second, `delete_clip` it.

Do not cut content to save time. If something is off topic, name it with its time and let the user decide.

If two speakers are more than about 3 dB apart, raise the quieter one with `set_volume` and `gain_db`.

## 4. Look at the cuts

- Look at some of the cuts with `get_frames`, just before and just after. If a person or the view jumps, show every second clip 10 percent larger than it is now (`scale_percent` in `set_picture`), so that it looks like a change of shot.
- Read `get_transcript` from start to end. Every sentence must still be whole. It splits its answer at pauses, so read across the entries.

## 5. Captions

- If captions are burned into the picture, ask before you add any.
- `add_captions` with `look` classic and `layout` standard. For a vertical video leave `layout` out.
- Look at the captions with `get_frames`. Check the words at each cut, the capital letter at the start of each sentence and commas that a filler word left behind, and correct them with `fix_caption`. Small text is easier to read in `get_frame` with `width` 1280. A caption of two lines needs its line break in the new text too.
- `check_captions` and correct with `fix_caption` what you are sure of. Ask the user how names are spelled.

## 6. Check and hand over

- `check_edit` with `captions` true, and correct what it finds. Leave the cuts where you removed a filler word.
- Tell the user: the length before and after, how many filler words and pauses you removed, which sentences you cut out (word for word, with the time), and what you left for them to decide. Every step can be taken back with Ctrl+Z.
- Save and export only when they ask for it.
