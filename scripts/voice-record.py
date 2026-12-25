"""Speak the sentences of scripts/voice-lines.mjs with Kokoro and keep them as small mp3 files under public/voice/.

The engine and its voices are not part of this repo. Once:
    python3 -m venv venv && ./venv/bin/pip install kokoro-onnx soundfile
    kokoro-v1.0.onnx and voices-v1.0.bin from the kokoro-onnx project's releases (Kokoro-82M, Apache 2.0)
Then:
    node scripts/voice-lines.mjs --list lines.json
    ./venv/bin/python scripts/voice-record.py lines.json kokoro-v1.0.onnx voices-v1.0.bin public/voice [voice]
    node scripts/voice-lines.mjs --index

A sentence that already has its file is left alone (delete the file to speak it again). ffmpeg makes the mp3:
mono, 24 kHz, 40 kbit/s, the quiet before and after the words cut off.
"""
import json, os, subprocess, sys, tempfile

import soundfile as sf
from kokoro_onnx import Kokoro

# the game's voice -> Kokoro's voice and language
KOKORO = {"heart": ("af_heart", "en-us"), "michael": ("am_michael", "en-us")}
TRIM = ("silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.03,areverse,"
        "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.08,areverse")


def plain(sentence):
    """The sentence as the engine should read it: straight quotes, a dash as a pause."""
    return (sentence.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
            .replace(" \u2014 ", ", ").replace("\u2014", ", ").replace("\u2026", "..."))


def main(lines_file, model, voices, out, only=None):
    lines = json.load(open(lines_file, encoding="utf8"))
    if only:  # one voice (the engine works on one processor: a run for each voice halves the wait)
        lines = {only: lines[only]}
    engine = Kokoro(model, voices)
    made = kept = 0
    for voice, pairs in lines.items():
        if voice not in KOKORO:
            print("no Kokoro voice for", voice)
            continue
        name, lang = KOKORO[voice]
        os.makedirs(os.path.join(out, voice), exist_ok=True)
        for key, sentence in pairs:
            target = os.path.join(out, voice, key + ".mp3")
            if os.path.exists(target):
                kept += 1
                continue
            samples, rate = engine.create(plain(sentence), voice=name, speed=1.0, lang=lang)
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                wav = tmp.name
            sf.write(wav, samples, rate)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-af", TRIM, "-ac", "1", "-ar", "24000",
                            "-c:a", "libmp3lame", "-b:a", "40k", target], check=True)
            os.unlink(wav)
            made += 1
            if made % 25 == 0:
                print(voice, made, "spoken", flush=True)
    print("spoken", made, "kept", kept)


if __name__ == "__main__":
    main(*sys.argv[1:6])
