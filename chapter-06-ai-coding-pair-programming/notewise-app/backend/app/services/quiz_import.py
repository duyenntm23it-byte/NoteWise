import asyncio
import re
from pathlib import Path
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.quiz import Quiz, QuizQuestion
from app.schemas.quiz import DraftQuestion, ImportPreview, ImportQuizRequest, QuizRead
from app.services.documents import DocumentTextError, extract_document_pages
from app.services.quizzes import (
    QuizDocumentEmpty,
    get_quiz_documents,
    player_quiz_read,
    validate_quiz_course,
)

QUESTION = re.compile(r"(?im)^[ \t]*(?:câu[ \t]+|question[ \t]+)?(\d{1,3})[ \t]*[.):][ \t]*")
OPTION = re.compile(r"(?<!\S)([A-D])[.):]\s+")
INLINE_ANSWER = re.compile(
    r"(?im)^[ \t]*(?:đáp án(?: đúng)?|answer)[ \t]*[:\-][ \t]*([A-D])[.)]?[ \t]*\r?$"
)
KEY_HEADING = re.compile(r"(?im)^\s*(?:bảng\s+)?(?:đáp án|answer key)\s*[:\-]?\s*$")
KEY_ITEM = re.compile(r"\b(\d{1,3})\s*[.):\-]?\s*([A-D])\b", re.I)


async def preview_import(
    session: AsyncSession, user_id: UUID, document_id: UUID
) -> ImportPreview:
    document = (await get_quiz_documents(session, user_id, [document_id], exam=True))[0]
    try:
        content = await asyncio.to_thread(Path(document.file_path).read_bytes)
        pages = await asyncio.to_thread(extract_document_pages, "pdf", content)
    except (OSError, DocumentTextError) as exc:
        raise QuizDocumentEmpty("Không đọc được văn bản từ PDF đã chọn.") from exc

    return parse_import_pages(pages)


def parse_import_pages(pages: list[tuple[int | None, str]]) -> ImportPreview:
    text = ""
    offsets: list[tuple[int, int | None]] = []
    for page, content in pages:
        offsets.append((len(text), page))
        text += content + "\n"
    key_heading = KEY_HEADING.search(text)
    key = {}
    if key_heading:
        key = {
            int(number): "ABCD".index(letter.upper())
            for number, letter in KEY_ITEM.findall(text[key_heading.end():])
        }
        text = text[:key_heading.start()]

    matches = list(QUESTION.finditer(text))
    questions = []
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        body = text[match.end():end].strip()
        inline_answer = INLINE_ANSWER.search(body)
        if inline_answer:
            body = body[:inline_answer.start()]
        options = list(OPTION.finditer(body))
        if [item[1] for item in options] != list("ABCD"):
            continue
        prompt = body[:options[0].start()].strip()
        parts = [
            body[item.end(): options[pos + 1].start() if pos + 1 < 4 else len(body)].strip()
            for pos, item in enumerate(options)
        ]
        if not prompt or len(prompt) > 4000 or any(not part or len(part) > 4000 for part in parts):
            continue
        source = next(page for offset, page in reversed(offsets) if offset <= match.start())
        correct_answer = key.get(int(match[1]))
        if correct_answer is None and inline_answer:
            correct_answer = "ABCD".index(inline_answer[1].upper())
        questions.append(DraftQuestion(
            question_text=prompt, options=parts, correct_answer=correct_answer,
            source_page_number=source,
        ))
        if len(questions) > 50:
            raise QuizDocumentEmpty(
                "PDF có hơn 50 câu có đủ nội dung và lựa chọn. Hãy tách đề rồi nhập lại."
            )
    return ImportPreview(
        questions=questions, detected=len(matches), skipped=len(matches) - len(questions)
    )


async def save_import(
    session: AsyncSession, user_id: UUID, payload: ImportQuizRequest
) -> QuizRead:
    async with session.begin():
        await validate_quiz_course(session, user_id, payload.course_id, lock=True)
        document = (await get_quiz_documents(
            session, user_id, [payload.document_id], exam=True, lock=True
        ))[0]
        course_id = payload.course_id
        if "course_id" not in payload.model_fields_set:
            course_id = document.course_id
        quiz = Quiz(
            user_id=user_id, document_id=document.id, kind="import",
            course_id=course_id,
            title=f"{document.title[:243]} · Đề nhập",
            total_questions=len(payload.questions),
        )
        for position, item in enumerate(payload.questions, start=1):
            options = [option.strip() for option in item.options]
            if (item.correct_answer is None or not item.question_text.strip()
                    or any(not option or len(option) > 4000 for option in options)
                    or len({option.casefold() for option in options}) != 4):
                raise QuizDocumentEmpty(
                    f"Câu {position} cần nội dung, bốn lựa chọn khác nhau và đáp án đúng."
                )
            quiz.questions.append(QuizQuestion(
                position=position, question_text=item.question_text.strip(), options=options,
                correct_answer=item.correct_answer, explanation="Đáp án đã duyệt khi nhập đề.",
                source_document_id=document.id, source_document_title=document.title,
                source_page_number=item.source_page_number,
            ))
        session.add(quiz)
        await session.flush()
    return player_quiz_read(quiz)
