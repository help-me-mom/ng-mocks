# Writing form interaction guides

Use this reference with the parent skill to write or update a form guide.
Follow the structure of [`native-inputs.md`](../../../../docs/articles/guides/native-inputs.md) and
[`ng-model.md`](../../../../docs/articles/guides/ng-model.md). Compare their executable examples.

## Teaching order

1. Show the component or directive under test and its template. Before the test code, show how the element binds to the component property.
2. Explain `MockBuilder` in a separate test setup section with `beforeEach`.
   Keep rendering and interactions inside `it` in the next example. Omit repeated imports from these snippets.
3. Use one code block for render → find → read → change → assert. Separate the actions with blank lines and simple comments.
   Explain where the test must wait for changes to settle or run change detection.
   If a binding updates on blur or submit, explain that behavior near the start of this section.
   Apply that explanation only to hosts with that binding.
4. Give short recipes for the relevant control types. Follow them with a complete example and its source and live links.
   Cover each published recipe in `examples/`, including value clearing and behavior specific to the control.
   The article can omit additional regression cases.

Keep ordinary value guides focused on reading and changing values.
Cover custom-control mocking, validation, and other independent subjects in their respective articles.
Put related guides together in the existing How to test or How to mock sidebar group. Select the group by what the test demonstrates.

## Finding and changing controls

For simple native selectors, show both ways to change the value. Pass the selector directly or pass the element you found.

```ts
// Find the input to read its current value.
const input = ngMocks.find('[name="inputName"]');

// Change the value.
ngMocks.change('[name="inputName"]', 'Grace');
// or ngMocks.change(input, 'Grace');
```

If selection needs a binding reference, find the host once with `ngMocks.reveal(['formField', component.f.inputValue])`.
Reuse that variable. Pass the bound field tree without calling it.
For a shared binding such as a radio group, select a specific option or narrow the search scope.
Use existing names or binding references when they identify the host. Do not add test IDs in that case.
An HTML `name` selector and an Angular template reference such as `#input` serve different purposes.
The component's event handler can need the reference even when the test selects the element by name.

## Keeping examples consistent

Keep the names in existing specs. A similar new variant can use the same names and structure.
For new examples with independent names, use `inputValue` for component state and `inputName` for the HTML name.
Review repeated control tables and prose together. Check supported arguments, value clearing, and timing against the executable specs and API docs.
When you shorten an article, move any guidance that still applies. Preserve the information that the original request called for.
