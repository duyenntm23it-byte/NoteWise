const questions = [
  {
    id: "recall", page: 1, answer: 1,
    prompt: "Bước đầu khi gợi nhớ chủ động là gì?",
    options: ["Đọc lại toàn bộ tài liệu", "Đóng tài liệu và tự trả lời", "Chép lại phần giải thích"],
    explanation: "Trang 1 hướng dẫn đóng tài liệu và tự viết câu trả lời theo trí nhớ.",
  },
  {
    id: "schedule", page: 2, answer: 2,
    prompt: "Bài giảng minh họa lịch ôn bằng những ngày nào?",
    options: ["Ngày 2, 4 và 6", "Ngày 1, 2 và 3", "Ngày 1, 3 và 7"],
    explanation: "Trang 2 nêu ba mốc ngày 1, 3 và 7 sau buổi học.",
  },
  {
    id: "miss", page: 2, answer: 0,
    prompt: "Nếu bỏ sót ý chính, bạn nên ôn lại khi nào?",
    options: ["Trong lượt ôn gần nhất", "Chỉ ngay trước ngày thi", "Sau khi đã ôn hết các môn"],
    explanation: "Trang 2 đề xuất đưa nội dung còn yếu vào lượt ôn gần nhất.",
  },
];

export const demoQuestions = questions.map(({ id, prompt, options }) => ({ id, prompt, options }));
export type DemoQuestion = (typeof demoQuestions)[number];

export function gradeDemo(selections: Record<string, unknown>) {
  return questions.map(({ id, page, answer, explanation }) => ({
    id, page, answer, explanation, correct: selections[id] === answer,
  }));
}
export type DemoResult = ReturnType<typeof gradeDemo>[number];
