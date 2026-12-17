interface ClausesProps {
  readonly text: string
}

/**
 * 依全形逗號把一句話切成子句，每個子句內不換行。
 * 欄寬足夠時整句排在同一行；不夠時只在逗號後換行，不會把詞拆到兩行。
 */
export function Clauses({ text }: ClausesProps) {
  return text.split(/(?<=，)/u).map((clause, index) => (
    <span key={index} className="whitespace-nowrap">
      {clause}
    </span>
  ))
}
