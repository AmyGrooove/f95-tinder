const SWAGGER_TAG_GROUPS_CSS = `
  .swagger-ui {
    --tag-nav-background: #f4f8fc;
    --tag-nav-hover: #e7f0fb;
    --tag-nav-border: #cbd8e6;
    --tag-nav-text: #224665;
    --tag-nav-focus: #205ea0;
    --tag-group-border: #d7e2ee;
    --tag-group-background: #f8fafd;
    --tag-title-text: #172d44;
  }

  html.dark-mode .swagger-ui {
    --tag-nav-background: #263540;
    --tag-nav-hover: #334758;
    --tag-nav-border: #405667;
    --tag-nav-text: #dceafa;
    --tag-nav-focus: #9dc9fd;
    --tag-group-border: #3b4d5a;
    --tag-group-background: #222c34;
    --tag-title-text: #eef5fc;
  }

  .swagger-ui .swagger-tag-nav {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
    margin: 0 0 1.5rem;
  }

  .swagger-ui .swagger-tag-nav a {
    padding: .45rem .75rem;
    border: 1px solid var(--tag-nav-border);
    border-radius: .5rem;
    color: var(--tag-nav-text);
    background: var(--tag-nav-background);
    font: 600 .875rem/1.35 system-ui, sans-serif;
    text-decoration: none;
  }

  .swagger-ui .swagger-tag-nav a:hover {
    background: var(--tag-nav-hover);
  }

  .swagger-ui .swagger-tag-nav a:focus-visible {
    outline: 2px solid var(--tag-nav-focus);
    outline-offset: 2px;
  }

  .swagger-ui .swagger-tag-group {
    margin: 0 0 1.25rem;
    padding: clamp(.75rem, 2vw, 1.25rem);
    border: 1px solid var(--tag-group-border);
    border-radius: .75rem;
    background: var(--tag-group-background);
  }

  .swagger-ui .swagger-tag-group-title {
    margin: 0 0 .5rem;
    color: var(--tag-title-text);
    font: 700 clamp(1.25rem, 2.5vw, 1.5rem)/1.25 system-ui, sans-serif;
    scroll-margin-top: 1rem;
  }

  .swagger-ui .swagger-tag-group .opblock-tag {
    padding: .65rem 0;
    border-color: var(--tag-group-border);
    color: var(--tag-title-text);
    font-size: 1rem;
  }

  .swagger-ui .swagger-tag-group .opblock-tag a,
  .swagger-ui .swagger-tag-group .opblock-tag button {
    color: var(--tag-title-text);
  }

  @media (max-width: 600px) {
    .swagger-ui .swagger-tag-group .responses-inner {
      overflow-x: auto;
    }
  }
`

export { SWAGGER_TAG_GROUPS_CSS }
