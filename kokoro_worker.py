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
for line in sys.stdin:
    try:
        request = json.loads(line)
        voice = request["kokoro"]
        samples, rate = engine.create(request["text"], voice=voice, speed=1.07 ** request["rate"],
                                      lang="en-gb" if voice.startswith("b") else "en-us")
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as audio:
            audio.setparams((1, 2, rate, 0, "NONE", "NONE"))
            audio.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
        print(base64.b64encode(buffer.getvalue()).decode("ascii"), flush=True)
    except Exception as error:
        print("error", flush=True)
        print(error, file=sys.stderr)
