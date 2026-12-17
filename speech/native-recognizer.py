"""One-thread Linux/x86-64 TinyASR helper. Only the private parent's pipes carry audio."""
import array
import base64
import ctypes
import gzip
import json
import sys
import time
from pathlib import Path

vendor = Path(__file__).resolve().parent / "vendor"
lib = ctypes.CDLL(str(vendor / "libtinyasr-znver3.so"))
pointer = ctypes.c_void_p
size = ctypes.c_size_t
string = ctypes.c_char_p


def bind(name, args, result):
    fn = getattr(lib, "tinyasr_" + name)
    fn.argtypes = args
    fn.restype = result
    return fn


load = bind("load", [pointer, size, pointer, size, pointer, size], pointer)
set_threads = bind("set_threads", [pointer, ctypes.c_uint32], None)
new = bind("session_new", [pointer, string, string, pointer, ctypes.c_uint32, ctypes.c_int], pointer)
push = bind("session_push", [pointer, pointer, size], string)
finish = bind("session_finish", [pointer], string)
free_session = bind("session_free", [pointer], None)
free_model = bind("free", [pointer], None)


def load_model():
    weights = gzip.decompress((vendor / "en-ru-uk.tzf.gz").read_bytes())
    vad = gzip.decompress((vendor / "silero_vad.onnx.gz").read_bytes())
    error = ctypes.create_string_buffer(256)
    model = load(weights, len(weights), vad, len(vad), error, len(error))
    if not model:
        raise RuntimeError("Unable to load native speech model")
    set_threads(model, 1)
    return model


class Session:
    def __init__(self, model):
        self.handle = new(model, b"ru", None, clock, 4, 0)
        if not self.handle:
            raise RuntimeError("Unable to open speech session")
        self.words = []
        self.partial = []

    def apply(self, events):
        for event in json.loads(events):
            if event["type"] == "partial":
                self.partial = event["open"] + event["tail"]
            elif event["type"] in ("commit", "replace"):
                if event["type"] == "replace":
                    self.words.clear()
                self.words.extend(event["words"])
                self.partial.clear()
        return "".join((" " if i and not word.get("join") else "") + word["text"]
                       for i, word in enumerate(self.words + self.partial))

    def audio(self, encoded):
        pcm = array.array("h")
        pcm.frombytes(base64.b64decode(encoded, validate=True))
        samples = array.array("f", (sample / 32768 for sample in pcm))
        address, count = samples.buffer_info()
        return self.apply(push(self.handle, address, count))


clock = ctypes.CFUNCTYPE(ctypes.c_double)(time.monotonic)
model = load_model()
sessions = {}
try:
    for line in sys.stdin:
        request = json.loads(line)
        key, op = request["id"], request["op"]
        text = ""
        if op == "start":
            sessions[key] = Session(model)
        elif op == "audio":
            text = sessions[key].audio(request["audio"])
        elif key in sessions:
            session = sessions.pop(key)
            try:
                if op == "finish":
                    text = session.apply(finish(session.handle))
            finally:
                free_session(session.handle)
        print(json.dumps({"call": request["call"], "text": text}, ensure_ascii=False), flush=True)
finally:
    for session in sessions.values():
        free_session(session.handle)
    free_model(model)
