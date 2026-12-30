"""Turns the packed vocabulary lists into small script files, and looks up the real GPT-5 numbers the site shows."""
import base64, json, pathlib, sys
import tiktoken

ROOT = pathlib.Path(__file__).resolve().parent.parent
packed, ranks_file = map(pathlib.Path, sys.argv[1:3])
for f in packed.iterdir():
    (ROOT / "vocab" / f"{f.name}.js").write_text(f'__vocab["{f.name}"]="{base64.b64encode(f.read_bytes()).decode()}";\n')

ranks = {base64.b64decode(l.split()[0]): int(l.split()[1]) for l in ranks_file.read_text().splitlines() if l.strip()}
words = r"[^\r\n\p{L}\p{N}]?\p{L}+(?i:'s|'t|'re|'ve|'m|'ll|'d)?|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+|\s+"
enc = tiktoken.Encoding("o200k", pat_str=words, mergeable_ranks=ranks, special_tokens={})
by_id = {v: k for k, v in ranks.items()}

def near(centre, span):
    out = []
    for i in range(centre - span, centre + span):
        try: t = by_id[i].decode().strip()
        except UnicodeDecodeError: continue
        if t.isascii() and t.isalpha() and len(t) > 2: out.append([i, t])
    return out

statement = "AI can’t read a single word. It turns your words into numbers, works out what they mean together, then guesses what comes next. Here you can do every step yourself."
data = {
    "say": [[w, enc.encode_ordinary((" " if i else "") + w)[0]] for i, w in enumerate("tell me a story".split())],
    "statement": [[w, enc.encode_ordinary((" " if i else "") + w)[0]] for i, w in enumerate(statement.split())],
    "shelf": near(4869, 34),
    "belt": near(30500, 70)[:44],
}
(ROOT / "src/data/ids.json").write_text(json.dumps(data, ensure_ascii=False))
print(data["say"], len(data["shelf"]), [w for _, w in data["shelf"]][:40], [w for _, w in data["belt"]])
