"""Regenerate the Japanese Kokoro audition clips from the project root."""
import base64
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
pack = root / "portable" / "kokoro"
voices = ["jf_hikari", "jf_suzu", "jf_shizuku", "jf_alpha", "jf_gongitsune", "jf_nezumi", "jf_tebukuro", "jm_kumo"]
requests = "".join(json.dumps(dict(kokoro=v, text="こんにちは、エリです。今日も一緒に頑張ろう！", rate=0))+"\n" for v in voices)
result = subprocess.run([pack/"env/Scripts/python.exe", "-I", "-X", "utf8", root/"kokoro_worker.py"],
                        cwd=pack, input=requests.encode(), stdout=subprocess.PIPE, check=True)
samples = {}
for name, line in zip(voices, result.stdout.splitlines(), strict=True):
    wav = base64.b64decode(line,validate=True)
    assert wav.startswith(b"RIFF")
    mp3 = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-b:a", "64k", "-f", "mp3", "pipe:1"],
                          input=wav, stdout=subprocess.PIPE, check=True).stdout
    samples[name] = base64.b64encode(mp3).decode()
    print(name, len(wav),len(mp3))
(root/"src"/"auditions.json").write_text(json.dumps(samples,indent=2)+"\n",encoding="utf8")
