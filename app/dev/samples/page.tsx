import { notFound } from "next/navigation";
import SampleSheet from "./SampleSheet";

/** 테마 미리보기 이미지(public/samples)를 다시 뽑을 때만 쓰는 개발용 화면입니다. */
export default function SamplesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SampleSheet />;
}
