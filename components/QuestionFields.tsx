// 문항 입력 칸. 새 문항 양식에서는 표지(question-*)를 붙이고, 초안 수정 칸에서는 붙이지 않는다(설계 D6).
type Values = {
  body: string;
  choices: string[];
  correct: number | "";
  criterion: string;
  evidence: string;
  evidenceSource: string;
};

const EMPTY: Values = { body: "", choices: ["", "", "", ""], correct: "", criterion: "", evidence: "", evidenceSource: "" };

export default function QuestionFields({ withTestIds, values = EMPTY }: { withTestIds: boolean; values?: Values }) {
  const t = (id: string) => (withTestIds ? { "data-testid": id } : {});
  return (
    <>
      <label>
        본문
        <textarea {...t("question-body")} name="body" rows={2} maxLength={500} required defaultValue={values.body} />
      </label>
      {[1, 2, 3, 4].map((i) => (
        <label key={i}>
          선택지 {i}
          <input {...t(`question-choice-${i}`)} name={`choice${i}`} maxLength={500} required defaultValue={values.choices[i - 1]} />
        </label>
      ))}
      <label>
        정답 번호(1~4)
        <input {...t("question-correct")} name="correct" type="number" min={1} max={4} required defaultValue={values.correct} />
      </label>
      <label>
        판단 기준(「가장」, 「최초」 같은 최상급 표현이 있으면 꼭 적기)
        <input {...t("question-criterion")} name="criterion" maxLength={2000} defaultValue={values.criterion} />
      </label>
      <label>
        근거 문장(자료에 있는 문장을 그대로)
        <textarea {...t("question-evidence")} name="evidence" rows={2} maxLength={2000} defaultValue={values.evidence} />
      </label>
      <label>
        근거의 출처
        <input {...t("question-evidence-source")} name="evidence_source" maxLength={2000} defaultValue={values.evidenceSource} />
      </label>
    </>
  );
}
