import ContestForm from "@/components/ContestForm";
import ResultBox from "@/components/ResultBox";
import { getMe } from "@/lib/server/session";

export default async function NewContestPage() {
  const me = await getMe();
  const isSetter = me?.profile?.role === "setter";
  return (
    <>
      <h1>대회 열기</h1>
      {isSetter ? (
        <>
          <p>대회 길이는 6분 이상 24시간 이하입니다. 시작 시각은 지금 이후(이번 분까지)여야 합니다.</p>
          <ContestForm />
        </>
      ) : (
        <ResultBox result={{ kind: "막힘", message: "출제자만 대회를 열 수 있습니다" }} />
      )}
    </>
  );
}
