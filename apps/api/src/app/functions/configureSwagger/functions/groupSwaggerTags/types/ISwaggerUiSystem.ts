interface ITaggedOperations {
  forEach(visit: (entry: ITaggedOperationGroup, tag: string) => void): void
  filter(
    accept: (entry: ITaggedOperationGroup, tag: string) => boolean,
  ): ITaggedOperations
}

interface ITaggedOperationGroup {
  get(key: "operations"): { size: number }
  getIn(keys: string[]): string | undefined
}

interface IOperationsProps {
  specSelectors: {
    taggedOperations(): ITaggedOperations
  }
}

type TOperationsComponent = (props: IOperationsProps) => unknown

interface ISwaggerUiSystem {
  React: {
    createElement(
      component: string | TOperationsComponent,
      props: Record<string, unknown> | null,
      ...children: unknown[]
    ): unknown
  }
}

export type { IOperationsProps, ISwaggerUiSystem, TOperationsComponent }
