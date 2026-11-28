import type {
  IOperationsProps,
  ISwaggerUiSystem,
  TOperationsComponent,
} from "../types/ISwaggerUiSystem"

declare const SwaggerUIBundle: {
  plugins: { DownloadUrl(system: ISwaggerUiSystem): object }
}

// Nest serializes this function into the browser initializer.
const groupSwaggerTags = (system: ISwaggerUiSystem) => ({
  ...SwaggerUIBundle.plugins.DownloadUrl(system),
  afterLoad: () => {
    if (document.head.querySelector('meta[name="viewport"]') === null) {
      const viewport = document.createElement("meta")
      viewport.name = "viewport"
      viewport.content = "width=device-width, initial-scale=1"
      document.head.append(viewport)
    }
  },
  wrapComponents: {
    operations: (
      Operations: TOperationsComponent,
      { React }: ISwaggerUiSystem,
    ) =>
      function GroupedOperations(props: IOperationsProps) {
        const taggedOperations = props.specSelectors
          .taggedOperations()
          .filter((entry) => entry.get("operations").size > 0)
        const groupByTag = new Map<string, string | undefined>()
        const groups = new Set<string | undefined>()

        taggedOperations.forEach((entry, tag) => {
          const category = entry.getIn(["tagDetails", "parent"])
          groupByTag.set(tag, category)
          groups.add(category)
        })

        const { createElement } = React
        if (groups.size === 0 || (groups.size === 1 && groups.has(undefined))) {
          return createElement(Operations, { ...props })
        }

        const categories = Array.from(groups).filter(
          (category): category is string => category !== undefined,
        )
        const getHeadingId = (category: string) =>
          "swagger-category-" + category.replaceAll(" ", "-")

        const navigation = createElement(
          "nav",
          { className: "swagger-tag-nav", "aria-label": "Категории API" },
          ...categories.map((category) =>
            createElement(
              "a",
              {
                key: category,
                href: "#" + encodeURIComponent(getHeadingId(category)),
              },
              category,
            ),
          ),
        )

        const sections = Array.from(groups, (category) => {
          const operations = createElement(Operations, {
            ...props,
            specSelectors: {
              ...props.specSelectors,
              taggedOperations: () =>
                taggedOperations.filter(
                  (_entry, tag) => groupByTag.get(tag) === category,
                ),
            },
          })

          if (category === undefined) {
            return createElement("div", { key: "ungrouped" }, operations)
          }

          const headingId = getHeadingId(category)
          return createElement(
            "section",
            {
              key: headingId,
              className: "swagger-tag-group",
              "aria-labelledby": headingId,
            },
            createElement(
              "h2",
              { id: headingId, className: "swagger-tag-group-title" },
              category,
            ),
            operations,
          )
        })

        return createElement("div", null, navigation, ...sections)
      },
  },
})

export { groupSwaggerTags }
