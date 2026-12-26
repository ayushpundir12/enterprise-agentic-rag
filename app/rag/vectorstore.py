import time

from langchain_ollama import OllamaEmbeddings
from langchain_pinecone import PineconeVectorStore
from pinecone import Pinecone, ServerlessSpec

from app.core.config import get_settings

settings = get_settings()

_embeddings = None
_vectorstore = None

EMBEDDING_DIMENSIONS = {
    "nomic-embed-text": 768,
    "all-minilm": 384,
}


class NomicEmbeddings(OllamaEmbeddings):
    """Adds the task prefixes that nomic-embed-text expects."""

    def embed_documents(self, texts):
        return super().embed_documents([f"search_document: {t}" for t in texts])

    def embed_query(self, text):
        # Parent's embed_documents, so the document prefix isn't added too
        return super().embed_documents([f"search_query: {text}"])[0]

    async def aembed_documents(self, texts):
        return await super().aembed_documents([f"search_document: {t}" for t in texts])

    async def aembed_query(self, text):
        vectors = await super().aembed_documents([f"search_query: {text}"])
        return vectors[0]


def _base_model_name(model_name: str | None = None) -> str:
    name = (model_name or settings.embedding_model or "").strip().lower()
    if not name:
        raise RuntimeError("Embedding model is not configured")
    return name.split(":")[0]  # drop tags such as ":latest"


def get_embedding_dimension(model_name: str | None = None) -> int:
    base = _base_model_name(model_name)
    if base not in EMBEDDING_DIMENSIONS:
        raise ValueError(
            f"Unsupported embedding model '{base}'. "
            "Add its dimension to EMBEDDING_DIMENSIONS."
        )
    return EMBEDDING_DIMENSIONS[base]


def get_embeddings():
    global _embeddings
    if _embeddings is None:
        is_nomic = _base_model_name() == "nomic-embed-text"
        cls = NomicEmbeddings if is_nomic else OllamaEmbeddings
        _embeddings = cls(model=settings.embedding_model)
    return _embeddings


def ensure_index():
    if not settings.pinecone_api_key:
        raise RuntimeError("PINECONE_API_KEY is missing")

    dimension = get_embedding_dimension()
    index_name = settings.pinecone_index_name
    pc = Pinecone(api_key=settings.pinecone_api_key)

    if index_name not in [x["name"] for x in pc.list_indexes()]:
        pc.create_index(
            name=index_name,
            dimension=dimension,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        while not pc.describe_index(index_name).status["ready"]:
            time.sleep(1)
    else:
        current = pc.describe_index(index_name).dimension
        if current != dimension:
            raise RuntimeError(
                f"Index '{index_name}' has dimension {current}, but the model "
                f"needs {dimension}. Use a new index name or delete it manually."
            )

    return pc.Index(index_name)


def get_vectorstore():
    global _vectorstore
    if _vectorstore is None:
        _vectorstore = PineconeVectorStore(
            index=ensure_index(),
            embedding=get_embeddings(),
            namespace=settings.pinecone_namespace,
        )
    return _vectorstore


def get_retriever():
    return get_vectorstore().as_retriever(search_kwargs={"k": settings.top_k})


def add_documents(chunks):
    return get_vectorstore().add_documents(chunks)