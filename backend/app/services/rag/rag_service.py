from typing import Any

from sqlalchemy.orm import Session

from app.services.ai import AIService
from app.services.rag.citation_service import build_citations
from app.services.rag.rag_prompt import RAG_SYSTEM_PROMPT, build_rag_user_prompt
from app.services.retrieval import RetrievalService, build_context


class RAGService:
    """Coordinates semantic retrieval, context assembly, grounded generation, and citations."""

    def __init__(self, retrieval_service: RetrievalService, ai_service: AIService) -> None:
        self._retrieval = retrieval_service
        self._ai = ai_service

    def ask(
        self,
        db: Session,
        question: str,
        *,
        top_k: int = 5,
        source_ids: list[int] | None = None,
        min_score: float | None = None,
    ) -> dict[str, Any]:
        cleaned_question = question.strip()
        if not cleaned_question:
            raise ValueError("Question cannot be empty.")

        chunks = self._retrieval.search(
            db,
            cleaned_question,
            top_k=top_k,
            source_ids=source_ids,
            min_score=min_score,
        )
        if not chunks:
            return {
                "question": cleaned_question,
                "answer": "I could not find any relevant information in your saved WebMind knowledge yet.",
                "citations": [],
                "retrieved_chunks": 0,
                "grounded": False,
            }

        context, used_chunks = build_context(chunks)
        answer = self._ai._provider.generate_text(
            system_prompt=RAG_SYSTEM_PROMPT,
            user_prompt=build_rag_user_prompt(cleaned_question, context),
            temperature=0.2,
        )
        citations = build_citations(used_chunks)
        return {
            "question": cleaned_question,
            "answer": answer.strip(),
            "citations": citations,
            "retrieved_chunks": len(used_chunks),
            "grounded": True,
        }
