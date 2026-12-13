import base64
import io
import json
import sys
import wave
import numpy as np
import onnxruntime as rt
from kokoro_onnx import Kokoro

options = rt.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
options.add_session_config_entry("session.intra_op.allow_spinning", "0")
session = rt.InferenceSession("kokoro-v1.0.int8.onnx", options, providers=["CPUExecutionProvider"])
engine = Kokoro.from_session(session, "voices-v1.0.bin")
# English phonemes with a Japanese voice component. Keep tempo separate
# from the small sample-rate lift used to brighten the character's tone.
presets = {"ely_hina":["af_sky","jf_nezumi",0.38,1.06,1.07],"ely_mio":["af_heart","jf_tebukuro",0.36,0.95,1.045],"ely_rin":["af_bella","jf_alpha",0.32,1.025,1.05],"ely_yuki":["af_kore","jf_gongitsune",0.34,0.96,1],"ely_sora":["af_nova","jf_nezumi",0.3,1.035,1.08],"ely_rei":["bf_isabella","jf_alpha",0.3,0.97,1.02]}

# Japanese blends keep the Japanese phonemizer and compensate tempo for pitch.
presets.update({
    "jf_hikari": ("jf_alpha", "jf_nezumi", 0.36, 1.05, 1.17),
    "jf_suzu": ("jf_gongitsune", "jf_tebukuro", 0.3, 1.08, 1.07),
    "jf_shizuku": ("jf_tebukuro", "jf_alpha", 0.26, 0.98, 0.96),
})


def tighten(samples, rate):
    # Measure peak in 10 ms windows. Only shorten sustained quiet, preserving
    # the transitions into and out of consonants and a small sentence break.
    block = rate // 100
    n = samples.size // block
    if not n:
        return samples
    peaks = np.abs(samples[:n * block].reshape(n, block)).max(axis=1)
    silent = peaks < 0.004
    edges = np.flatnonzero(np.diff(np.r_[False, silent, False]))
    keep = np.ones(samples.size, dtype=bool)
    for a, b in edges.reshape(-1, 2):
        limit = 4 if a == 0 else 10 if b == n else 18
        if b - a <= limit:
            continue
        left = 0 if a == 0 else limit if b == n else limit // 2
        keep[(a + left)*block:(b - limit + left)*block] = False
    return samples[keep]


japanese = None
for line in sys.stdin:
    try:
        request = json.loads(line)
        voice = request["kokoro"]
        style = voice
        pace = pitch = 1.0
        if voice in presets:
            voice, second, mix, pace, pitch = presets[voice]
            style = (1 - mix) * engine.get_voice_style(voice) + mix * engine.get_voice_style(second)
        spoken = request["text"]
        is_japanese = voice.startswith(("jf_", "jm_"))
        if is_japanese:
            if japanese is None:
                from misaki.cutlet import Cutlet
                japanese = Cutlet()
            spoken, _ = japanese(spoken)
        samples, rate = engine.create(spoken, voice=style, is_phonemes=is_japanese,
                                      speed=(1.07 ** request["rate"]) * pace / pitch,
                                      lang="en-gb" if voice.startswith("b") else "en-us")
        samples = tighten(samples, rate)
        if pitch != 1:
            samples = np.interp(np.arange(0, samples.size, pitch), np.arange(samples.size), samples)
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as audio:
            audio.setparams((1, 2, rate, 0, "NONE", "NONE"))
            audio.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
        print(base64.b64encode(buffer.getvalue()).decode("ascii"), flush=True)
    except Exception as error:
        print("error", flush=True)
        print(error, file=sys.stderr)
