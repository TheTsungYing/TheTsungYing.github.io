interface ClausesProps {
  readonly text: string
  /** 子句的切分位置（split 用的正規表示式，以 lookbehind 保留標點），由各語言的資料提供（`phrasing.clauseBreak`）。 */
  readonly breaks: RegExp
}

/**
 * 依語言的切分規則把一句話切成子句，每個子句內不換行。
 * 欄寬足夠時整句排在同一行；不夠時只在切分處換行，不會把詞拆到兩行。
 */
export function Clauses({ text, breaks }: ClausesProps) {
  return text.split(breaks).map((clause, index) => (
    <span key={index} className="whitespace-nowrap">
      {clause}
    </span>
  ))
}
