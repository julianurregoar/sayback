import { Kind, parse, type SelectionSetNode } from 'graphql'

// The deepest client path is history → review → corrections → said.
export function allowed(query: string) {
  let fields = 0
  function bounded(set: SelectionSetNode, depth: number): boolean {
    if (depth > 4) return false
    return set.selections.every(
      (field) =>
        field.kind === Kind.FIELD &&
        ++fields <= 24 &&
        !field.name.value.startsWith('__') &&
        (!field.alias || depth === 1) &&
        (!field.selectionSet || bounded(field.selectionSet, depth + 1)),
    )
  }
  try {
    const { definitions } = parse(query, { maxTokens: 350 })
    const op = definitions[0]
    return (
      definitions.length === 1 &&
      op.kind === Kind.OPERATION_DEFINITION &&
      op.operation !== 'subscription' &&
      op.selectionSet.selections.length === 1 &&
      bounded(op.selectionSet, 1)
    )
  } catch {
    return false
  }
}
