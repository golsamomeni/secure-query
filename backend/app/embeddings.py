import hashlib
import math
import re

from .config import settings

_STOP = {"the", "a", "an", "and", "or", "of", "to", "in", "is", "are", "for", "on", "at", "be", "by",
         "with", "what", "how", "do", "does", "can", "i", "we", "our", "my", "it", "this", "that"}


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if t not in _STOP]


def local_embed(text: str, dim: int) -> list[float]:
    """Deterministic hashed bag-of-words (unigrams + bigrams). Not semantic, but it lets
    the whole system run and be tested offline. Use a real embedding model in production."""
    toks = _tokens(text)
    feats = toks + [f"{a}_{b}" for a, b in zip(toks, toks[1:])]
    counts: dict[int, float] = {}
    for f in feats:
        i = int(hashlib.md5(f.encode()).hexdigest(), 16) % dim
        counts[i] = counts.get(i, 0.0) + 1.0
    vec = [0.0] * dim
    for i, c in counts.items():
        vec[i] = 1 + math.log(c)
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def embed(texts: list[str]) -> list[list[float]]:
    if settings.openai_api_key:
        from openai import OpenAI

        client = OpenAI(api_key=settings.openai_api_key)
        out = client.embeddings.create(model=settings.embedding_model, input=texts, dimensions=settings.embedding_dim)
        return [d.embedding for d in out.data]
    return [local_embed(t, settings.embedding_dim) for t in texts]
