import { cn } from '@/core'

export const StrippedTableConverter = ({ node }: { node: any }) => {
  const tableData = node.fields.tableData
  const tableHeader = node.fields.tableHeader
  const stripColor = node.fields.stripColor
  const firstRowHeader = node.fields.firstRowHeader

  const { rows } = tableData

  const headerRow = firstRowHeader ? rows[0] : null
  const bodyRows = firstRowHeader ? rows.slice(1) : rows

  return (
    <div className="not-prose mb-8 flex w-full flex-col items-center gap-4 rounded-lg">
      {tableHeader && <p className="text-base leading-relaxed text-foreground">{tableHeader}</p>}

      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          {headerRow && (
            <thead>
              <tr>
                {headerRow.cells.map((cell: any, cellIndex: number) => (
                  <th
                    key={cellIndex}
                    className="h-14 px-4 py-2 text-center text-base font-bold text-foreground"
                    style={{ backgroundColor: stripColor ?? undefined }}
                  >
                    {cell.content}
                  </th>
                ))}
              </tr>
            </thead>
          )}

          <tbody>
            {bodyRows.map((row: any, index: number) => {
              const isEven = index % 2 === 0
              return (
                <tr
                  key={index}
                  style={isEven && stripColor ? { backgroundColor: stripColor } : undefined}
                  className={cn(!isEven || !stripColor ? 'bg-transparent' : '')}
                >
                  {row.cells.map((cell: any, cellIndex: number) => (
                    <td
                      key={cellIndex}
                      className="h-auto px-2 py-2 text-center text-base leading-relaxed text-foreground md:h-16 md:px-4"
                    >
                      {cell.content}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
