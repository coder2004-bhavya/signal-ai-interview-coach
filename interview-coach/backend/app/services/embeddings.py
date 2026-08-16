"""
Embedding generation via Cohere's free-tier API.

Why an API instead of a local model: sentence-transformers + torch adds
~700MB of dependencies and needs real RAM to run inference — that alone
would exceed a free Render/Railway instance's memory. A hosted embedding
call keeps the backend small and cold-starts fast, at the cost of a
network round trip per chunk (batched below to keep it cheap).
"""
import httpx

from app.config import get_settings

COHERE_EMBED_URL = "https://api.cohere.com/v1/embed"


async def embed_texts(texts: list[str], input_type: str = "search_document") -> list[list[float]]:
    """Embed a batch of texts. input_type is 'search_document' when indexing,
    'search_query' when embedding a query for retrieval — Cohere's model is
    trained asymmetrically so this matters for retrieval quality."""
    settings = get_settings()
    if not texts:
        return []

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            COHERE_EMBED_URL,
            headers={
                "Authorization": f"Bearer {settings.COHERE_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "texts": texts,
                "model": settings.EMBEDDING_MODEL,
                "input_type": input_type,
                "embedding_types": ["float"],
            },
        )
        resp.raise_for_status()
        data = resp.json()
        return data["embeddings"]["float"]


async def embed_query(text: str) -> list[float]:
    vectors = await embed_texts([text], input_type="search_query")
    return vectors[0]


def chunk_text(text: str, max_chars: int = 800, overlap: int = 120) -> list[str]:
    """Simple sliding-window chunker. Splits on paragraph boundaries where
    possible so a chunk doesn't cut a bullet point in half."""
    text = text.strip()
    if len(text) <= max_chars:
        return [text] if text else []

    paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
    chunks: list[str] = []
    current = ""

    for para in paragraphs:
        if len(current) + len(para) + 1 <= max_chars:
            current = f"{current}\n{para}" if current else para
        else:
            if current:
                chunks.append(current)
            if len(para) > max_chars:
                for i in range(0, len(para), max_chars - overlap):
                    chunks.append(para[i:i + max_chars])
                current = ""
            else:
                current = para

    if current:
        chunks.append(current)

    return chunks
